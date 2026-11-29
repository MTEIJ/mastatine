import type { Metadata } from "next";
import { redirect } from "next/navigation";
import sql from "@/lib/db";
import { getNewsletterStatus } from "@/lib/newsletter";
import { safeNextPath } from "@/lib/safe-redirect";
import { requireUser } from "@/lib/session";
import { answerNewsletterPrompt } from "./actions";
import { Button } from "@/components/ui/Button";
import { FocusHeading } from "@/classic/FocusShell";

export const metadata: Metadata = { title: "Welcome", robots: { index: false } };

const PROMISES = ["About four emails a year, never more than one a month.", "One-click unsubscribe in every email.", "You can change your mind any time on your account page."];

/**
 * Shown right after signing in, but only until the newsletter question has been answered (yes, no, or "not now").
 * Anyone who already has a subscription record has answered before and passes straight through.
 */
export const instant = false;

export default async function WelcomePage(props: { searchParams: Promise<{ next?: string }> }) {
  const { user } = await requireUser({ allowUnnamed: true });
  const next = safeNextPath((await props.searchParams).next, "/account");

  const [row] = await sql<{ newsletter_prompted_at: Date | null }[]>`SELECT newsletter_prompted_at FROM "user" WHERE id = ${user.id}`;
  const answered = !!row?.newsletter_prompted_at || (await getNewsletterStatus(user.email)) !== "none";
  if (answered) {
    if (!row?.newsletter_prompted_at) await sql`UPDATE "user" SET newsletter_prompted_at = NOW() WHERE id = ${user.id}`;
    redirect(next);
  }

  return (
    <>
      <FocusHeading title="Want the newsletter?">You are signed in. One quick question: the best masts, the news and what is coming up, by email.</FocusHeading>
      <ul className="mb-6 space-y-2 text-sm text-muted">
        {PROMISES.map((promise) => (
          <li key={promise} className="flex gap-3">
            <span className="mt-0.5 text-accent-text" aria-hidden>✓</span>
            {promise}
          </li>
        ))}
      </ul>
      <form action={answerNewsletterPrompt} className="space-y-3">
        <input type="hidden" name="next" value={next} />
        <Button type="submit" name="answer" value="yes" variant="primary" className="w-full py-3 text-base">Yes, send it to me</Button>
        <div className="grid grid-cols-2 gap-3">
          <Button type="submit" name="answer" value="no" variant="secondary" className="w-full py-3">No thanks</Button>
          <Button type="submit" name="answer" value="later" variant="ghost" className="w-full py-3">Not now</Button>
        </div>
      </form>
    </>
  );
}
