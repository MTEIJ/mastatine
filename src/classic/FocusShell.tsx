import Link from "next/link";
import type { ReactNode } from "react";
import MastatineLogo from "./MastatineLogo";

/**
 * Signing in and finishing an account. No sidebar, agenda, announcement or footer: the logo, a way back and one card,
 * so the only thing on screen is the next step.
 */
export default function FocusShell({ children }: { children: ReactNode }) {
  return (
    <div className="focus-shell">
      <header className="focus-shell__bar">
        <Link href="/" className="focus-shell__brand" aria-label="M.A. Mastatine, home">
          <MastatineLogo size={36} />
          <span>M.A. Mastatine</span>
        </Link>
        <Link href="/" className="focus-shell__back">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M19 12H5M11 18l-6-6 6-6" />
          </svg>
          Back to site
        </Link>
      </header>
      <main id="main" className="focus-shell__main">
        <div className="focus-shell__card">{children}</div>
      </main>
    </div>
  );
}

/** The heading block at the top of a focus card. */
export function FocusHeading({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="focus-heading">
      {eyebrow && <p className="focus-heading__eyebrow">{eyebrow}</p>}
      <h1 className="focus-heading__title">{title}</h1>
      {children && <div className="focus-heading__text">{children}</div>}
    </div>
  );
}
