import type { Metadata } from "next";
import Link from "next/link";
import AppFrame from "@/components/ui/AppFrame";
import { membersOnlyGate } from "@/components/MembersOnly";
import { Card } from "@/components/ui/Card";
import { cx } from "@/components/ui/classes";
import { seasonLabel, seasonOf } from "@/lib/quest-rules";
import { getLeaderboard, getMyStanding } from "@/lib/quests";
import { requireUser } from "@/lib/session";
import { nameOf } from "../parts";

export const metadata: Metadata = { title: "Side Quests leaderboard", robots: { index: false } };

export const instant = false;

export default async function LeaderboardPage(props: { searchParams: Promise<{ scope?: string }> }) {
  const gate = await membersOnlyGate("Side Quests leaderboard", "/mastapps/quests/leaderboard");
  if (gate) return gate;
  const session = await requireUser({ next: "/mastapps/quests/leaderboard" });
  const allTime = (await props.searchParams).scope === "all";
  const season = allTime ? null : seasonOf(new Date());
  const [rows, me] = await Promise.all([getLeaderboard(season), getMyStanding(session.user.id, season)]);
  const scopes = [
    { href: "/mastapps/quests/leaderboard", label: seasonLabel(seasonOf(new Date())), current: !allTime },
    { href: "/mastapps/quests/leaderboard?scope=all", label: "All time", current: allTime },
  ];

  return (
    <AppFrame title="Leaderboard" hideTitle>
      <nav aria-label="Leaderboard period" className="tabs">
        {scopes.map((s) => (
          <Link key={s.href} href={s.href} aria-current={s.current ? "true" : undefined} className="tab">{s.label}</Link>
        ))}
      </nav>

      <Card className="mt-6 max-w-2xl p-4">
        <p className="text-sm text-muted">Your place</p>
        <p className="text-2xl font-extrabold tabular-nums text-accent-text">
          {me.rank ? `#${me.rank} · ${me.points} points` : "No points yet"}
        </p>
      </Card>

      <div className="table-wrap mt-6 max-w-2xl">
        <table className="table">
          <thead>
            <tr><th className="w-12">#</th><th>Member</th><th className="text-right">Quests</th><th className="text-right">Points</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.user_id} className={cx(r.user_id === session.user.id && "font-extrabold")}>
                <td className="tabular-nums">{i + 1}</td>
                <td>{nameOf(r.name)}{r.user_id === session.user.id && " (you)"}</td>
                <td className="text-right tabular-nums">{r.quests}</td>
                <td className="text-right tabular-nums">{r.points}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-muted">Nobody has points yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </AppFrame>
  );
}
