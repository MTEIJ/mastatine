import { Suspense } from "react";
import { cacheLife } from "next/cache";
import sql from "@/lib/db";
import { MastSlide } from "@/lib/types";
import { describeDbError } from "@/lib/db";
import { PAGE_SIZE, listTowers, parseQuery, type TowerPage } from "@/lib/towers";
import HeroCarousel from "@/classic/HeroCarousel";
import TowerGrid from "@/classic/TowerGrid";
import SubmitModal from "@/classic/SubmitModal";
import { getLatestNews } from "@/lib/news";
import HomeHub from "@/components/HomeHub";
import HomeIntro from "@/components/HomeIntro";
import { getSession } from "@/lib/session";

async function getFirstPage(q: string): Promise<TowerPage> {
  try {
    return await listTowers({ sort: "rating", q, offset: 0, limit: PAGE_SIZE });
  } catch (error) {
    console.error(`Failed to load towers: ${describeDbError(error)}`);
    return { towers: [], hasMore: false };
  }
}


/**
 * The Mast of the Month: the highest-rated mast, whenever it was submitted, that was not one of the last two winners.
 * It is picked the first time the homepage is shown in a month and kept in `mast_of_month`, so it stays up all month.
 *
 * Cached for a minute. It throws on failure so an error is never cached; `getMastsOfMonth` below turns that into an
 * empty list.
 */
async function loadMastsOfMonth(): Promise<MastSlide[]> {
  "use cache";
  cacheLife("minutes");
  const month = sql`DATE_TRUNC('month', NOW() AT TIME ZONE 'Europe/Amsterdam')::date`;
  // ON CONFLICT: two requests at the start of a month may both try; the first one wins and both then read it.
  await sql`
    INSERT INTO mast_of_month (month, tower_id)
    SELECT ${month}, t.id
    FROM towers t
    WHERE NOT EXISTS (SELECT 1 FROM mast_of_month m WHERE m.month = ${month})
    ORDER BY
      -- The two previous winners are passed over; with fewer than three masts one of them may still win.
      t.id IN (SELECT m.tower_id FROM mast_of_month m WHERE m.month < ${month} ORDER BY m.month DESC LIMIT 2),
      t.vote_count DESC, t.created_at ASC
    LIMIT 1
    ON CONFLICT (month) DO NOTHING
  `;
  const rows = await sql<MastSlide[]>`
    SELECT
      t.id, t.title, t.image_url, t.submitter_name, t.vote_count,
      (SELECT COUNT(*)::int FROM votes WHERE votes.tower_id = t.id) AS total_votes,
      t.description, t.height, t.created_at
    FROM mast_of_month m
    JOIN towers t ON t.id = m.tower_id
    WHERE m.month = ${month}
  `;
  return Array.from(rows);
}

async function getMastsOfMonth(): Promise<MastSlide[]> {
  try {
    return await loadMastsOfMonth();
  } catch (error) {
    console.error(`Failed to load mast of the month: ${describeDbError(error)}`);
    return [];
  }
}

/** Whether someone is signed in; a broken auth setup shows the visitor homepage rather than an error. */
async function isSignedIn(): Promise<boolean> {
  try {
    return Boolean(await getSession());
  } catch (error) {
    console.error("Failed to read the session:", (error as Error).message);
    return false;
  }
}

// Rendered per request: the database is local, and the build has no DB to prerender from.

export const instant = false;

export default async function HomePage(
  props: { searchParams?: Promise<{ [key: string]: string | string[] | undefined }> }
) {
  const q = parseQuery((await props.searchParams)?.s);
  const [firstPage, mastsOfMonth, latest, signedIn] = await Promise.all([
    getFirstPage(q),
    getMastsOfMonth(),
    getLatestNews(),
    isSignedIn(),
  ]);

  /*
   * Visitors: the introduction (with Join and Submit), what is coming up, then the masts, best-rated
   * first, without a Mast of the Month banner. Members already know who we are: what is coming up, the Mast of the Month banner, then the
   * masts, with the banner's mast left out of the grid so it does not show twice.
   */
  if (!signedIn) {
    return (
      <>
        <HomeIntro />
        <Suspense fallback={null}>
          <HomeHub news={latest} />
        </Suspense>
        <MastGrid firstPage={firstPage} q={q} />
      </>
    );
  }

  return (
    <>
      {/* What is on, plus one line for the latest news. Streamed, so the masts below are not held back. */}
      <Suspense fallback={null}>
        <HomeHub top news={latest} />
      </Suspense>

      <section className="lp-slider-overlay" id="home">
        <div className="lp-dynamic-slider">
          <HeroCarousel masts={mastsOfMonth} />
        </div>
      </section>

      <MastGrid firstPage={firstPage} q={q} excludeId={mastsOfMonth[0]?.id} />
    </>
  );
}

function MastGrid({ firstPage, q, excludeId }: { firstPage: TowerPage; q: string; excludeId?: string }) {
  return (
    <>
      <div id="towers" style={{ scrollMarginTop: "2rem" }} />
      <section id="lp-posts">
        <div className="lp-posts-inside">
          <TowerGrid initialPage={firstPage} initialQuery={q} excludeId={excludeId} toolbarAction={<SubmitModal variant="compact" />} />
        </div>
      </section>
    </>
  );
}
