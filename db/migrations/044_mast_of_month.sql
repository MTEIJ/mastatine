-- The Mast of the Month, one row per month. The homepage fills in the row for a month the first time it is shown that
-- month: the highest-rated mast, however old, that was not one of the two previous winners. Deleting a mast removes
-- its rows, and the homepage then picks again for that month.
CREATE TABLE IF NOT EXISTS mast_of_month (
  month DATE PRIMARY KEY,
  tower_id UUID NOT NULL REFERENCES towers(id) ON DELETE CASCADE,
  chosen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS mast_of_month_tower_id_idx ON mast_of_month(tower_id);
