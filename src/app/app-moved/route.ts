import { connection } from "next/server";
import { siteUrl } from "@/lib/env";
import { appMovedPage } from "@/lib/app-moved";

/** Shown to the app installed from the old domain; see src/lib/app-moved.ts. */
export async function GET() {
  await connection(); // SITE_URL is a runtime setting, so it must not be baked in at build time
  return new Response(appMovedPage(siteUrl()), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
