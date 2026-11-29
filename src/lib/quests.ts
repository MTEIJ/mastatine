import sql from "@/lib/db";
import { REVIEW_WINDOW_DAYS, type QuestStatus, type SubmissionStatus, type Tier, type Verdict } from "@/lib/quest-rules";

/** Database access for Side Quests. The rules themselves live in quest-rules.ts. */

type Viewer = { id: string; role?: string | null };

export interface Quest {
  id: string;
  title: string;
  description: string;
  proof_hint: string;
  tier: Tier;
  points: number;
  repeatable: boolean;
  cooldown_days: number;
  status: QuestStatus;
  is_weekly: boolean;
}

export interface BoardQuest extends Quest {
  finishers: number;
  /** The viewer's own state: done at least once, waiting for review, or neither. */
  mine: "done" | "waiting" | null;
}

export interface Submission {
  id: string;
  quest_id: string;
  quest_title: string;
  points: number;
  user_id: string;
  user_name: string | null;
  caption: string;
  status: SubmissionStatus;
  reject_reason: string;
  created_at: Date;
  photos: string[];
  legit: number;
  not_convinced: number;
  my_verdict: Verdict | null;
}

export interface ReviewNote {
  user_name: string | null;
  verdict: Verdict;
  reason: string;
}

export interface LeaderRow {
  user_id: string;
  name: string | null;
  points: number;
  quests: number;
}

// A function, not a constant: building the fragment at import time needs a database, which `next build` does not have.
const questColumns = () => sql`q.id, q.title, q.description, q.proof_hint, q.tier, q.points, q.repeatable, q.cooldown_days, q.status, q.is_weekly`;

/** Admins and Board committee members run Side Quests: they write quests and settle disputed proof. */
export async function isQuestModerator(user: Viewer): Promise<boolean> {
  if (user.role === "admin") return true;
  const [row] = await sql`
    SELECT 1 FROM committee_members m JOIN committees c ON c.id = m.committee_id
    WHERE m.user_id = ${user.id} AND c.name = 'Board' LIMIT 1
  `;
  return !!row;
}

/** Live quests for the board: the weekly quest first, then legendary down to common. */
export function getQuestBoard(viewerId: string) {
  return sql<BoardQuest[]>`
    SELECT ${questColumns()},
      (SELECT COUNT(DISTINCT s.user_id)::int FROM quest_submissions s WHERE s.quest_id = q.id AND s.status = 'confirmed') AS finishers,
      CASE
        WHEN EXISTS (SELECT 1 FROM quest_submissions s WHERE s.quest_id = q.id AND s.user_id = ${viewerId} AND s.status = 'confirmed') THEN 'done'
        WHEN EXISTS (SELECT 1 FROM quest_submissions s WHERE s.quest_id = q.id AND s.user_id = ${viewerId} AND s.status IN ('pending', 'disputed')) THEN 'waiting'
      END AS mine
    FROM quests q WHERE q.status = 'live'
    ORDER BY q.is_weekly DESC, array_position(ARRAY['legendary', 'epic', 'rare', 'common'], q.tier), q.title
  `;
}

export async function getQuest(id: string): Promise<Quest | null> {
  const [row] = await sql<Quest[]>`SELECT ${questColumns()} FROM quests q WHERE q.id = ${id}`;
  return row ?? null;
}

/** Every quest, drafts and retired ones too, for the moderators. */
export function getAllQuests() {
  return sql<(Quest & { submissions: number })[]>`
    SELECT ${questColumns()}, (SELECT COUNT(*)::int FROM quest_submissions s WHERE s.quest_id = q.id) AS submissions
    FROM quests q
    ORDER BY array_position(ARRAY['live', 'draft', 'retired'], q.status), q.is_weekly DESC, q.title
  `;
}

/** The member's earlier proof for one quest, as the submit rules need it. */
export async function getSubmissionHistory(questId: string, userId: string) {
  const rows = await sql<{ status: SubmissionStatus; created_at: Date }[]>`
    SELECT status, created_at FROM quest_submissions WHERE quest_id = ${questId} AND user_id = ${userId}
  `;
  return rows.map((r) => ({ status: r.status, createdAt: r.created_at }));
}

const submissionColumns = (viewerId: string) => sql`
  s.id, s.quest_id, q.title AS quest_title, COALESCE(s.points_awarded, q.points) AS points, s.user_id, u.name AS user_name, s.caption, s.status, s.reject_reason, s.created_at,
  ARRAY(SELECT p.url FROM quest_photos p WHERE p.submission_id = s.id ORDER BY p.position) AS photos,
  (SELECT COUNT(*)::int FROM quest_reviews r WHERE r.submission_id = s.id AND r.verdict = 'legit') AS legit,
  (SELECT COUNT(*)::int FROM quest_reviews r WHERE r.submission_id = s.id AND r.verdict = 'not_convinced') AS not_convinced,
  (SELECT r.verdict FROM quest_reviews r WHERE r.submission_id = s.id AND r.user_id = ${viewerId}) AS my_verdict
`;

const FEED_LIMIT = 40;

/** Recent proof, newest first; rejected proof stays out of the feed. `questId` narrows it to one quest. */
export function getFeed(viewerId: string, { questId, limit = FEED_LIMIT }: { questId?: string; limit?: number } = {}) {
  return sql<Submission[]>`
    SELECT ${submissionColumns(viewerId)}
    FROM quest_submissions s JOIN quests q ON q.id = s.quest_id JOIN "user" u ON u.id = s.user_id
    WHERE s.status <> 'rejected' ${questId ? sql`AND s.quest_id = ${questId}` : sql``}
    ORDER BY s.created_at DESC LIMIT ${limit}
  `;
}

export function getMySubmissions(userId: string) {
  return sql<Submission[]>`
    SELECT ${submissionColumns(userId)}
    FROM quest_submissions s JOIN quests q ON q.id = s.quest_id JOIN "user" u ON u.id = s.user_id
    WHERE s.user_id = ${userId} ORDER BY s.created_at DESC LIMIT 200
  `;
}

export async function getSubmission(id: string, viewerId: string): Promise<Submission | null> {
  const [row] = await sql<Submission[]>`
    SELECT ${submissionColumns(viewerId)}
    FROM quest_submissions s JOIN quests q ON q.id = s.quest_id JOIN "user" u ON u.id = s.user_id
    WHERE s.id = ${id}
  `;
  return row ?? null;
}

/** Disputed proof and proof nobody settled within the review window: the board's to-do list. */
export function getModerationQueue(viewerId: string) {
  return sql<Submission[]>`
    SELECT ${submissionColumns(viewerId)}
    FROM quest_submissions s JOIN quests q ON q.id = s.quest_id JOIN "user" u ON u.id = s.user_id
    WHERE s.status = 'disputed' OR (s.status = 'pending' AND s.created_at < NOW() - make_interval(days => ${REVIEW_WINDOW_DAYS}))
    ORDER BY s.created_at LIMIT 100
  `;
}

export function getReviewNotes(submissionIds: string[]) {
  if (submissionIds.length === 0) return Promise.resolve([] as (ReviewNote & { submission_id: string })[]);
  return sql<(ReviewNote & { submission_id: string })[]>`
    SELECT r.submission_id, u.name AS user_name, r.verdict, r.reason
    FROM quest_reviews r JOIN "user" u ON u.id = r.user_id
    WHERE r.submission_id IN ${sql(submissionIds)} ORDER BY r.created_at
  `;
}

/** Who finished a quest, first finishers first. */
export function getFinishers(questId: string) {
  return sql<{ user_id: string; name: string | null }[]>`
    SELECT s.user_id, MIN(u.name) AS name FROM quest_submissions s JOIN "user" u ON u.id = s.user_id
    WHERE s.quest_id = ${questId} AND s.status = 'confirmed'
    GROUP BY s.user_id ORDER BY MIN(s.decided_at) LIMIT 100
  `;
}

const LEADERBOARD_LIMIT = 50;

/**
 * Points per member from confirmed proof (the points each one earned when confirmed), for one season or (null) all time. Ties go to whoever got there first,
 * approximated by their latest confirmation.
 */
export function getLeaderboard(season: string | null) {
  return sql<LeaderRow[]>`
    SELECT s.user_id, MIN(u.name) AS name, SUM(s.points_awarded)::int AS points, COUNT(*)::int AS quests
    FROM quest_submissions s JOIN "user" u ON u.id = s.user_id
    WHERE s.status = 'confirmed' AND NOT u.banned ${season ? sql`AND s.season = ${season}` : sql``}
    GROUP BY s.user_id ORDER BY points DESC, MAX(s.decided_at) ASC LIMIT ${LEADERBOARD_LIMIT}
  `;
}

/** The member's own points and place, also when they are outside the top of the leaderboard. */
export async function getMyStanding(userId: string, season: string | null): Promise<{ points: number; rank: number | null }> {
  const [row] = await sql<{ points: number; rank: number | null }[]>`
    WITH totals AS (
      SELECT s.user_id, SUM(s.points_awarded)::int AS points, MAX(s.decided_at) AS last
      FROM quest_submissions s JOIN "user" u ON u.id = s.user_id
      WHERE s.status = 'confirmed' AND NOT u.banned ${season ? sql`AND s.season = ${season}` : sql``}
      GROUP BY s.user_id
    ), ranked AS (SELECT user_id, points, (ROW_NUMBER() OVER (ORDER BY points DESC, last ASC))::int AS rank FROM totals)
    SELECT points, rank FROM ranked WHERE user_id = ${userId}
  `;
  return row ?? { points: 0, rank: null };
}
