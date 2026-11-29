import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { safeNextPath } from "@/lib/safe-redirect";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

const ERRORS: Record<string, string> = {
  INVALID_TOKEN: "That sign-in link has expired or was already used. Enter your email for a new one.",
  EXPIRED_TOKEN: "That sign-in link has expired. Enter your email for a new one.",
};
const FALLBACK_ERROR = "Something went wrong signing you in. Enter your email for a new link.";

export const instant = false;

export default async function LoginPage(props: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await props.searchParams;
  const target = safeNextPath(next, "/account");
  if (await getSession()) redirect(target);

  return <LoginForm next={target} linkError={error ? (ERRORS[error] ?? FALLBACK_ERROR) : undefined} />;
}
