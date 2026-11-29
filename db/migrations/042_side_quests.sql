-- Side Quests MastApp: silly challenges members prove with photos. Other members confirm the proof (3 thumbs-up), or
-- the board settles it. Points are never stored as a total: the leaderboard adds up confirmed submissions, so a
-- reversed decision fixes itself. Each submission keeps the points it earned (points_awarded), so editing a quest later
-- never re-scores past seasons. Rules live in src/lib/quest-rules.ts.
CREATE TABLE IF NOT EXISTS quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 80),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  proof_hint TEXT NOT NULL DEFAULT '' CHECK (char_length(proof_hint) <= 200),
  tier TEXT NOT NULL CHECK (tier IN ('common', 'rare', 'epic', 'legendary')),
  points INTEGER NOT NULL CHECK (points BETWEEN 1 AND 1000),
  repeatable BOOLEAN NOT NULL DEFAULT FALSE,
  cooldown_days INTEGER NOT NULL DEFAULT 0 CHECK (cooldown_days BETWEEN 0 AND 365),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'retired')),
  is_weekly BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- At most one weekly quest at a time.
CREATE UNIQUE INDEX IF NOT EXISTS quests_one_weekly_idx ON quests (is_weekly) WHERE is_weekly;

-- season is fixed when the proof is sent ("2026-27"), so the leaderboard of a past season never changes.
CREATE TABLE IF NOT EXISTS quest_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quest_id UUID NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  caption TEXT NOT NULL DEFAULT '' CHECK (char_length(caption) <= 280),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'disputed', 'rejected')),
  decided_by TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  decided_at TIMESTAMPTZ,
  reject_reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reject_reason) <= 200),
  season TEXT NOT NULL CHECK (season ~ '^\d{4}-\d{2}$'),
  points_awarded INTEGER CHECK (points_awarded BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((status = 'confirmed') = (points_awarded IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS quest_submissions_quest_user_idx ON quest_submissions (quest_id, user_id);
-- One open submission per member per quest, so a double click can never queue the same quest twice.
CREATE UNIQUE INDEX IF NOT EXISTS quest_submissions_one_open_idx ON quest_submissions (quest_id, user_id) WHERE status IN ('pending', 'disputed');
CREATE INDEX IF NOT EXISTS quest_submissions_user_idx ON quest_submissions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS quest_submissions_feed_idx ON quest_submissions (created_at DESC);
CREATE INDEX IF NOT EXISTS quest_submissions_season_idx ON quest_submissions (season) WHERE status = 'confirmed';

-- Photos are served to members only (src/app/uploads/[filename]/route.ts) and kept by the orphan purge.
CREATE TABLE IF NOT EXISTS quest_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES quest_submissions(id) ON DELETE CASCADE,
  url TEXT NOT NULL CHECK (url ~ '^/uploads/[a-z0-9-]+\.webp$'),
  position SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS quest_photos_submission_idx ON quest_photos (submission_id, position);
CREATE INDEX IF NOT EXISTS quest_photos_url_idx ON quest_photos (url);

-- One thumbs-up or flag per member per submission.
CREATE TABLE IF NOT EXISTS quest_reviews (
  submission_id UUID NOT NULL REFERENCES quest_submissions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  verdict TEXT NOT NULL CHECK (verdict IN ('legit', 'not_convinced')),
  reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (submission_id, user_id)
);
CREATE INDEX IF NOT EXISTS quest_reviews_user_idx ON quest_reviews (user_id, created_at DESC);

-- Starter quests from the plan, as drafts: the board edits them and puts the ones it likes live.
INSERT INTO quests (title, description, proof_hint, tier, points, repeatable, cooldown_days) VALUES
  ('Finish crate sitting', 'Sit on a crate until it is done. Alcohol-free crates count.', 'Photo of the empty crate with you on it', 'legendary', 100, FALSE, 0),
  ('Organise a Mastatine drink at your house', 'Invite at least 4 members over for a drink.', 'Group photo with 4+ members at your place', 'epic', 50, FALSE, 0),
  ('Mast on a mast', 'Get Mastatine merch or a mast to a real mast. Never climb: the photo is taken from the ground.', 'Photo taken from the ground', 'legendary', 100, FALSE, 0),
  ('Wear Mastatine merch somewhere unexpected', 'The more unexpected, the better.', 'Photo of you wearing it', 'common', 10, TRUE, 7),
  ('Bring a first-timer to an activity', 'Bring someone who has never been to a Mastatine activity.', 'Photo with them at the activity', 'rare', 25, TRUE, 0),
  ('Take a photo with every board member in one evening', 'All of them, one evening.', 'One photo per board member, same evening', 'rare', 25, FALSE, 0),
  ('Spot the tallest mast in your hometown', 'Find it and say which town it is in.', 'Photo of the mast, town in the caption', 'common', 10, TRUE, 0),
  ('Cook dinner for 3+ members', 'Home-cooked, at least 3 members at the table.', 'Photo of the table', 'rare', 25, FALSE, 0),
  ('Recreate an old Mastatine photo', 'Same pose, same place, years later.', 'Old and new photo side by side', 'rare', 25, TRUE, 0),
  ('Visit a mast in another country', 'Any mast, as long as it is abroad.', 'Photo with the mast, country in the caption', 'epic', 50, TRUE, 0),
  ('Teach another member a skill', 'Anything from juggling to soldering.', 'Photo of the lesson', 'rare', 25, TRUE, 0);
