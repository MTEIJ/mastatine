"use server";

import { Filter } from "bad-words";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import sql from "@/lib/db";
import { getMembership } from "@/lib/membership";
import { storeFormImage } from "@/lib/poster";
import { pushToEveryone, pushToUsers } from "@/lib/push";
import {
  CAPTION_MAX,
  MAX_PHOTOS,
  QUEST_STATUSES,
  REASON_MAX,
  REVIEWS_PER_DAY,
  checkCanReview,
  checkCanSubmit,
  parseQuestForm,
  parseReviewForm,
  seasonOf,
  statusAfterReviews,
  type SubmissionStatus,
} from "@/lib/quest-rules";
import { getQuest, isQuestModerator } from "@/lib/quests";
import { createRateLimiter } from "@/lib/rate-limit";
import { requireNamedSession } from "@/lib/session";
import { QUEST_PHOTO_PREFIX, UPLOAD_DIR, UPLOAD_FILENAME_RE } from "@/lib/uploads";

const BASE = "/mastapps/quests";
const submitLimiter = createRateLimiter(6, 60 * 60 * 1000);
const weeklyLimiter = createRateLimiter(5, 24 * 60 * 60 * 1000);
/** Postgres' unique_violation: here, a second open submission for the same quest. */
const UNIQUE_VIOLATION = "23505";

export interface QuestFormState {
  error?: string;
  done?: boolean;
}

// Server actions are public HTTP endpoints: each one re-checks the session and membership itself.
async function requireMember(next = BASE) {
  const session = await requireNamedSession(next);
  if (!(await getMembership()).isMember) redirect(BASE);
  return session;
}

async function requireModerator() {
  const session = await requireMember();
  if (!(await isQuestModerator(session.user))) notFound();
  return session;
}

function refresh() {
  revalidatePath(BASE, "layout");
}

const id = z.uuid();
const cleanText = (text: string) => (text ? new Filter().clean(text) : "");

function photoFiles(formData: FormData): File[] {
  return formData.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
}

/** Deletes proof photos from disk straight away, so withdrawn or removed proof does not linger. Best effort. */
async function removePhotoFiles(urls: string[]) {
  for (const url of urls) {
    const filename = url.slice("/uploads/".length);
    if (!url.startsWith("/uploads/") || !UPLOAD_FILENAME_RE.test(filename)) continue;
    await unlink(path.join(UPLOAD_DIR, filename)).catch(() => {});
  }
}

export async function submitProof(_prev: QuestFormState, formData: FormData): Promise<QuestFormState> {
  const questId = id.safeParse(formData.get("quest_id"));
  if (!questId.success) return { error: "That quest does not exist." };
  const session = await requireMember(`${BASE}/${questId.data}`);
  const userId = session.user.id;

  const quest = await getQuest(questId.data);
  if (!quest) return { error: "That quest does not exist." };

  const caption = String(formData.get("caption") ?? "").trim();
  if (caption.length > CAPTION_MAX) return { error: `Keep the caption under ${CAPTION_MAX} characters.` };
  const files = photoFiles(formData);
  if (files.length === 0) return { error: "Add at least one photo as proof." };
  if (files.length > MAX_PHOTOS) return { error: `At most ${MAX_PHOTOS} photos.` };
  if (!submitLimiter.allow(`user:${userId}`)) return { error: "You are sending proof quickly. Try again in a while." };

  const urls: string[] = [];
  for (const file of files) {
    const stored = await storeFormImage(file, "A photo", QUEST_PHOTO_PREFIX);
    if ("error" in stored) {
      await removePhotoFiles(urls);
      return { error: stored.error };
    }
    urls.push(stored.url);
  }

  try {
    const outcome = await sql.begin(async (tx) => {
      // One member, one quest, one request at a time: the rules are checked again under this lock, so a double click
      // or two open tabs cannot both pass them.
      await tx`SELECT pg_advisory_xact_lock(hashtext(${`quest-submit:${quest.id}:${userId}`}))`;
      const history = await tx<{ status: SubmissionStatus; created_at: Date }[]>`
        SELECT status, created_at FROM quest_submissions WHERE quest_id = ${quest.id} AND user_id = ${userId}
      `;
      const check = checkCanSubmit(
        { status: quest.status, repeatable: quest.repeatable, cooldownDays: quest.cooldown_days },
        history.map((h) => ({ status: h.status, createdAt: h.created_at })),
        new Date(),
      );
      if (!check.ok) return { error: check.reason };

      const [row] = await tx<{ id: string }[]>`
        INSERT INTO quest_submissions (quest_id, user_id, caption, season)
        VALUES (${quest.id}, ${userId}, ${cleanText(caption)}, ${seasonOf(new Date())}) RETURNING id
      `;
      for (const [position, url] of urls.entries()) {
        await tx`INSERT INTO quest_photos (submission_id, url, position) VALUES (${row.id}, ${url}, ${position})`;
      }
      return { done: true };
    });
    if ("error" in outcome) {
      await removePhotoFiles(urls);
      return outcome;
    }
  } catch (error) {
    await removePhotoFiles(urls);
    if ((error as { code?: string }).code === UNIQUE_VIOLATION) return { error: "Your proof for this quest is still waiting for review." };
    throw error;
  }
  refresh();
  return { done: true };
}

/** Tells the member how their proof ended. Best effort: push never throws. */
async function notifyDecision(submissionId: string, status: SubmissionStatus) {
  if (status !== "confirmed" && status !== "rejected") return;
  const [row] = await sql<{ user_id: string; title: string; points: number }[]>`
    SELECT s.user_id, q.title, COALESCE(s.points_awarded, q.points) AS points
    FROM quest_submissions s JOIN quests q ON q.id = s.quest_id WHERE s.id = ${submissionId}
  `;
  if (!row) return;
  await pushToUsers([row.user_id], {
    title: status === "confirmed" ? "Side quest confirmed" : "Side quest proof rejected",
    body: status === "confirmed" ? `${row.title}: +${row.points} points` : `${row.title}: see why, and try again with new proof.`,
    url: `${BASE}/mine`,
    tag: `quest-${submissionId}`,
  });
}

export async function reviewSubmission(_prev: QuestFormState, formData: FormData): Promise<QuestFormState> {
  const session = await requireMember(`${BASE}/feed`);
  const userId = session.user.id;
  const parsed = parseReviewForm(formData);
  if (!parsed.ok) return { error: parsed.error };
  const { submission_id, verdict } = parsed.data;
  const reason = cleanText(parsed.data.reason);

  const outcome = await sql.begin(async (tx) => {
    // The daily limit is counted under a per-member lock, so parallel reviews cannot slip past it.
    await tx`SELECT pg_advisory_xact_lock(hashtext(${`quest-review:${userId}`}))`;
    // Lock the submission so two reviews arriving together cannot both miss the threshold.
    const [submission] = await tx<{ status: SubmissionStatus; user_id: string }[]>`
      SELECT status, user_id FROM quest_submissions WHERE id = ${submission_id} FOR UPDATE
    `;
    if (!submission) return { error: "That proof no longer exists." };
    const check = checkCanReview({ status: submission.status, userId: submission.user_id }, userId);
    if (!check.ok) return { error: check.reason };

    const [usage] = await tx<{ today: number; existing: boolean }[]>`
      SELECT COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '1 day')::int AS today,
        BOOL_OR(submission_id = ${submission_id}) AS existing
      FROM quest_reviews WHERE user_id = ${userId}
    `;
    // Changing an earlier review is free; a new one counts towards the daily limit.
    if (!usage.existing && usage.today >= REVIEWS_PER_DAY) {
      return { error: `You can review ${REVIEWS_PER_DAY} times a day. Come back tomorrow.` };
    }

    await tx`
      INSERT INTO quest_reviews (submission_id, user_id, verdict, reason) VALUES (${submission_id}, ${userId}, ${verdict}, ${reason})
      ON CONFLICT (submission_id, user_id) DO UPDATE SET verdict = EXCLUDED.verdict, reason = EXCLUDED.reason
    `;
    const [counts] = await tx<{ legit: number; not_convinced: number }[]>`
      SELECT COUNT(*) FILTER (WHERE verdict = 'legit')::int AS legit, COUNT(*) FILTER (WHERE verdict = 'not_convinced')::int AS not_convinced
      FROM quest_reviews WHERE submission_id = ${submission_id}
    `;
    const status = statusAfterReviews({ legit: counts.legit, notConvinced: counts.not_convinced });
    if (status === "confirmed") {
      // The points are fixed now: editing the quest later never changes what was earned.
      await tx`
        UPDATE quest_submissions s SET status = 'confirmed', decided_at = NOW(), points_awarded = q.points
        FROM quests q WHERE q.id = s.quest_id AND s.id = ${submission_id}
      `;
    } else if (status === "disputed") {
      await tx`UPDATE quest_submissions SET status = 'disputed' WHERE id = ${submission_id}`;
    }
    return { status };
  });

  if ("error" in outcome) return { error: outcome.error };
  await notifyDecision(submission_id, outcome.status);
  refresh();
  return { done: true };
}

const decisionSchema = z
  .object({
    submission_id: z.uuid(),
    decision: z.enum(["confirmed", "rejected"]),
    reason: z.string().trim().max(REASON_MAX, `Keep the reason under ${REASON_MAX} characters.`).default(""),
  })
  .refine((d) => d.decision === "confirmed" || d.reason.length > 0, "Say briefly why the proof is rejected.");

/**
 * The board settles proof that is waiting (confirm or reject) and can take back confirmed proof (reject). Rejected
 * proof stays rejected: the member may already have tried again, and confirming both would count the quest twice.
 * Nobody decides on their own proof.
 */
export async function decideSubmission(_prev: QuestFormState, formData: FormData): Promise<QuestFormState> {
  const session = await requireModerator();
  const parsed = decisionSchema.safeParse({
    submission_id: formData.get("submission_id"),
    decision: formData.get("decision"),
    reason: formData.get("reason") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { submission_id, decision } = parsed.data;
  const me = session.user.id;

  const updated =
    decision === "confirmed"
      ? await sql`
          UPDATE quest_submissions s SET status = 'confirmed', decided_by = ${me}, decided_at = NOW(), reject_reason = '', points_awarded = q.points
          FROM quests q WHERE q.id = s.quest_id AND s.id = ${submission_id} AND s.user_id <> ${me} AND s.status IN ('pending', 'disputed')
          RETURNING s.id
        `
      : await sql`
          UPDATE quest_submissions SET status = 'rejected', decided_by = ${me}, decided_at = NOW(), reject_reason = ${cleanText(parsed.data.reason)}, points_awarded = NULL
          WHERE id = ${submission_id} AND user_id <> ${me} AND status IN ('pending', 'disputed', 'confirmed')
          RETURNING id
        `;
  if (updated.length === 0) return { error: "This proof can't be changed: it is gone, already decided, or your own." };
  await notifyDecision(submission_id, decision);
  refresh();
  return { done: true };
}

/**
 * Members withdraw their own proof while it waits for reviews (not once it is with the board: that would wipe the flags).
 * Moderators can remove any proof. The photos are deleted from disk right away.
 */
export async function deleteSubmission(formData: FormData) {
  const session = await requireMember();
  const submissionId = id.safeParse(formData.get("id"));
  if (!submissionId.success) return;
  const moderator = await isQuestModerator(session.user);

  const photos = await sql.begin(async (tx) => {
    const urls = await tx<{ url: string }[]>`SELECT url FROM quest_photos WHERE submission_id = ${submissionId.data}`;
    const removed = moderator
      ? await tx`DELETE FROM quest_submissions WHERE id = ${submissionId.data} RETURNING id`
      : await tx`DELETE FROM quest_submissions WHERE id = ${submissionId.data} AND user_id = ${session.user.id} AND status = 'pending' RETURNING id`;
    return removed.length > 0 ? urls.map((u) => u.url) : [];
  });
  await removePhotoFiles(photos);
  refresh();
}

export async function saveQuest(_prev: QuestFormState, formData: FormData): Promise<QuestFormState> {
  const session = await requireModerator();
  const parsed = parseQuestForm(formData);
  if (!parsed.ok) return { error: parsed.error };
  const q = parsed.data;
  const questId = formData.get("id");

  if (questId) {
    const existing = id.safeParse(questId);
    if (!existing.success) return { error: "That quest does not exist." };
    await sql`
      UPDATE quests SET title = ${q.title}, description = ${q.description}, proof_hint = ${q.proof_hint}, tier = ${q.tier},
        points = ${q.points}, repeatable = ${q.repeatable}, cooldown_days = ${q.cooldown_days}, updated_at = NOW()
      WHERE id = ${existing.data}
    `;
  } else {
    await sql`
      INSERT INTO quests (title, description, proof_hint, tier, points, repeatable, cooldown_days, created_by)
      VALUES (${q.title}, ${q.description}, ${q.proof_hint}, ${q.tier}, ${q.points}, ${q.repeatable}, ${q.cooldown_days}, ${session.user.id})
    `;
  }
  refresh();
  redirect(`${BASE}/manage`);
}

const statusSchema = z.object({ id: z.uuid(), status: z.enum(QUEST_STATUSES) });

export async function setQuestStatus(formData: FormData) {
  await requireModerator();
  const parsed = statusSchema.safeParse({ id: formData.get("id"), status: formData.get("status") });
  if (!parsed.success) return;
  const { id: questId, status } = parsed.data;
  // A quest that is not live cannot stay the weekly quest.
  await sql`UPDATE quests SET status = ${status}, is_weekly = is_weekly AND ${status === "live"}, updated_at = NOW() WHERE id = ${questId}`;
  refresh();
}

/**
 * Makes a live quest the weekly quest (replacing the previous one) and tells members; an empty id clears it. Choosing a
 * quest that is not live changes nothing, and saving the same weekly quest again sends no second push.
 */
export async function setWeeklyQuest(formData: FormData) {
  await requireModerator();
  const raw = formData.get("id");
  const parsed = raw ? id.safeParse(raw) : null;
  if (parsed && !parsed.success) return;
  const questId = parsed?.data ?? null;

  const result = await sql.begin(async (tx) => {
    // Serialises weekly changes, so two moderators saving at once cannot trip the one-weekly index.
    await tx`SELECT pg_advisory_xact_lock(hashtext('quest-weekly'))`;
    if (!questId) {
      await tx`UPDATE quests SET is_weekly = FALSE WHERE is_weekly`;
      return null;
    }
    const [target] = await tx<{ title: string; is_weekly: boolean }[]>`SELECT title, is_weekly FROM quests WHERE id = ${questId} AND status = 'live'`;
    if (!target || target.is_weekly) return null;
    await tx`UPDATE quests SET is_weekly = FALSE WHERE is_weekly`;
    await tx`UPDATE quests SET is_weekly = TRUE WHERE id = ${questId}`;
    return target.title;
  });
  if (result && weeklyLimiter.allow("weekly-push")) {
    await pushToEveryone({ title: "New weekly side quest", body: result, url: BASE, tag: "weekly-quest" }, { membersOnly: true });
  }
  refresh();
}
