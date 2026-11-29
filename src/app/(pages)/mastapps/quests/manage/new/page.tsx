import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AppFrame from "@/components/ui/AppFrame";
import { membersOnlyGate } from "@/components/MembersOnly";
import { isQuestModerator } from "@/lib/quests";
import { requireUser } from "@/lib/session";
import QuestForm from "../QuestForm";

export const metadata: Metadata = { title: "New side quest", robots: { index: false } };

export const instant = false;

export default async function NewQuestPage() {
  const gate = await membersOnlyGate("New side quest", "/mastapps/quests/manage/new");
  if (gate) return gate;
  const session = await requireUser({ next: "/mastapps/quests/manage/new" });
  if (!(await isQuestModerator(session.user))) notFound();

  return (
    <AppFrame title="New quest">
      <QuestForm />
    </AppFrame>
  );
}
