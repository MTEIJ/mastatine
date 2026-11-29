export interface MailLink {
  label: string;
  href: string;
}

const GMAIL: MailLink = { label: "Open Gmail", href: "https://mail.google.com/mail/u/0/#inbox" };
const OUTLOOK: MailLink = { label: "Open Outlook", href: "https://outlook.live.com/mail/0/" };
const OUTLOOK_WORK: MailLink = { label: "Open Outlook", href: "https://outlook.office.com/mail/" };
const ICLOUD: MailLink = { label: "Open iCloud Mail", href: "https://www.icloud.com/mail" };
const PROTON: MailLink = { label: "Open Proton Mail", href: "https://mail.proton.me/" };

/** Personal mail domains, and Maastricht University, whose mail runs on Microsoft 365. */
const BY_DOMAIN: Record<string, MailLink> = {
  "gmail.com": GMAIL,
  "googlemail.com": GMAIL,
  "outlook.com": OUTLOOK,
  "hotmail.com": OUTLOOK,
  "live.com": OUTLOOK,
  "msn.com": OUTLOOK,
  "icloud.com": ICLOUD,
  "me.com": ICLOUD,
  "mac.com": ICLOUD,
  "proton.me": PROTON,
  "protonmail.com": PROTON,
  "maastrichtuniversity.nl": OUTLOOK_WORK,
};

/**
 * A shortcut to the webmail for the address the sign-in email went to, or null when we cannot tell. Subdomains count,
 * so student.maastrichtuniversity.nl finds the university's Outlook.
 */
export function mailLinkFor(email: string): MailLink | null {
  const domain = email.trim().toLowerCase().split("@")[1];
  if (!domain) return null;
  const parts = domain.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const link = BY_DOMAIN[parts.slice(i).join(".")];
    if (link) return link;
  }
  return null;
}
