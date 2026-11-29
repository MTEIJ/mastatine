import { ENTRY_KINDS } from "@/lib/finance";
import { Hint, Input, Label, Select } from "@/components/ui/Field";

interface EntryDefaults {
  amount_cents: number;
  occurred_on: string;
  category: string;
  description: string;
  counterparty: string;
  activity_id: string | null;
}

interface EntryFieldsProps {
  /** Keeps element ids unique when several forms are on the page (one per ledger row). */
  idPrefix: string;
  activities: { id: string; name: string }[];
  /** An existing entry when editing; empty when adding. */
  entry?: EntryDefaults;
  /** Shows a receipt field, so a new entry and its receipt are booked in one go. */
  withReceipt?: boolean;
}

const today = () => new Date().toISOString().slice(0, 10);
const euros = (cents: number) => (Math.abs(cents) / 100).toFixed(2).replace(".", ",");
const kindOf = (entry: EntryDefaults) => `${entry.amount_cents < 0 ? "out" : "in"}:${entry.category}`;

const GROUPS = [
  { direction: "out", label: "Money out" },
  { direction: "in", label: "Money in" },
] as const;

/** The fields of an entry, shared by "New entry" and "Edit entry" so both validate the same way. */
export default function EntryFields({ idPrefix, activities, entry, withReceipt = false }: EntryFieldsProps) {
  const field = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="col-span-2 sm:col-span-1">
        <Label htmlFor={field("kind")}>Type</Label>
        <Select id={field("kind")} name="kind" required defaultValue={entry ? kindOf(entry) : ""}>
          <option value="" disabled>Choose…</option>
          {GROUPS.map((g) => (
            <optgroup key={g.direction} label={g.label}>
              {ENTRY_KINDS.filter((k) => k.direction === g.direction).map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </optgroup>
          ))}
        </Select>
      </div>
      <div className="col-span-2 sm:col-span-1">
        <Label htmlFor={field("amount")}>Amount (€)</Label>
        <Input id={field("amount")} name="amount" inputMode="decimal" required placeholder="12,50" defaultValue={entry ? euros(entry.amount_cents) : undefined} />
      </div>
      <div className="col-span-2">
        <Label htmlFor={field("description")}>What for</Label>
        <Input id={field("description")} name="description" required maxLength={300} placeholder="Snacks for the pub quiz" defaultValue={entry?.description} />
      </div>
      <div className="col-span-2 sm:col-span-1">
        <Label htmlFor={field("date")}>Date</Label>
        <Input id={field("date")} name="occurred_on" type="date" required defaultValue={entry?.occurred_on ?? today()} max={today()} />
      </div>
      <div className="col-span-2 sm:col-span-1">
        <Label htmlFor={field("activity")}>Activity (optional)</Label>
        <Select id={field("activity")} name="activity_id" defaultValue={entry?.activity_id ?? ""}>
          <option value="">None</option>
          {activities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
      </div>
      <div className="col-span-2">
        <Label htmlFor={field("counterparty")}>From / to (optional)</Label>
        <Input id={field("counterparty")} name="counterparty" maxLength={120} placeholder="Donor or supplier" defaultValue={entry?.counterparty} />
      </div>
      {withReceipt && (
        <div className="col-span-2">
          <Label htmlFor={field("receipt")}>Receipt (optional)</Label>
          <input id={field("receipt")} name="receipt" type="file" accept="image/*,application/pdf" className="w-full text-sm" />
          <Hint>A photo or PDF, up to 10 MB. You can also add it later.</Hint>
        </div>
      )}
    </div>
  );
}
