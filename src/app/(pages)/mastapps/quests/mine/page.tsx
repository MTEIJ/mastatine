import type { Metadata } from "next";
import Link from "next/link";
import AppFrame from "@/components/ui/AppFrame";
import { membersOnlyGate } from "@/components/MembersOnly";
import { getMySubmissions } from "@/lib/quests";
import { requireUser } from "@/lib/session";
import SubmissionCard from "../SubmissionCard";

export const metadata: Metadata = { title: "My side quests", robots: { index: false } };

export const instant = false;

export default async function MyQuestsPage() {
  const gate = await membersOnlyGate("My side quests", "/mastapps/quests/mine");
  if (gate) return gate;
  const session = await requireUser({ next: "/mastapps/quests/mine" });
  const submissions = await getMySubmissions(session.user.id);
  const points = submissions.filter((s) => s.status === "confirmed").reduce((sum, s) => sum + s.points, 0);

  return (
    <AppFrame title="My quests" tagline={`${points} points from ${submissions.filter((s) => s.status === "confirmed").length} confirmed quests, all time.`}>
      <div className="max-w-2xl space-y-5">
        {submissions.map((s) => (
          <SubmissionCard key={s.id} submission={s} viewerId={session.user.id} />
        ))}
        {submissions.length === 0 && (
          <p className="py-10 text-center text-muted">
            You haven&apos;t sent any proof yet. <Link href="/mastapps/quests" className="underline">Pick a quest</Link>.
          </p>
        )}
      </div>
    </AppFrame>
  );
}
