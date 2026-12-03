import { requireVisibleApp } from "@/lib/mastapp-visibility";

export const instant = false;

/** Admins can hide this app under Admin › MastApps; its pages then 404 for everyone else. */
export default async function MinutesLayout({ children }: { children: React.ReactNode }) {
  await requireVisibleApp("minutes");
  return children;
}
