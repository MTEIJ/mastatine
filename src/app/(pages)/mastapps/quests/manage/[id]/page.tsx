import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import AppFrame from "@/components/ui/AppFrame";
import { membersOnlyGate } from "@/components/MembersOnly";
import { getQuest, isQuestModerator } from "@/lib/quests";
import { requireUser } from "@/lib/session";
import QuestForm from "../QuestForm";

export const metadata: Metadata = { title: "Edit side quest", robots: { index: false } };

export const instant = false;

export default async function EditQuestPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const path = `/mastapps/quests/manage/${id}`;
  const gate = await membersOnlyGate("Edit side quest", path);
  if (gate) return gate;
  const session = await requireUser({ next: path });
  if (!(await isQuestModerator(session.user)) || !z.uuid().safeParse(id).success) notFound();
  const quest = await getQuest(id);
  if (!quest) notFound();

  return (
    <AppFrame title="Edit quest" tagline={<Link href={`/mastapps/quests/${quest.id}`} className="underline">View as members see it</Link>}>
      <QuestForm quest={quest} />
    </AppFrame>
  );
}
