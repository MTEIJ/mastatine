import Link from "next/link";
import ConfirmButton from "@/components/admin/ConfirmButton";
import Modal from "@/components/ui/Modal";
import { CATEGORIES, categoryLabel, listActivityOptions, listEntries, type Category } from "@/lib/finance";
import type { FinanceAccess } from "@/lib/finance-access";
import { formatCents } from "@/lib/finance-money";
import { formatDate } from "@/lib/news";
import { deleteEntry, reverseEntry, updateEntry } from "../actions";
import EntryFields from "./EntryFields";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Card";
import { Input, Label, Select } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/classes";

export interface TransactionParams {
  page: number;
  /** The book year shown; undefined means all years. */
  year?: number;
  category?: Category;
  activityId?: string;
  /** Only spending that still has no receipt. */
  missingReceipt?: boolean;
}

export default async function TransactionsView({ access, params }: { access: FinanceAccess; params: TransactionParams }) {
  const { page, year, category, activityId, missingReceipt } = params;
  const [{ entries, hasMore }, activities] = await Promise.all([listEntries({ year, category, activityId, missingReceipt }, page), listActivityOptions()]);
  const filtering = Boolean(category || activityId || missingReceipt);
  const link = (p: number) =>
    `/mastapps/finance?${new URLSearchParams({ view: "transactions", year: year ? String(year) : "all", ...(category && { category }), ...(activityId && { activity: activityId }), ...(missingReceipt && { receipt: "missing" }), page: String(p) })}`;

  // Reversed transactions and their reversals cancel out, so the page totals count only what still stands.
  const counted = entries.filter((e) => e.reversed_by_id == null);
  const income = counted.filter((e) => e.amount_cents > 0).reduce((sum, e) => sum + e.amount_cents, 0);
  const expense = counted.filter((e) => e.amount_cents < 0).reduce((sum, e) => sum - e.amount_cents, 0);
  const columns = access.canWrite ? 8 : 7;

  return (
    <section aria-labelledby="transactions-title" className="space-y-4">
      <div className="section-head !mb-0">
        <div>
          <h2 id="transactions-title">{missingReceipt ? "Missing a receipt" : "Transactions"} {year ? year : "· all years"}</h2>
          <p>Every transaction can be corrected or deleted until its book year is closed. After that only a reversal can fix it.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href="/mastapps/finance/export" className={buttonClass({ variant: "secondary", size: "sm" })} download>Download CSV</a>
        </div>
      </div>

      <form className="grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap" role="search">
        <input type="hidden" name="view" value="transactions" />
        <input type="hidden" name="year" value={year ?? "all"} />
        <div>
          <Label htmlFor="f-category">Category</Label>
          <Select id="f-category" name="category" defaultValue={category ?? ""}>
            <option value="">All</option>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="f-activity">Activity</Label>
          <Select id="f-activity" name="activity" defaultValue={activityId ?? ""}>
            <option value="">All</option>
            {activities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </div>
        <label className="col-span-2 flex min-h-10 items-center gap-2 text-sm sm:col-span-1">
          <input type="checkbox" name="receipt" value="missing" defaultChecked={missingReceipt} className="size-4 accent-[var(--accent)]" />
          Missing receipt
        </label>
        <Button variant="secondary" size="sm" className="col-span-2 sm:col-span-1" type="submit">Filter</Button>
        {filtering && <Link href={`/mastapps/finance?view=transactions&year=${year ?? "all"}`} className="col-span-2 self-center text-sm text-muted hover:text-accent-text sm:col-span-1">Clear filters</Link>}
      </form>

      <div className="table-wrap">
        <table className="table table-stack ledger-book">
          <thead>
            <tr>
              <th>No.</th><th>Date</th><th>Description</th><th>Category</th>
              <th className="text-right">Income</th><th className="text-right">Expense</th>
              <th>Receipts</th>
              {access.canWrite && <th><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => {
              const cancelled = e.reversed_by_id != null;
              return (
                <tr key={e.id} className={cancelled ? "text-muted line-through decoration-1" : undefined}>
                  <td data-label="No." className="tabular-nums text-muted">
                    {e.seq ?? <Badge className="!bg-soft !font-medium !text-muted no-underline" title={`Open: can still be changed until ${e.book_year} is closed`}>open</Badge>}
                  </td>
                  <td data-label="Date" className="whitespace-nowrap">{formatDate(e.occurred_on)}</td>
                  <td data-primary className="wrap-anywhere">
                    <span className="font-medium">{e.description}</span>
                    <span className="block text-xs text-muted">
                      {e.counterparty}
                      {e.activity_label && <>{e.counterparty && " · "}<Link href={`/mastapps/finance?view=transactions&year=all&activity=${e.activity_id}`} className="hover:text-accent-text">{e.activity_label}</Link></>}
                      {(e.counterparty || e.activity_label) && " · "}by {e.created_by_name}
                    </span>
                  </td>
                  <td data-label="Category" className="text-sm">{categoryLabel(e.category)}</td>
                  <td data-label="Income" className="whitespace-nowrap text-right font-medium tabular-nums text-accent-text">{e.amount_cents > 0 ? formatCents(e.amount_cents) : ""}</td>
                  <td data-label="Expense" className="whitespace-nowrap text-right font-medium tabular-nums">{e.amount_cents < 0 ? formatCents(-e.amount_cents) : ""}</td>
                  <td data-label="Receipts" className="no-underline">
                    {e.receipts.length > 0 ? (
                      <ul className="flex flex-wrap justify-end gap-x-3 gap-y-1 sm:justify-start">
                        {e.receipts.map((r, i) => (
                          <li key={r.id}><a href={`/mastapps/finance/receipts/${r.id}`} target="_blank" rel="noopener" className="text-sm underline" title={r.original_name}>Receipt {i + 1}</a></li>
                        ))}
                      </ul>
                    ) : e.amount_cents < 0 && !cancelled && e.reverses_id == null ? (
                      <span className="text-sm font-medium text-warning">Missing</span>
                    ) : <span className="text-muted">–</span>}
                  </td>
                  {access.canWrite && (
                    <td>
                      {cancelled && <span className="text-xs">reversed</span>}
                      {e.reverses_id != null && <span className="text-xs">reversal</span>}
                      {!cancelled && e.reverses_id == null && (
                        <Modal label="Manage" triggerLabel={`Manage transaction ${e.seq ?? "(open)"}`} title={e.seq ? `Transaction ${e.seq}` : "Open transaction"} description={e.open ? `You can still change this until book year ${e.book_year} is closed.` : e.description} triggerClassName={buttonClass({ variant: "secondary", size: "sm" }, "max-sm:w-full")}>
                          <div className="space-y-5 text-sm">
                            {e.open && (
                              <form action={updateEntry} className="space-y-4">
                                <input type="hidden" name="id" value={e.id} />
                                <EntryFields idPrefix={`edit-${e.id}`} activities={activities} entry={e} />
                                <Button variant="primary" size="sm" type="submit">Save changes</Button>
                              </form>
                            )}
                            <form action="/mastapps/finance/receipts" method="post" encType="multipart/form-data" className={`space-y-2 ${e.open ? "border-t border-line pt-5" : ""}`}>
                              <input type="hidden" name="entry_id" value={e.id} />
                              <Label htmlFor={`file-${e.id}`}>Attach a receipt</Label>
                              <input id={`file-${e.id}`} name="file" type="file" required accept="image/*,application/pdf" className="w-full text-sm" />
                              <Button variant="secondary" size="sm" type="submit">Attach</Button>
                            </form>
                            {e.open ? (
                              <form action={deleteEntry} className="space-y-2 border-t border-line pt-5">
                                <input type="hidden" name="id" value={e.id} />
                                <p className="text-muted">Deleting removes the transaction completely (it stays in the audit log). Transactions with receipts cannot be deleted.</p>
                                <ConfirmButton className={buttonClass({ variant: "danger", size: "sm" })} message="Delete this transaction? This cannot be undone.">Delete transaction</ConfirmButton>
                              </form>
                            ) : (
                              <form action={reverseEntry} className="space-y-2 border-t border-line pt-5">
                                <input type="hidden" name="id" value={e.id} />
                                <Label htmlFor={`why-${e.id}`}>Reverse this transaction</Label>
                                <Input id={`why-${e.id}`} name="reason" required maxLength={200} placeholder="Reason" />
                                <p className="text-muted">The original stays. A cancelling transaction dated today is booked.</p>
                                <ConfirmButton className={buttonClass({ variant: "danger", size: "sm" })} message="Reverse this transaction? The original stays and a cancelling transaction is booked today.">Reverse</ConfirmButton>
                              </form>
                            )}
                          </div>
                        </Modal>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
            {entries.length === 0 && <tr><td colSpan={columns} className="py-6 text-center text-muted">No transactions match.</td></tr>}
          </tbody>
          {entries.length > 0 && (
            <tfoot>
              <tr className="font-semibold">
                <td colSpan={4} className="max-sm:hidden text-right text-sm text-muted">Total of this page</td>
                <td data-label="Income" className="whitespace-nowrap text-right tabular-nums">{formatCents(income)}</td>
                <td data-label="Expense" className="whitespace-nowrap text-right tabular-nums">{formatCents(expense)}</td>
                <td className="max-sm:hidden" colSpan={access.canWrite ? 2 : 1} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {(page > 1 || hasMore) && (
        <nav className="flex items-center justify-between text-sm" aria-label="Pages">
          {page > 1 ? <Link href={link(page - 1)} className={buttonClass({ variant: "secondary", size: "sm" })}>Newer</Link> : <span />}
          {hasMore && <Link href={link(page + 1)} className={buttonClass({ variant: "secondary", size: "sm" })}>Older</Link>}
        </nav>
      )}
    </section>
  );
}
