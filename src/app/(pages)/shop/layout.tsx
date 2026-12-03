import { requireVisibleApp } from "@/lib/mastapp-visibility";

export const instant = false;

/** Merch can be hidden under Admin › MastApps; the shop page then 404s for everyone but admins. */
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  await requireVisibleApp("merch");
  return children;
}
