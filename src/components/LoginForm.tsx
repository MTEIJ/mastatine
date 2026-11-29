"use client";

import { useEffect, useId, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { mailLinkFor } from "@/lib/mail-links";
import { hasDisplayName } from "@/lib/profile";
import { FocusHeading } from "@/classic/FocusShell";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/classes";

type Status = "idle" | "sending" | "sent";

/** Seconds before another link and code can be requested (the server allows three sends a minute). */
const RESEND_COOLDOWN_S = 60;
const CODE_LENGTH = 6;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOO_MANY = "Too many attempts. Please wait a minute and try again.";

/**
 * Where people land after signing in. Existing accounts pass the welcome page, which asks the newsletter question once.
 * New accounts finish their account first (display name and the newsletter question on one screen).
 */
function destinations(next: string) {
  return {
    existing: `/welcome?next=${encodeURIComponent(next)}`,
    created: `/account/name?next=${encodeURIComponent(next)}`,
  };
}

function normalise(email: string): string {
  return email.trim().toLowerCase();
}

interface LoginFormProps {
  next: string;
  /** A problem with the link that brought the visitor here (expired, already used). */
  linkError?: string;
}

export default function LoginForm({ next, linkError }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  // Set while a code is being checked or the page is leaving: stops a second submit and the tab poll below.
  const signingIn = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  // The link often opens in a new tab: once it signs the visitor in, move this tab along too.
  useEffect(() => {
    if (status !== "sent") return;
    const timer = window.setInterval(async () => {
      if (signingIn.current) return;
      const { data } = await authClient.getSession();
      if (!data || signingIn.current) return;
      signingIn.current = true;
      const target = destinations(next);
      window.location.assign(hasDisplayName(data.user.name) ? target.existing : target.created);
    }, 3000);
    const stop = window.setTimeout(() => window.clearInterval(timer), 10 * 60 * 1000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [status, next]);

  /** Emails a sign-in link with a code; returns an error message, or "" when it was sent. */
  async function sendLink(): Promise<string> {
    const target = destinations(next);
    const { error: authError } = await authClient.signIn.magicLink({
      email: normalise(email),
      callbackURL: target.existing,
      newUserCallbackURL: target.created,
    });
    if (!authError) return "";
    return authError.status === 429 ? TOO_MANY : "We could not send the email right now. Please try again.";
  }

  async function handleEmail(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!EMAIL_SHAPE.test(email.trim())) {
      setError(email.trim() ? "Enter an email address in the format you@example.com." : "Enter your email address.");
      return;
    }
    setError("");
    setStatus("sending");
    const failure = await sendLink();
    if (failure) {
      setStatus("idle");
      setError(failure);
      return;
    }
    setStatus("sent");
    setCooldown(RESEND_COOLDOWN_S);
  }

  if (status === "sent") {
    return (
      <CodeStep
        email={normalise(email)}
        next={next}
        claimSignIn={() => {
          if (signingIn.current) return false;
          signingIn.current = true;
          return true;
        }}
        releaseSignIn={() => {
          signingIn.current = false;
        }}
        cooldown={cooldown}
        onResend={async () => {
          const failure = await sendLink();
          setCooldown(RESEND_COOLDOWN_S);
          return failure;
        }}
        onChangeEmail={() => {
          setStatus("idle");
          setError("");
        }}
      />
    );
  }

  return (
    <>
      <FocusHeading title="Sign in to Mastatine">
        We&rsquo;ll email you a link and a code. New here? This creates your account. No password needed.
      </FocusHeading>
      {linkError && (
        <p role="alert" className="mb-5 rounded-md bg-danger/10 px-4 py-3 text-sm text-danger">{linkError}</p>
      )}
      <EmailForm email={email} setEmail={setEmail} error={error} sending={status === "sending"} onSubmit={handleEmail} />
    </>
  );
}

interface EmailFormProps {
  email: string;
  setEmail: (value: string) => void;
  error: string;
  sending: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

function EmailForm({ email, setEmail, error, sending, onSubmit }: EmailFormProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <Label htmlFor={`${id}-email`}>Email address</Label>
        <Input
          id={`${id}-email`}
          type="email"
          required
          autoFocus
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="py-3 text-base"
        />
      </div>
      {error && <p id={errorId} role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={sending} variant="primary" className="w-full py-3 text-base">
        {sending ? "Sending…" : "Continue with email"}
      </Button>
    </form>
  );
}

interface CodeStepProps {
  email: string;
  next: string;
  /**
   * Marks a sign-in as under way (shared with the tab poll); false when one already is. Called on submit, before the
   * verifying state re-renders: two submits in one tick (Enter as the sixth digit auto-submits) both see stale state.
   */
  claimSignIn: () => boolean;
  /** The code failed: allow another attempt. */
  releaseSignIn: () => void;
  cooldown: number;
  /** Sends a new link and code; resolves to an error message, or "" when it was sent. */
  onResend: () => Promise<string>;
  onChangeEmail: () => void;
}

function CodeStep({ email, next, claimSignIn, releaseSignIn, cooldown, onResend, onChangeEmail }: CodeStepProps) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState("");
  const mail = mailLinkFor(email);

  async function handleCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (code.length !== CODE_LENGTH || !claimSignIn()) return;
    setError("");
    setNotice("");
    setVerifying(true);
    const { data, error: authError } = await authClient.signIn.emailOtp({ email, otp: code });
    if (authError || !data) {
      releaseSignIn();
      setVerifying(false);
      setCode("");
      inputRef.current?.focus();
      setError(authError?.status === 429 ? TOO_MANY : "That code is not right or has expired. Try again, or send a new one.");
      return;
    }
    const target = destinations(next);
    window.location.assign(hasDisplayName(data.user.name) ? target.existing : target.created);
  }

  function changeCode(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    if (error) setError("");
    // A full code (typed, pasted or autofilled) signs in straight away; requestSubmit runs the same handler as the button.
    if (digits.length === CODE_LENGTH) queueMicrotask(() => formRef.current?.requestSubmit());
  }

  async function handleResend() {
    setError("");
    setNotice("");
    setResending(true);
    const failure = await onResend();
    setResending(false);
    if (failure) {
      setError(failure);
      return;
    }
    setCode("");
    setNotice("We sent a new email. Use the code from the newest one.");
  }

  return (
    <div>
      <FocusHeading title="Check your email">
        We sent a link and a code to <strong className="text-ink">{email}</strong>.{" "}
        <button type="button" className="focus-link" onClick={onChangeEmail}>Change</button>
      </FocusHeading>

      <form ref={formRef} onSubmit={handleCode} className="space-y-4" noValidate>
        <div>
          <Label htmlFor={`${id}-code`}>Enter the 6-digit code</Label>
          <p id={`${id}-hint`} className="mb-3 text-sm text-muted">Or open the link in the email. Both work once and expire in 10 minutes.</p>
          <input
            ref={inputRef}
            id={`${id}-code`}
            type="text"
            name="otp"
            required
            autoFocus
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={CODE_LENGTH * 2}
            spellCheck={false}
            value={code}
            onChange={(e) => changeCode(e.target.value)}
            readOnly={verifying}
            aria-busy={verifying}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
            className="code-input"
          />
        </div>
        {error && <p id={`${id}-error`} role="alert" className="text-sm text-danger">{error}</p>}
        {notice && <p role="status" className="text-sm text-muted">{notice}</p>}
        <Button type="submit" disabled={verifying || code.length !== CODE_LENGTH} variant="primary" className="w-full py-3 text-base">
          {verifying ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      {mail && (
        <a href={mail.href} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "secondary" }, "mt-3 w-full py-3")}>
          {mail.label}
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
        </a>
      )}

      <p className="mt-6 text-center text-sm text-muted">
        Nothing there? Check your spam folder, or{" "}
        {cooldown > 0 ? (
          <span>send a new code in {cooldown}s.</span>
        ) : (
          <button type="button" className="focus-link" onClick={handleResend} disabled={resending}>
            {resending ? "sending…" : "send a new code"}
          </button>
        )}
      </p>
    </div>
  );
}
