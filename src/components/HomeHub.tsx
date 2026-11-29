import Link from "next/link";
import { getCachedUpcomingActivityCards } from "@/lib/activities-cached";
import { getSubscribedIds, type UpcomingActivityCard } from "@/lib/activities";
import { getMembership } from "@/lib/membership";
import { getSession } from "@/lib/session";
import ActivityCard from "@/components/ActivityCard";
import { formatDate, type NewsPost } from "@/lib/news";

const CARDS = 3;
const ACTIVITIES = "/mastapps/activities";

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

async function loadHub() {
  const [session, { isMember }] = await Promise.all([getSession(), getMembership()]);
  const activities = await getCachedUpcomingActivityCards(CARDS, isMember).catch((error) => {
    console.error("Failed to load homepage activities:", (error as Error).message);
    return [] as UpcomingActivityCard[];
  });
  const going = session
    ? await getSubscribedIds(session.user.id, activities.map((a) => a.id)).catch((error) => {
        console.error("Failed to load the viewer's subscriptions:", (error as Error).message);
        return new Set<string>();
      })
    : new Set<string>();
  return { session, activities, going };
}

interface HomeHubProps {
  /** Leads the page (signed in), instead of following the hero. */
  top?: boolean;
  /** The latest news post, shown as one line under the activities. */
  news?: NewsPost | null;
}

/** The latest news as a single line: a pointer to the post, not the post itself. */
function NewsLine({ post }: { post: NewsPost }) {
  return (
    <div className="hub__news">
      <span className="hub__news-label">Latest news</span>
      <Link href={`/news/${post.slug}`} className="hub__news-title">{post.title}</Link>
      <time className="hub__news-date" dateTime={post.date}>{formatDate(post.date)}</time>
      <Link href="/news" className="hub__news-all">All news <Arrow /></Link>
    </div>
  );
}

/** The homepage's way into the association's life: the next activities, and one line for the latest news. */
export default async function HomeHub({ top = false, news = null }: HomeHubProps) {
  const { activities, going } = await loadHub();

  return (
    <section className={top ? "hub hub--top" : "hub"} aria-labelledby="hub-title">
      <div className="hub__head">
        <h2 id="hub-title" className="hub__title">Coming up</h2>
        <Link href={ACTIVITIES} className="hub__all">All activities <Arrow /></Link>
      </div>

      {activities.length === 0 ? (
        <p className="hub__empty">Nothing planned right now. Check back soon.</p>
      ) : (
        <ul className="hub-acts">
          {activities.map((a) => (
            <li key={a.id}><ActivityCard activity={a} going={going.has(a.id)} /></li>
          ))}
        </ul>
      )}

      {news && <NewsLine post={news} />}
    </section>
  );
}
