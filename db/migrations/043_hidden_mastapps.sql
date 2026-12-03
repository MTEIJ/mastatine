-- MastApps an admin has hidden (for example an experimental one). A hidden app has no tile on the hub and its pages 404
-- for everyone but admins, who still see it, marked "Hidden", so they can try it out. The slug is MastApp.slug from
-- src/content/apps.tsx. Removing the row shows the app again.
CREATE TABLE IF NOT EXISTS hidden_mastapps (
  slug TEXT PRIMARY KEY,
  hidden_by_name TEXT NOT NULL,
  hidden_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
