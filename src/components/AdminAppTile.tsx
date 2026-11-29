"use client";

import AppTile from "@/components/AppTile";
import { ADMIN_APP } from "@/content/apps";
import { useAccountState } from "@/components/AccountState";

// Mirrors MEMBERSHIP_REQUESTS_PATH in src/lib/membership.ts, which is server-only (it imports the database).
const MEMBERSHIP_REQUESTS_PATH = "/admin/users?filter=requests";

/** Only admins see the admin tile; the root layout tells us who is signed in. `requests` are membership requests waiting. */
export default function AdminAppTile({ requests = 0 }: { requests?: number }) {
  const { isAdmin } = useAccountState();
  if (!isAdmin) return null;
  const detail = requests > 0 ? `${requests} membership ${requests === 1 ? "request" : "requests"} waiting` : undefined;
  return (
    <li>
      <AppTile app={requests > 0 ? { ...ADMIN_APP, href: MEMBERSHIP_REQUESTS_PATH } : ADMIN_APP} detail={detail} />
    </li>
  );
}
