import { requireVisibleApp } from "@/lib/mastapp-visibility";

export const instant = false;

/** Admins can hide this app under Admin › MastApps; its pages then 404 for everyone else. */
export default async function ActivitiesLayout({ children }: { children: React.ReactNode }) {
  await requireVisibleApp("activities");
  return children;
}
