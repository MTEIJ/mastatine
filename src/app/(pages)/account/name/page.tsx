import type { Metadata } from "next";
import { redirect } from "next/navigation";
import sql from "@/lib/db";
import { getNewsletterStatus } from "@/lib/newsletter";
import { hasDisplayName } from "@/lib/profile";
import { safeNextPath } from "@/lib/safe-redirect";
import { requireUser } from "@/lib/session";
import { FocusHeading } from "@/classic/FocusShell";
import DisplayNameForm from "./DisplayNameForm";

export const metadata: Metadata = { title: "Finish your account", robots: { index: false } };

export const instant = false;

/** Whether this person still has to answer the newsletter question (it is asked once, here or on the welcome page). */
async function needsNewsletterQuestion(userId: string, email: string): Promise<boolean> {
  const [row] = await sql<{ newsletter_prompted_at: Date | null }[]>`SELECT newsletter_prompted_at FROM "user" WHERE id = ${userId}`;
  if (row?.newsletter_prompted_at) return false;
  return (await getNewsletterStatus(email)) === "none";
}

export default async function DisplayNamePage(props: { searchParams: Promise<{ next?: string; change?: string }> }) {
  const { user } = await requireUser({ allowUnnamed: true });
  const { next, change } = await props.searchParams;
  const target = safeNextPath(next, "/account");
  const named = hasDisplayName(user.name);
  // Already named: nothing to do here, unless they came to change it on purpose.
  if (named && !change) redirect(target);

  const askNewsletter = !named && (await needsNewsletterQuestion(user.id, user.email));

  return named ? (
    <>
      <FocusHeading title="Change your display name">This is how other members see you. Your email address stays private.</FocusHeading>
      <DisplayNameForm initialName={user.name} next={target} askNewsletter={false} submitLabel="Save" />
    </>
  ) : (
    <>
      <FocusHeading eyebrow="Last step" title="Finish your account">
        Choose how other members see you, for example next to your quotes and on activity sign-up lists. Your email address stays private.
      </FocusHeading>
      <DisplayNameForm initialName="" next={target} askNewsletter={askNewsletter} submitLabel="Finish" />
    </>
  );
}
