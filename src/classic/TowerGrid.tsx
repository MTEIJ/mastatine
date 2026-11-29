"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import TowerCard from "./TowerCard";
import TowerDetailModal from "./TowerDetailModal";
import { Tower } from "@/lib/types";
import { getOrCreateVoterId } from "@/lib/voter-id";
import { submitVote, type VoteDirection } from "@/lib/vote";
import type { SortKey, TowerPage } from "@/lib/towers";
import { MASTS_CHANGED_EVENT } from "@/lib/events";

const SORT_LABELS: Record<SortKey, string> = {
  rating: "Top rated",
  newest: "Newest",
  height: "Tallest",
};

const SEARCH_DEBOUNCE_MS = 250;

interface TowerGridProps {
  initialPage: TowerPage;
  initialQuery: string;
  children?: React.ReactNode;
  /**
   * "home" (default): the homepage's floating sort/search button on phones, the white-on-orange bar on desktop.
   * "page": the Masts page, a plain toolbar above the grid (search field, sort chips and `toolbarAction`, e.g. submit).
   */
  variant?: "home" | "page";
  /** Shown in the toolbar: the Masts page's toolbar row, or the end of the homepage's sort/search bar. */
  toolbarAction?: React.ReactNode;
  /** A mast already featured above the grid (the Mast of the Month), left out so it does not show twice. */
  excludeId?: string;
}

async function fetchPage(sort: SortKey, q: string, offset: number): Promise<TowerPage> {
  const params = new URLSearchParams({ sort, q, offset: String(offset) });
  const res = await fetch(`/api/towers?${params}`);
  if (!res.ok) throw new Error(`Failed to load towers (${res.status})`);
  return res.json();
}

export default function TowerGrid({ initialPage, initialQuery, children, variant = "home", toolbarAction, excludeId }: TowerGridProps) {
  const [towers, setTowers] = useState<Tower[]>(initialPage.towers);
  const [hasMore, setHasMore] = useState(initialPage.hasMore);
  const [loading, setLoading] = useState(false);
  const [voteMap, setVoteMap] = useState<Map<string, VoteDirection>>(new Map());
  const [selectedTower, setSelectedTower] = useState<Tower | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("rating");
  const [searchValue, setSearchValue] = useState(initialQuery);

  const [gridInView, setGridInView] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [floatTarget, setFloatTarget] = useState<HTMLElement | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sentinel = useRef<HTMLDivElement>(null);

  // Replaces the list (offset 0) or appends the next page; stale responses are dropped.
  const load = useCallback(async (sort: SortKey, q: string, offset: number) => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const page = await fetchPage(sort, q, offset);
      if (id !== requestId.current) return;
      setTowers((prev) =>
        offset === 0 ? page.towers : [...prev, ...page.towers.filter((t) => !prev.some((p) => p.id === t.id))],
      );
      setHasMore(page.hasMore);
    } catch (error) {
      if (id === requestId.current) console.error(error);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  function changeSort(key: SortKey) {
    setSortKey(key);
    void load(key, searchValue.trim(), 0);
  }

  function changeSearch(value: string) {
    setSearchValue(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => void load(sortKey, value.trim(), 0), SEARCH_DEBOUNCE_MS);
  }

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  useEffect(() => {
    if (variant === "page") return;
    const phone = window.matchMedia("(max-width: 650px)");
    const sync = () => setFloatTarget(phone.matches ? document.body : null);
    sync();
    phone.addEventListener("change", sync);
    return () => phone.removeEventListener("change", sync);
  }, [variant]);

  // A tap anywhere outside the open panel closes it.
  useEffect(() => {
    if (!panelOpen) return;
    const close = (event: PointerEvent) => {
      if (!controlsRef.current?.contains(event.target as Node)) setPanelOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [panelOpen]);

  // Phones show the sort/search button only while the grid is on screen; it closes when the grid leaves.
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      setGridInView(entry.isIntersecting);
      if (!entry.isIntersecting) setPanelOpen(false);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A new mast was submitted: reload from the top so it shows up.
  const currentSort = useRef(sortKey);
  const currentQuery = useRef(searchValue);
  useEffect(() => {
    currentSort.current = sortKey;
    currentQuery.current = searchValue;
  });
  useEffect(() => {
    const reload = () => void load(currentSort.current, currentQuery.current.trim(), 0);
    window.addEventListener(MASTS_CHANGED_EVENT, reload);
    return () => window.removeEventListener(MASTS_CHANGED_EVENT, reload);
  }, [load]);

  // Infinite scroll: fetch the next page when the sentinel nears the viewport.
  const towerCount = towers.length;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loading) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) void load(sortKey, searchValue.trim(), towerCount);
      },
      { rootMargin: "600px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, towerCount, sortKey, searchValue, load]);

  useEffect(() => {
    const voterId = getOrCreateVoterId();
    fetch(`/api/votes?voter_id=${voterId}`)
      .then((r) => r.json())
      .then((data: { tower_votes: { tower_id: string; direction: VoteDirection }[] }) => {
        setVoteMap(new Map(data.tower_votes.map((v) => [v.tower_id, v.direction])));
      })
      .catch(() => {});
  }, []);

  const handleVote = useCallback(async (towerId: string, direction: VoteDirection) => {
    const result = await submitVote(towerId, direction);
    if (!result) return;
    setTowers((prev) => prev.map((t) => (t.id === towerId ? { ...t, vote_count: t.vote_count + result.delta, total_votes: t.total_votes + result.totalDelta } : t)));
    setVoteMap((prev) => {
      const next = new Map(prev);
      if (result.direction === null) next.delete(towerId);
      else next.set(towerId, result.direction);
      return next;
    });
  }, []);

  // Prefer the live copy so the open modal reflects vote changes.
  const openTower = selectedTower ? (towers.find((t) => t.id === selectedTower.id) ?? selectedTower) : null;

  const query = searchValue.trim();
  // The featured mast is only left out of the default view: searching or re-sorting shows every match.
  const hideFeatured = sortKey === "rating" && !query;

  const controls = (
      <div ref={controlsRef} className="grid-controls" data-visible={gridInView} data-open={panelOpen}>
        <button type="button" className="grid-fab" aria-label="Sort and search masts" aria-expanded={panelOpen} onClick={() => setPanelOpen((open) => !open)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="8" cy="17" r="2" />
          </svg>
        </button>

        <div className="grid-panel">
          <div className="seg" role="group" aria-label="Sort masts">
            {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
              <button key={key} type="button" aria-pressed={sortKey === key} onClick={() => changeSort(key)}>
                {SORT_LABELS[key]}
              </button>
            ))}
          </div>

          <label className="searchbox">
            <span className="sr-only">Search masts</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input type="search" placeholder="Search masts" value={searchValue} maxLength={100} onChange={(e) => changeSearch(e.target.value)} />
          </label>

          {/* A quiet way into the full-screen feed; the grid stays the main view on the website. */}
          <Link href="/masts/feed" className="grid-feed-link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
              <rect x="6" y="3" width="12" height="18" rx="2" />
            </svg>
            Feed
          </Link>
          {toolbarAction && <div className="grid-action">{toolbarAction}</div>}
        </div>
      </div>
  );

  const toolbar = (
    <div className="masts-toolbar">
      <div className="search-bar masts-toolbar__search">
        <span className="search-bar__icon" aria-hidden>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </span>
        <label className="sr-only" htmlFor="masts-q">Search masts</label>
        <input id="masts-q" type="search" enterKeyHint="search" className="search-bar__input" placeholder="Search masts" value={searchValue} maxLength={100} onChange={(e) => changeSearch(e.target.value)} />
      </div>
      <div className="masts-toolbar__row">
        <div className="chips" role="group" aria-label="Sort masts">
          {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
            <button key={key} type="button" className="chip" aria-pressed={sortKey === key} onClick={() => changeSort(key)}>
              {SORT_LABELS[key]}
            </button>
          ))}
        </div>
        <div className="masts-toolbar__actions">
          {/* The masts one at a time, full screen. In the app the Masts tab opens it; this is the way back from the grid. */}
          <Link href="/masts/feed" className="chip masts-feed-link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
              <rect x="6" y="3" width="12" height="18" rx="2" />
            </svg>
            Feed
          </Link>
          {toolbarAction}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {variant === "page" && toolbar}
      {/* On phones the controls float over the page; rendering them in <body> keeps position: fixed true to the screen. */}
      {variant === "home" && (floatTarget ? createPortal(controls, floatTarget) : controls)}

      <div ref={gridRef} className={`content-masonry${loading ? " is-loading" : ""}`}>
        {children}
        {towers.filter((tower) => !hideFeatured || tower.id !== excludeId).map((tower) => (
          <TowerCard
            key={tower.id}
            tower={tower}
            voteDirection={voteMap.get(tower.id) ?? null}
            onSelect={setSelectedTower}
            onVote={(direction) => handleVote(tower.id, direction)}
          />
        ))}
        {loading && towers.length > 0 && hasMore && (
          <>
            <div className="skeleton" aria-hidden />
            <div className="skeleton" aria-hidden />
          </>
        )}
      </div>

      {towers.length === 0 && !loading && query && (
        <p className={variant === "page" ? "masts-empty" : "grid-empty"}>No masts found for &ldquo;{query}&rdquo;.</p>
      )}

      <p className="sr-only" role="status">
        {loading ? "Loading masts" : ""}
      </p>

      {hasMore && <div ref={sentinel} aria-hidden style={{ height: 1 }} />}

      {openTower && (
        <TowerDetailModal
          tower={openTower}
          voteDirection={voteMap.get(openTower.id) ?? null}
          onClose={() => setSelectedTower(null)}
          onVote={(direction) => handleVote(openTower.id, direction)}
        />
      )}
    </>
  );
}
