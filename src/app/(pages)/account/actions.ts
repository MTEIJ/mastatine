"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { APIError } from "better-auth/api";
import { getAuth } from "@/lib/auth";
import sql from "@/lib/db";
import { setNewsletterChoice } from "@/lib/newsletter";
import { validateDisplayName } from "@/lib/profile";
import { safeNextPath } from "@/lib/safe-redirect";
import { requireUser } from "@/lib/session";

export interface DisplayNameState {
  error?: string;
}

/**
 * Saves the display name, then continues to where the person was going. When the form asked the newsletter question
 * (new accounts), a ticked box subscribes them. An unticked box stores nothing about them (like "not now" on the welcome
 * page); either way the question is not asked again.
 */
export async function saveDisplayName(_prev: DisplayNameState, formData: FormData): Promise<DisplayNameState> {
  const { user } = await requireUser({ allowUnnamed: true });
  const parsed = validateDisplayName(String(formData.get("name") ?? ""));
  if ("error" in parsed) return { error: parsed.error };

  // Through Better Auth, not SQL: it also rewrites the cached copy of the user in the session cookie. Without that the next
  // page still saw no name for up to a minute and sent new members straight back to this form.
  try {
    await getAuth().api.updateUser({ headers: await headers(), body: { name: parsed.name } });
  } catch (error) {
    if (error instanceof APIError) return { error: error.message || "Could not save your name. Please try again." };
    throw error;
  }
  if (formData.get("newsletter_asked") === "1") {
    if (formData.get("newsletter") === "yes") await setNewsletterChoice(user.email, true);
    await sql`UPDATE "user" SET newsletter_prompted_at = COALESCE(newsletter_prompted_at, NOW()) WHERE id = ${user.id}`;
  }
  revalidatePath("/", "layout");
  redirect(safeNextPath(String(formData.get("next") ?? ""), "/account"));
}

/** The newsletter setting on the account page. The person is signed in, so their address is already verified. */
export async function setNewsletter(formData: FormData): Promise<void> {
  const { user } = await requireUser();
  await setNewsletterChoice(user.email, formData.get("subscribe") === "yes");
  await sql`UPDATE "user" SET newsletter_prompted_at = COALESCE(newsletter_prompted_at, NOW()) WHERE id = ${user.id}`;
  revalidatePath("/account");
}
