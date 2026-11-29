import { z } from "zod";

/**
 * The rules of Side Quests, without a database: seasons, when proof counts, who may submit or review, and the forms.
 * Everything that decides points lives here so it can be tested on its own.
 */

export const TIERS = ["common", "rare", "epic", "legendary"] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABELS: Record<Tier, string> = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" };

/** Default points per tier: a legendary quest is worth ten easy ones. The board can set other points per quest. */
export const TIER_POINTS: Record<Tier, number> = { common: 10, rare: 25, epic: 50, legendary: 100 };

export const QUEST_STATUSES = ["draft", "live", "retired"] as const;
export type QuestStatus = (typeof QUEST_STATUSES)[number];

export type SubmissionStatus = "pending" | "confirmed" | "disputed" | "rejected";
export type Verdict = "legit" | "not_convinced";

/** Thumbs-up from other members that confirm proof. */
export const CONFIRMATIONS_NEEDED = 3;
/** Flags that send proof to the board instead. */
export const FLAGS_TO_DISPUTE = 2;
/** Proof nobody settled within this many days goes to the board. */
export const REVIEW_WINDOW_DAYS = 7;
/** Reviews one member may give per day, so a few friends cannot rubber-stamp a batch at once. */
export const REVIEWS_PER_DAY = 5;
export const MAX_PHOTOS = 4;
export const CAPTION_MAX = 280;
export const REASON_MAX = 200;

const DAY_MS = 86_400_000;
/** Seasons start on 1 September (month index 8). */
const SEASON_START_MONTH = 8;

/** The season a moment belongs to, e.g. "2026-27" for anything from September 2026 to August 2027. */
export function seasonOf(date: Date): string {
  const year = date.getUTCFullYear();
  const start = date.getUTCMonth() >= SEASON_START_MONTH ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export function seasonLabel(season: string): string {
  return `${season.replace("-", "–")} season`;
}

export interface ReviewCounts {
  legit: number;
  notConvinced: number;
}

/** Where pending proof stands after its reviews. Flags win: doubt always reaches the board. */
export function statusAfterReviews({ legit, notConvinced }: ReviewCounts): "pending" | "confirmed" | "disputed" {
  if (notConvinced >= FLAGS_TO_DISPUTE) return "disputed";
  if (legit >= CONFIRMATIONS_NEEDED) return "confirmed";
  return "pending";
}

interface SubmissionState {
  status: SubmissionStatus;
  createdAt: Date;
}

/** Proof the board has to settle: disputed, or waiting longer than the review window. */
export function needsModeration({ status, createdAt }: SubmissionState, now: Date): boolean {
  if (status === "disputed") return true;
  return status === "pending" && now.getTime() - createdAt.getTime() > REVIEW_WINDOW_DAYS * DAY_MS;
}

export type Check = { ok: true } | { ok: false; reason: string; availableAt?: Date };

interface QuestRules {
  status: QuestStatus;
  repeatable: boolean;
  cooldownDays: number;
}

/** Whether a member may send proof for a quest, given their earlier submissions for it. */
export function checkCanSubmit(quest: QuestRules, previous: readonly SubmissionState[], now: Date): Check {
  if (quest.status !== "live") return { ok: false, reason: "This quest is not open right now." };
  if (previous.some((s) => s.status === "pending" || s.status === "disputed")) {
    return { ok: false, reason: "Your proof for this quest is still waiting for review." };
  }
  const confirmed = previous.filter((s) => s.status === "confirmed");
  if (confirmed.length === 0) return { ok: true };
  if (!quest.repeatable) return { ok: false, reason: "You already finished this quest." };

  const last = Math.max(...confirmed.map((s) => s.createdAt.getTime()));
  const availableAt = new Date(last + quest.cooldownDays * DAY_MS);
  if (availableAt > now) return { ok: false, reason: "You did this quest recently. It opens again soon.", availableAt };
  return { ok: true };
}

/** Whether a member may give a thumbs-up or a flag. Tagging is not in this phase, so only the submitter is excluded. */
export function checkCanReview(submission: { status: SubmissionStatus; userId: string }, viewerId: string): Check {
  if (submission.userId === viewerId) return { ok: false, reason: "You can't review your own proof." };
  if (submission.status !== "pending") return { ok: false, reason: "This proof has already been decided." };
  return { ok: true };
}

export type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

/** A blank form field means "not given". */
const blankToUndefined = (value: unknown) => (value === "" || value === null ? undefined : value);

const questSchema = z.object({
  title: z.string().trim().min(3, "The title is too short.").max(80, "Keep the title under 80 characters."),
  description: z.string().trim().max(1000, "Keep the description under 1000 characters.").default(""),
  proof_hint: z.string().trim().max(200, "Keep the proof hint under 200 characters.").default(""),
  tier: z.enum(TIERS, "Pick a tier."),
  points: z.preprocess(blankToUndefined, z.coerce.number().int("Points must be a whole number.").min(1, "Give at least 1 point.").max(1000, "1000 points is the most.").optional()),
  repeatable: z.preprocess((v) => v === "on", z.boolean()),
  cooldown_days: z.preprocess(blankToUndefined, z.coerce.number().int().min(0).max(365, "A cooldown is at most 365 days.").default(0)),
});

export interface QuestInput {
  title: string;
  description: string;
  proof_hint: string;
  tier: Tier;
  points: number;
  repeatable: boolean;
  cooldown_days: number;
}

export function parseQuestForm(form: FormData): Parsed<QuestInput> {
  const parsed = questSchema.safeParse({
    title: form.get("title"),
    description: form.get("description") ?? "",
    proof_hint: form.get("proof_hint") ?? "",
    tier: form.get("tier"),
    points: form.get("points"),
    repeatable: form.get("repeatable"),
    cooldown_days: form.get("cooldown_days"),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { points, repeatable, cooldown_days, ...rest } = parsed.data;
  return {
    ok: true,
    data: { ...rest, repeatable, points: points ?? TIER_POINTS[rest.tier], cooldown_days: repeatable ? cooldown_days : 0 },
  };
}

const reviewSchema = z
  .object({
    submission_id: z.uuid(),
    verdict: z.enum(["legit", "not_convinced"]),
    reason: z.string().trim().max(REASON_MAX, `Keep the reason under ${REASON_MAX} characters.`).default(""),
  })
  .refine((r) => r.verdict === "legit" || r.reason.length > 0, "Say briefly why you're not convinced.");

export interface ReviewInput {
  submission_id: string;
  verdict: Verdict;
  reason: string;
}

export function parseReviewForm(form: FormData): Parsed<ReviewInput> {
  const parsed = reviewSchema.safeParse({
    submission_id: form.get("submission_id"),
    verdict: form.get("verdict"),
    reason: form.get("reason") ?? "",
  });
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, error: parsed.error.issues[0].message };
}
