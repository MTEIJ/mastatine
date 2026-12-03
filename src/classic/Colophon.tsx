import MastatineLogo from "./MastatineLogo";
import Link from "next/link";
import { siteUrl } from "@/lib/env";
import ThemeToggle from "@/components/ThemeToggle";
import { hiddenAppSlugs } from "@/lib/mastapp-visibility";
import { getSession } from "@/lib/session";

export default async function Colophon() {
  // Merch can be hidden under Admin › MastApps; admins keep the link so they can still reach the shop.
  const [hidden, session] = await Promise.all([hiddenAppSlugs(), getSession().catch(() => null)]);
  const showMerch = session?.user.role === "admin" || !hidden.has("merch");
  return (
    <aside id="colophon" className="footer-three cryout" itemScope itemType="http://schema.org/WPSideBar">
      <div id="colophon-inside">

        {/* Column 1: Navigation links */}
        <section className="widget-container">
          <div className="footer-widget-inside" style={{ textAlign: "center" }}>
            <h2 className="widget-title"><span>Information</span></h2>
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {[
                { label: "Privacy Policy", href: "/privacy" },
                { label: "Site rules", href: "/terms" },
                { label: "Documents", href: "/documents" },
                { label: "Contact", href: "/contact" },
                { label: "About", href: "/about" },
              ].map(({ label, href }) => (
                <li key={label} style={{ marginBottom: "0.2em" }}>
                  <a href={href}>{label}</a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Column 2: Logo + tagline */}
        <section className="widget-container" style={{ alignItems: "center" }}>
          <div className="footer-widget-inside" style={{ textAlign: "center" }}>
            <Link href="/" title="M.A. Mastatine" style={{ display: "inline-block" }}>
              <MastatineLogo size={80} />
            </Link>
            <p style={{ marginTop: "0.5em", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", fontSize: "0.85em", color: "var(--text)" }}>
              M.A. Mastatine
            </p>
            <p style={{ fontSize: "0.95em", color: "var(--text-mid)", marginTop: "0.4em" }}>
              Master Association · Maastricht
            </p>
            <p style={{ fontSize: "0.7em", color: "var(--text-mid)", opacity: 0.75, marginTop: "0.4em" }}>
              <Link href="/about#disclaimer" style={{ color: "inherit" }}>Independent initiative, not affiliated with Universiteit Maastricht or S.A. Astatine.</Link>
            </p>
            <ThemeToggle />
          </div>
        </section>

        {/* Column 3: Stay in touch */}
        <section className="widget-container">
          <div className="footer-widget-inside" style={{ textAlign: "center" }}>
            <h2 className="widget-title"><span>Stay in touch</span></h2>
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {[
                { label: "Newsletter", href: "/newsletter", external: false },
                { label: "Calendar", href: `${siteUrl()}/calendar.ics`.replace(/^https?:/, "webcal:"), external: false },
                { label: "Sign in", href: "/login", external: false },
                ...(showMerch ? [{ label: "Merch", href: "/shop", external: false }] : []),
              ].map(({ label, href, external }) => (
                <li key={label} style={{ marginBottom: "0.25em" }}>
                  <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{label}</a>
                </li>
              ))}
            </ul>
          </div>
        </section>

      </div>
    </aside>
  );
}
