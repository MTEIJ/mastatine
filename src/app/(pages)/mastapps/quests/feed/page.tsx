import type { Metadata } from "next";
import AppFrame from "@/components/ui/AppFrame";
import { membersOnlyGate } from "@/components/MembersOnly";
import { CONFIRMATIONS_NEEDED, REVIEWS_PER_DAY } from "@/lib/quest-rules";
import { getFeed, isQuestModerator } from "@/lib/quests";
import { requireUser } from "@/lib/session";
import SubmissionCard from "../SubmissionCard";

export const metadata: Metadata = { title: "Side Quests feed", robots: { index: false } };

export const instant = false;

export default async function QuestFeedPage() {
  const gate = await membersOnlyGate("Side Quests feed", "/mastapps/quests/feed");
  if (gate) return gate;
  const session = await requireUser({ next: "/mastapps/quests/feed" });
  const [feed, moderator] = await Promise.all([getFeed(session.user.id), isQuestModerator(session.user)]);

  return (
    <AppFrame title="Feed" tagline={`Proof counts once ${CONFIRMATIONS_NEEDED} members say it's legit. You can review ${REVIEWS_PER_DAY} times a day.`}>
      <div className="max-w-2xl space-y-5">
        {feed.map((s) => (
          <SubmissionCard key={s.id} submission={s} viewerId={session.user.id} canModerate={moderator} />
        ))}
        {feed.length === 0 && <p className="py-10 text-center text-muted">No proof yet. Pick a quest and be the first.</p>}
      </div>
    </AppFrame>
  );
}
