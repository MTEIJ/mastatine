import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import AppFrame from "@/components/ui/AppFrame";
import { membersOnlyGate } from "@/components/MembersOnly";
import { Badge } from "@/components/ui/Card";
import { cardClass } from "@/components/ui/classes";
import { formatDayMonth } from "@/lib/datetime";
import { checkCanSubmit } from "@/lib/quest-rules";
import { getFeed, getFinishers, getQuest, getSubmissionHistory, isQuestModerator } from "@/lib/quests";
import { requireUser } from "@/lib/session";
import { TierBadge, nameOf } from "../parts";
import ProofForm from "../ProofForm";
import SubmissionCard from "../SubmissionCard";

export const metadata: Metadata = { title: "Side quest", robots: { index: false } };

export const instant = false;

export default async function QuestPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const path = `/mastapps/quests/${id}`;
  const gate = await membersOnlyGate("Side quest", path);
  if (gate) return gate;
  if (!z.uuid().safeParse(id).success) notFound();

  const session = await requireUser({ next: path });
  const userId = session.user.id;
  const [quest, moderator] = await Promise.all([getQuest(id), isQuestModerator(session.user)]);
  // Drafts are only visible to the people writing them.
  if (!quest || (quest.status !== "live" && !moderator)) notFound();

  const [history, finishers, proof] = await Promise.all([getSubmissionHistory(id, userId), getFinishers(id), getFeed(userId, { questId: id, limit: 20 })]);
  const check = checkCanSubmit({ status: quest.status, repeatable: quest.repeatable, cooldownDays: quest.cooldown_days }, history, new Date());

  return (
    <AppFrame title={quest.title} tagline={<Link href="/mastapps/quests" className="underline">All quests</Link>}>
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section className={cardClass("space-y-3 p-5")}>
            <div className="flex flex-wrap gap-2">
              {quest.is_weekly && <Badge className="!bg-accent !text-accent-fg">Weekly quest</Badge>}
              <TierBadge tier={quest.tier} points={quest.points} />
              {quest.status !== "live" && <Badge>{quest.status === "draft" ? "Draft" : "Retired"}</Badge>}
              {quest.repeatable && <Badge>{quest.cooldown_days > 0 ? `Repeatable every ${quest.cooldown_days} days` : "Repeatable"}</Badge>}
            </div>
            {quest.description && <p className="whitespace-pre-line">{quest.description}</p>}
            {quest.proof_hint && <p className="text-sm text-muted"><strong className="text-ink">Proof:</strong> {quest.proof_hint}</p>}
          </section>

          {check.ok ? (
            <ProofForm questId={quest.id} proofHint={quest.proof_hint} />
          ) : (
            <p className={cardClass("p-5 text-muted")}>
              {check.reason}
              {check.availableAt && ` It opens again on ${formatDayMonth(check.availableAt)}.`}{" "}
              <Link href="/mastapps/quests/mine" className="underline">See your quests</Link>
            </p>
          )}

          <section aria-labelledby="proof-title" className="space-y-4">
            <h2 id="proof-title" className="text-xl font-bold">Proof so far</h2>
            {proof.map((s) => (
              <SubmissionCard key={s.id} submission={s} viewerId={userId} canModerate={moderator} showQuest={false} />
            ))}
            {proof.length === 0 && <p className="text-muted">No proof yet. Be the first.</p>}
          </section>
        </div>

        <aside aria-labelledby="finishers-title" className={cardClass("h-fit p-5")}>
          <h2 id="finishers-title" className="font-bold">Finished by</h2>
          {finishers.length > 0 ? (
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
              {finishers.map((f) => <li key={f.user_id}>{nameOf(f.name)}</li>)}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-muted">Nobody yet.</p>
          )}
        </aside>
      </div>
    </AppFrame>
  );
}
