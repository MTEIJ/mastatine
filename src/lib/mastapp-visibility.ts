import { notFound } from "next/navigation";
import sql from "@/lib/db";
import { getSession } from "@/lib/session";

export interface HiddenApp {
  slug: string;
  hidden_by_name: string;
  hidden_at: Date;
}

/** MastApps an admin hid from the hub. On a database error nothing counts as hidden, so the hub never goes blank. */
export async function listHiddenApps(): Promise<HiddenApp[]> {
  try {
    return await sql<HiddenApp[]>`SELECT slug, hidden_by_name, hidden_at FROM hidden_mastapps ORDER BY slug`;
  } catch (error) {
    console.error("Failed to load hidden MastApps:", (error as Error).message);
    return [];
  }
}

export async function hiddenAppSlugs(): Promise<Set<string>> {
  return new Set((await listHiddenApps()).map((a) => a.slug));
}

/** For an app's layout: a hidden app 404s for everyone but admins, as if it did not exist. */
export async function requireVisibleApp(slug: string): Promise<void> {
  const hidden = await hiddenAppSlugs();
  if (!hidden.has(slug)) return;
  const session = await getSession();
  if (session?.user.role !== "admin") notFound();
}
