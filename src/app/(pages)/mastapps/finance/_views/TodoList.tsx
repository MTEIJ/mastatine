import Link from "next/link";
import { countMissingReceipts, getActivityLines, listBookYears } from "@/lib/finance";
import { cardClass } from "@/components/ui/classes";

interface Todo {
  key: string;
  text: string;
  href: string;
  action: string;
}

/** Kept out of the component body: reading the clock during render is impure. */
const isUpcoming = (date: Date) => new Date(date).getTime() > Date.now();

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What still needs the treasurer's attention, so nobody has to go looking for it. Hidden when there is nothing to do. */
export default async function TodoList({ year }: { year: number }) {
  const [missing, years, lines] = await Promise.all([countMissingReceipts(year), listBookYears(), getActivityLines()]);
  const thisYear = new Date().getFullYear();
  // Years close in order, so only the oldest ended year that is still open is actionable.
  const toClose = [...years].reverse().find((y) => !y.closed && y.year < thisYear);
  const noBudget = lines.filter((l) => l.uses_budget && l.planned_expense_cents === 0 && isUpcoming(l.starts_at));

  const todos: Todo[] = [
    ...(missing > 0
      ? [{ key: "receipts", text: `${plural(missing, "expense", "expenses")} in ${year} without a receipt`, href: `/mastapps/finance?view=transactions&year=${year}&receipt=missing`, action: "Add receipts" }]
      : []),
    ...(toClose ? [{ key: "close", text: `Book year ${toClose.year} has ended and can be closed`, href: "/mastapps/finance?view=years", action: "Review and close" }] : []),
    ...(noBudget.length > 0
      ? [{ key: "budgets", text: `${plural(noBudget.length, "upcoming activity needs", "upcoming activities need")} a budget`, href: "/mastapps/finance?view=budgets", action: "Set budgets" }]
      : []),
  ];

  if (todos.length === 0) return null;
  return (
    <section aria-labelledby="todo-title" className={cardClass("!p-0 text-sm")}>
      <h2 id="todo-title" className="border-b border-line px-4 py-2.5 !text-sm">To do</h2>
      <ul className="divide-y divide-line">
        {todos.map((t) => (
          <li key={t.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
            <span className="flex items-center gap-2">
              <span aria-hidden className="inline-block size-2 shrink-0 rounded-full bg-warning" />
              {t.text}
            </span>
            <Link href={t.href} className="font-medium text-accent-text hover:underline">{t.action}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
