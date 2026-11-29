import Modal from "@/components/ui/Modal";
import { listActivityOptions } from "@/lib/finance";
import { addEntry } from "../actions";
import EntryFields from "./EntryFields";
import { Button } from "@/components/ui/Button";
import { buttonClass } from "@/components/ui/classes";

/** "New transaction", in reach from every tab: the entry and its receipt in one form. */
export default async function NewEntryButton() {
  const activities = await listActivityOptions();
  return (
    <Modal
      label="New transaction"
      title="New transaction"
      description="You can correct or delete it until its book year is closed. Donor names are personal data: only note what you need."
      triggerClassName={buttonClass({ variant: "primary", size: "sm" })}
    >
      <form action={addEntry} className="space-y-4">
        <EntryFields idPrefix="add" activities={activities} withReceipt />
        <Button type="submit" variant="primary" className="w-full sm:w-auto">Book transaction</Button>
      </form>
    </Modal>
  );
}
