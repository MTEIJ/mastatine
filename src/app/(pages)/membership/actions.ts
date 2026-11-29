"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import sql from "@/lib/db";
import { membershipRequestedEmail } from "@/lib/email-templates";
import { sendMail } from "@/lib/mailer";
import { MEMBERSHIP_REQUESTS_PATH, REREQUEST_COOLDOWN_DAYS } from "@/lib/membership";
import { pushToUsers } from "@/lib/push";
import { requireUser } from "@/lib/session";

/**
 * Asks for membership and tells the admins. Asking again while pending, or while already a member, changes nothing.
 * After a decline or an ended membership the person waits out a cooldown; a lapsed member can ask straight away.
 */
export async function requestMembership(): Promise<void> {
  const { user } = await requireUser();
  const [asked] = await sql<{ name: string; email: string }[]>`
    UPDATE "user" SET member_status = 'pending', member_requested_at = NOW()
    WHERE id = ${user.id} AND NOT is_member(id) AND member_status <> 'pending'
      AND (member_status NOT IN ('declined', 'revoked') OR member_decided_at IS NULL
           OR member_decided_at < NOW() - make_interval(days => ${REREQUEST_COOLDOWN_DAYS}))
    RETURNING name, email
  `;
  if (asked) after(() => notifyAdmins(asked));
  revalidatePath("/account");
  revalidatePath("/membership");
  revalidatePath("/admin/users");
}

/** Email plus a push notification, so the request does not wait until an admin happens to open the admin area. */
async function notifyAdmins(person: { name: string; email: string }): Promise<void> {
  const admins = await sql<{ id: string; email: string }[]>`SELECT id, email FROM "user" WHERE role = 'admin' AND NOT banned`;
  const name = person.name.trim() || null;
  // Best effort, never throws. The tag makes several requests replace each other instead of piling up.
  await pushToUsers(admins.map((a) => a.id), {
    title: "New membership request",
    body: `${name ?? "Someone"} asked to become a member. Tap to review.`,
    url: MEMBERSHIP_REQUESTS_PATH,
    tag: "membership-requests",
  });
  const message = membershipRequestedEmail({ name, email: person.email });
  // One mail per admin so nobody sees the other addresses.
  const results = await Promise.allSettled(admins.map((admin) => sendMail({ to: admin.email, ...message })));
  for (const result of results) {
    if (result.status === "rejected") console.error("Failed to send the membership request email:", (result.reason as Error).message);
  }
}
