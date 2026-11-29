import Image from "next/image";
import Link from "next/link";
import sql from "@/lib/db";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { SortLink, parseSort } from "@/components/admin/SortHeader";
import { deleteMast } from "../actions";
import { requireAdmin } from "@/lib/session";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/classes";

const PAGE_SIZE = 25;

interface Row {
  id: string;
  title: string;
  submitter_name: string;
  image_url: string;
  vote_count: number;
  total_votes: number;
  height: number | null;
  created_at: Date;
}

const SORT_COLUMNS = ["added", "title", "submitter", "votes"] as const;

export const instant = false;

export default async function AdminMasts(props: { searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string }> }) {
  // Layouts do not re-run on client navigation, so each admin page checks the role itself.
  await requireAdmin();
  const { q = "", page = "1", ...sortParams } = await props.searchParams;
  const sort = parseSort(sortParams, SORT_COLUMNS, { column: "added", dir: "desc" });
  const direction = sort.dir === "asc" ? sql`ASC` : sql`DESC`;
  const sortExpression = {
    added: sql`created_at`,
    title: sql`LOWER(title)`,
    submitter: sql`LOWER(submitter_name)`,
    votes: sql`vote_count`,
  }[sort.column];
  const pageNumber = Math.max(1, Math.min(Number(page) || 1, 10_000));
  const query = q.trim().slice(0, 100);
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const where = query ? sql`WHERE title ILIKE ${pattern} OR submitter_name ILIKE ${pattern}` : sql``;

  const rows = await sql<Row[]>`
    SELECT id, title, submitter_name, image_url, vote_count, height, created_at,
      (SELECT COUNT(*)::int FROM votes WHERE votes.tower_id = towers.id) AS total_votes
    FROM towers ${where} ORDER BY ${sortExpression} ${direction}, created_at DESC LIMIT ${PAGE_SIZE + 1} OFFSET ${(pageNumber - 1) * PAGE_SIZE}
  `;
  const hasMore = rows.length > PAGE_SIZE;
  const masts = rows.slice(0, PAGE_SIZE);
  const link = (p: number) => `/admin/masts?${new URLSearchParams({ ...(query && { q: query }), sort: sort.column, dir: sort.dir, page: String(p) })}`;
  const sortProps = { active: sort, basePath: "/admin/masts", keep: query ? { q: query } : ({} as Record<string, string>) };

  return (
    <>
      <form className="mb-3 flex gap-2" role="search">
        <input type="hidden" name="sort" value={sort.column} />
        <input type="hidden" name="dir" value={sort.dir} />
        <label className="sr-only" htmlFor="admin-mast-search">Search masts</label>
        <Input id="admin-mast-search" name="q" defaultValue={query} placeholder="Search title or submitter" className="min-w-0 flex-1 sm:max-w-sm" />
        <Button variant="secondary" type="submit">Search</Button>
      </form>

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <span>Sort</span>
        <SortLink label="Mast" column="title" {...sortProps} />
        <SortLink label="Submitted by" column="submitter" {...sortProps} />
        <SortLink label="Score" column="votes" defaultDir="desc" {...sortProps} />
        <SortLink label="Added" column="added" defaultDir="desc" {...sortProps} />
      </div>

      <div className="table-wrap">
        <table className="table table-stack">
          <thead>
            <tr>
              <th>Mast</th>
              <th>Submitted by</th>
              <th className="text-right">Score</th>
              <th className="text-right">Total votes</th>
              <th>Added</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {masts.map((mast) => (
              <tr key={mast.id}>
                <td data-primary>
                  <div className="flex items-center gap-3">
                    <Image src={mast.image_url} alt="" width={96} height={72} quality={60} className="h-10 w-14 rounded-sm object-cover" />
                    <span className="min-w-0 font-medium wrap-anywhere">{mast.title}</span>
                  </div>
                </td>
                <td data-label="Submitted by">{mast.submitter_name}</td>
                <td data-label="Score" className="text-right tabular-nums">{mast.vote_count}</td>
                <td data-label="Total votes" className="text-right tabular-nums">{mast.total_votes}</td>
                <td data-label="Added" className="whitespace-nowrap text-muted">{new Date(mast.created_at).toLocaleDateString("en-GB")}</td>
                <td>
                  <div className="flex w-full justify-end gap-2">
                    <Link href={`/admin/masts/${mast.id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>Edit</Link>
                    <form action={deleteMast}>
                      <input type="hidden" name="id" value={mast.id} />
                      <ConfirmButton message={`Delete “${mast.title}” and its photo? This cannot be undone.`} className={buttonClass({ variant: "danger", size: "sm" })}>Delete</ConfirmButton>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {masts.length === 0 && (
              <tr><td colSpan={6} className="py-6 text-center text-muted">No masts found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-6 flex justify-between text-sm">
        {pageNumber > 1 ? <Link href={link(pageNumber - 1)} className={buttonClass({ variant: "secondary", size: "sm" })}>&larr; Newer</Link> : <span />}
        {hasMore && <Link href={link(pageNumber + 1)} className={buttonClass({ variant: "secondary", size: "sm" })}>Older &rarr;</Link>}
      </div>
    </>
  );
}
