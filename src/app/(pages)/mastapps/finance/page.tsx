import Link from "next/link";
import { CATEGORY_VALUES, listBookYears, type Category } from "@/lib/finance";
import { requireFinance } from "@/lib/finance-access";
import Notice from "./notices";
import BudgetsView from "./_views/BudgetsView";
import BookYearsView from "./_views/BookYearsView";
import TransactionsView from "./_views/TransactionsView";
import NewEntryButton from "./_views/NewEntryButton";
import OverviewView from "./_views/OverviewView";

export const instant = false;

const VIEWS = [
  { id: "overview", label: "Overview" },
  { id: "transactions", label: "Transactions" },
  { id: "budgets", label: "Budgets" },
  { id: "years", label: "Book years" },
] as const;
type ViewId = (typeof VIEWS)[number]["id"];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SearchParams {
  view?: string;
  notice?: string;
  year?: string;
  page?: string;
  category?: string;
  activity?: string;
  receipt?: string;
}

/** The whole finance app on one page: the view is a search parameter, so every state has a shareable address and works without scripts. */
export default async function Finance(props: { searchParams: Promise<SearchParams> }) {
  // Layouts do not re-run on client navigation, so each page checks access itself.
  const access = await requireFinance();
  const params = await props.searchParams;
  // Old links used view=ledger, then view=mutations.
  const requested = params.view === "ledger" || params.view === "mutations" ? "transactions" : params.view;
  const view: ViewId = VIEWS.find((v) => v.id === requested)?.id ?? "overview";

  const thisYear = new Date().getFullYear();
  const years = await listBookYears();
  const allYears = params.year === "all" && view === "transactions";
  const bookYear = Math.min(thisYear + 1, Math.max(2020, Number(params.year) || thisYear));

  const yearScoped = view === "overview" || view === "transactions";
  const tabHref = (id: ViewId) => {
    const query = new URLSearchParams();
    if (id !== "overview") query.set("view", id);
    if (params.year && (id === "overview" || id === "transactions")) query.set("year", params.year === "all" && id === "overview" ? String(thisYear) : params.year);
    const text = query.toString();
    return text ? `/mastapps/finance?${text}` : "/mastapps/finance";
  };
  // Switching years keeps the view and its filters, and starts at the first page.
  const yearHref = (y: number | "all") => {
    const query = new URLSearchParams();
    if (view !== "overview") query.set("view", view);
    if (y === "all" || y !== thisYear) query.set("year", String(y));
    for (const key of ["category", "activity", "receipt"] as const) {
      const value = params[key];
      if (view === "transactions" && value) query.set(key, value);
    }
    const text = query.toString();
    return text ? `/mastapps/finance?${text}` : "/mastapps/finance";
  };
  const yearOptions = [...new Set([...years.map((y) => y.year), bookYear])].sort((x, y) => y - x);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <nav aria-label="Finance sections" className="tabs !mb-0">
          {VIEWS.map((v) => (
            <Link key={v.id} href={tabHref(v.id)} aria-current={v.id === view ? "true" : undefined} className="tab">
              {v.label}
            </Link>
          ))}
        </nav>

        {access.canWrite && <NewEntryButton />}
      </div>

      {yearScoped && (
        <nav aria-label="Book year" className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="mr-1 text-muted">Book year</span>
          {yearOptions.map((y) => {
            const closed = years.find((b) => b.year === y)?.closed;
            return (
              <Link key={y} href={yearHref(y)} aria-current={!allYears && y === bookYear ? "true" : undefined} className="year-chip">
                {y}{closed && <span className="year-chip__note"> closed</span>}
              </Link>
            );
          })}
          {view === "transactions" && <Link href={yearHref("all")} aria-current={allYears ? "true" : undefined} className="year-chip">All years</Link>}
        </nav>
      )}

      <Notice code={params.notice} />

      {view === "overview" && <OverviewView year={bookYear} />}
      {view === "transactions" && (
        <TransactionsView
          access={access}
          params={{
            page: Math.max(1, Math.min(Number(params.page) || 1, 10_000)),
            year: allYears ? undefined : bookYear,
            category: CATEGORY_VALUES.includes(params.category as Category) ? (params.category as Category) : undefined,
            activityId: params.activity && UUID_RE.test(params.activity) ? params.activity : undefined,
            missingReceipt: params.receipt === "missing",
          }}
        />
      )}
      {view === "budgets" && <BudgetsView access={access} />}
      {view === "years" && <BookYearsView access={access} />}
    </div>
  );
}
