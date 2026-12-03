"use client";

import { createContext, useContext } from "react";

interface AccountState {
  signedIn: boolean;
  isAdmin: boolean;
  /** Treasurer or auditor: shows the Finance tile. The finance pages check access again on the server. */
  isFinance: boolean;
  /** MastApps hidden from this visitor under Admin › MastApps (always empty for admins). Their links are left out. */
  hiddenApps: readonly string[];
}

const AccountStateContext = createContext<AccountState>({ signedIn: false, isAdmin: false, isFinance: false, hiddenApps: [] });

/**
 * Who is signed in, resolved on the server by the root layout. Reading it here instead of asking the browser's auth
 * client keeps that client (and one extra request per page view) out of every page's JavaScript.
 */
export function AccountStateProvider({ signedIn, isAdmin, isFinance, hiddenApps, children }: AccountState & { children: React.ReactNode }) {
  return <AccountStateContext value={{ signedIn, isAdmin, isFinance, hiddenApps }}>{children}</AccountStateContext>;
}

export function useAccountState(): AccountState {
  return useContext(AccountStateContext);
}
