"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getApps } from "@/content/apps";
import sql from "@/lib/db";
import { requireAdmin } from "@/lib/session";

const PAGE = "/admin/mastapps";

/** Hide or show one MastApp on the hub. Only apps from getApps() can be hidden; Admin and Finance always stay. Hiding Merch also hides /shop. */
export async function setAppHidden(formData: FormData) {
  const admin = await requireAdmin();
  const slug = String(formData.get("slug") ?? "");
  const hide = formData.get("hide") === "1";
  if (!getApps().some((a) => a.slug === slug)) redirect(`${PAGE}?notice=invalid`);

  if (hide) {
    await sql`
      INSERT INTO hidden_mastapps (slug, hidden_by_name) VALUES (${slug}, ${admin.user.name || "Unnamed"})
      ON CONFLICT (slug) DO NOTHING
    `;
  } else {
    await sql`DELETE FROM hidden_mastapps WHERE slug = ${slug}`;
  }
  // The sidebar, footer and app tab bar link to apps too, so refresh every page.
  revalidatePath("/", "layout");
  redirect(`${PAGE}?notice=${hide ? "hidden" : "shown"}`);
}
