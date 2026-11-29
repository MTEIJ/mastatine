import type { Metadata } from "next";
import Link from "next/link";
import AppFrame from "@/components/ui/AppFrame";
import { membersOnlyGate } from "@/components/MembersOnly";
import { Badge } from "@/components/ui/Card";
import { buttonClass, cardClass, cx } from "@/components/ui/classes";
import { getQuestBoard, isQuestModerator, type BoardQuest } from "@/lib/quests";
import { requireUser } from "@/lib/session";
import { TierBadge } from "./parts";

export const metadata: Metadata = {
  title: "Side Quests",
  description: "Silly challenges for members. Prove them with a photo and climb the leaderboard.",
};

export const instant = false;

function QuestTile({ quest }: { quest: BoardQuest }) {
  return (
    <Link href={`/mastapps/quests/${quest.id}`} className={cardClass(cx("block h-full space-y-2 p-4 transition-colors hover:border-accent", quest.is_weekly && "!border-2 !border-accent"))}>
      <div className="flex flex-wrap items-center gap-2">
        {quest.is_weekly && <Badge className="!bg-accent !text-accent-fg">Weekly quest</Badge>}
        <TierBadge tier={quest.tier} points={quest.points} />
        {quest.mine === "done" && <Badge className="!bg-success/15 !text-success">Done</Badge>}
        {quest.mine === "waiting" && <Badge>Waiting for review</Badge>}
      </div>
      <h2 className="text-lg font-extrabold leading-snug text-ink">{quest.title}</h2>
      {quest.description && <p className="line-clamp-2 text-sm text-muted">{quest.description}</p>}
      <p className="text-sm text-muted">
        {quest.finishers === 0 ? "Nobody has done this yet" : `${quest.finishers} ${quest.finishers === 1 ? "member" : "members"} did this`}
        {quest.repeatable && " · Repeatable"}
      </p>
    </Link>
  );
}

export default async function QuestsPage() {
  const gate = await membersOnlyGate("Side Quests", "/mastapps/quests");
  if (gate) return gate;
  const session = await requireUser({ next: "/mastapps/quests" });
  const [quests, moderator] = await Promise.all([getQuestBoard(session.user.id), isQuestModerator(session.user)]);
  const done = quests.filter((q) => q.mine === "done").length;

  return (
    <AppFrame
      title="Side Quests"
      tagline={quests.length > 0 ? `You finished ${done} of ${quests.length} quests.` : undefined}
      actions={moderator ? <Link href="/mastapps/quests/manage" className={buttonClass({ size: "sm" })}>Manage quests</Link> : undefined}
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {quests.map((quest) => (
          <li key={quest.id} className={quest.is_weekly ? "sm:col-span-2 lg:col-span-3" : undefined}>
            <QuestTile quest={quest} />
          </li>
        ))}
      </ul>
      {quests.length === 0 && (
        <p className="py-10 text-center text-muted">
          No quests are live yet.{moderator ? " Put some live under Manage quests." : " The board is cooking some up."}
        </p>
      )}
    </AppFrame>
  );
}
