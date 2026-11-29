/**
 * The page the app installed from mastatine.nl opens on. An installed app belongs to the domain it was installed from,
 * so a plain redirect to the new domain leaves it in a browser view with an address bar, signed out. This page asks
 * people to install the app again from the new address instead. The reverse proxy sends the old app's start page
 * (mastatine.nl/app) here; every other mastatine.nl address still redirects.
 */

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Self-contained HTML (inline styles, no scripts or images) so it works on the old domain without its assets. */
export function appMovedPage(siteUrl: string): string {
  const url = escapeHtml(siteUrl);
  const host = escapeHtml(siteUrl.replace(/^https?:\/\//, ""));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#fff4e2">
<title>Mastatine has moved</title>
<style>
  :root { --bg: #fff4e2; --card: #ffffff; --ink: #1a1d23; --muted: #464c58; --line: #ead8c0; --accent: #f57f20; --on-accent: #2a1000; }
  @media (prefers-color-scheme: dark) { :root { --bg: #131417; --card: #1c1e22; --ink: #e4e5e9; --muted: #b8bec9; --line: #34373e; color-scheme: dark; } }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--ink);
    font: 16px/1.5 Lato, Arial, sans-serif; padding: max(24px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); box-sizing: border-box; }
  main { width: 100%; max-width: 26rem; padding: 2rem 1.5rem; border: 1px solid var(--line); border-radius: 20px; background: var(--card); }
  h1 { margin: 0 0 0.5rem; font-size: 1.75rem; line-height: 1.2; }
  p { margin: 0 0 1rem; color: var(--muted); }
  strong { color: var(--ink); }
  ol { margin: 0 0 1.5rem; padding-left: 1.25rem; display: grid; gap: 0.5rem; }
  .go { display: flex; min-height: 2.75rem; align-items: center; justify-content: center; border-radius: 999px; background: var(--accent);
    color: var(--on-accent); font-weight: 800; text-decoration: none; }
  .go:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  .small { margin: 1rem 0 0; font-size: 0.875rem; text-align: center; }
</style>
</head>
<body>
<main>
  <h1>Mastatine has moved</h1>
  <p>The site now lives at <strong>${host}</strong>. This app still points to the old address, so it needs to be installed once more.</p>
  <ol>
    <li>Open <strong>${host}</strong> in your browser (Chrome on Android, Safari on iPhone).</li>
    <li>Install the app again: in the menu, or on iPhone via Share, then Add to Home Screen.</li>
    <li>Sign in, then remove this old app from your home screen.</li>
  </ol>
  <a class="go" href="${url}/app">Open ${host}</a>
  <p class="small">Your account, activities and masts are all still there.</p>
</main>
</body>
</html>`;
}
