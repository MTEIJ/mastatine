import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AppFrame from "@/components/ui/AppFrame";
import { membersOnlyGate } from "@/components/MembersOnly";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Card";
import { Select } from "@/components/ui/Field";
import { buttonClass, cardClass } from "@/components/ui/classes";
import { REVIEW_WINDOW_DAYS } from "@/lib/quest-rules";
import { getAllQuests, getModerationQueue, getReviewNotes, isQuestModerator } from "@/lib/quests";
import { requireUser } from "@/lib/session";
import { setQuestStatus, setWeeklyQuest } from "../actions";
import { PhotoGrid, StatusBadge, TierBadge, formatShortDate, nameOf } from "../parts";
import DecisionForm from "./DecisionForm";

export const metadata: Metadata = { title: "Manage side quests", robots: { index: false } };

export const instant = false;

const STATUS_ACTIONS = { draft: ["live"], live: ["retired"], retired: ["live"] } as const;
const STATUS_LABEL = { draft: "Draft", live: "Live", retired: "Retired" } as const;
const ACTION_LABEL = { live: "Put live", retired: "Retire" } as const;

export default async function ManageQuestsPage() {
  const gate = await membersOnlyGate("Manage side quests", "/mastapps/quests/manage");
  if (gate) return gate;
  const session = await requireUser({ next: "/mastapps/quests/manage" });
  if (!(await isQuestModerator(session.user))) notFound();

  const [queue, quests] = await Promise.all([getModerationQueue(session.user.id), getAllQuests()]);
  const notes = await getReviewNotes(queue.map((s) => s.id));
  const live = quests.filter((q) => q.status === "live");
  const weekly = quests.find((q) => q.is_weekly);

  return (
    <AppFrame title="Manage quests" tagline="For admins and the Board committee.">
      <section aria-labelledby="queue-title" className="space-y-4">
        <h2 id="queue-title" className="text-xl font-bold">To settle ({queue.length})</h2>
        <p className="text-sm text-muted">Proof that members flagged, or that nobody settled within {REVIEW_WINDOW_DAYS} days.</p>
        {queue.map((s) => (
          <article key={s.id} className={cardClass("max-w-2xl space-y-3 p-4")}>
            <header className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted">
                <strong className="text-ink">{nameOf(s.user_name)}</strong> · {s.quest_title} · {formatShortDate(s.created_at)}
              </p>
              <StatusBadge status={s.status} />
            </header>
            <PhotoGrid photos={s.photos} alt={`Proof by ${nameOf(s.user_name)}`} />
            {s.caption && <p className="whitespace-pre-line">{s.caption}</p>}
            <ul className="space-y-1 text-sm">
              {notes.filter((n) => n.submission_id === s.id).map((n, i) => (
                <li key={i} className={n.verdict === "legit" ? "text-muted" : "text-danger"}>
                  {nameOf(n.user_name)}: {n.verdict === "legit" ? "legit" : `not convinced${n.reason ? `, "${n.reason}"` : ""}`}
                </li>
              ))}
            </ul>
            <DecisionForm submissionId={s.id} />
          </article>
        ))}
        {queue.length === 0 && <p className="text-muted">Nothing to settle.</p>}
      </section>

      <section aria-labelledby="weekly-title" className="mt-10 space-y-3">
        <h2 id="weekly-title" className="text-xl font-bold">Weekly quest</h2>
        <p className="text-sm text-muted">Shown on top of the quest board. Members with notifications on get a push when you set one.</p>
        <form action={setWeeklyQuest} className="flex max-w-2xl flex-wrap items-center gap-2">
          <Select name="id" defaultValue={weekly?.id ?? ""} aria-label="Weekly quest" className="!w-auto flex-1">
            <option value="">No weekly quest</option>
            {live.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
          </Select>
          <Button type="submit" size="sm">Save</Button>
        </form>
      </section>

      <section aria-labelledby="quests-title" className="mt-10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="quests-title" className="text-xl font-bold">All quests</h2>
          <Link href="/mastapps/quests/manage/new" className={buttonClass({ variant: "primary", size: "sm" })}>New quest</Link>
        </div>
        <div className="table-wrap">
          <table className="table table-stack">
            <thead><tr><th>Quest</th><th>Tier</th><th>Status</th><th className="text-right">Proof</th><th /></tr></thead>
            <tbody>
              {quests.map((q) => (
                <tr key={q.id}>
                  <td data-primary className="font-medium">
                    <Link href={`/mastapps/quests/manage/${q.id}`} className="underline">{q.title}</Link>
                    {q.is_weekly && <Badge className="ml-2 !bg-accent !text-accent-fg">Weekly</Badge>}
                  </td>
                  <td data-label="Tier"><TierBadge tier={q.tier} points={q.points} /></td>
                  <td data-label="Status">{STATUS_LABEL[q.status]}</td>
                  <td data-label="Proof" className="text-right tabular-nums">{q.submissions}</td>
                  <td className="text-right">
                    {STATUS_ACTIONS[q.status].map((next) => (
                      <form key={next} action={setQuestStatus} className="inline">
                        <input type="hidden" name="id" value={q.id} />
                        <input type="hidden" name="status" value={next} />
                        <Button type="submit" size="sm" variant="ghost">{ACTION_LABEL[next]}</Button>
                      </form>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppFrame>
  );
}
