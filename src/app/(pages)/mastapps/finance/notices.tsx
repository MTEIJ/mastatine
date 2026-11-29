const NOTICES: Record<string, { text: string; tone: "ok" | "bad" }> = {
  added: { text: "Transaction booked. Add the receipt later from Manage, or find it under Missing receipt.", tone: "ok" },
  "added-with-receipt": { text: "Transaction booked with its receipt.", tone: "ok" },
  updated: { text: "Transaction updated. The change is in the audit log.", tone: "ok" },
  deleted: { text: "Transaction deleted. The deletion is in the audit log.", tone: "ok" },
  locked: { text: "Nothing changed. That transaction is sealed, or is a reversal. Use a reversal to correct it.", tone: "bad" },
  "year-closed": { text: "Nothing changed. The book year of that date is closed. Book a reversal in the current year instead.", tone: "bad" },
  "year-closed-ok": { text: "Book year closed. Its transactions are now sealed.", tone: "ok" },
  "year-not-ended": { text: "A book year can only be closed after it has ended.", tone: "bad" },
  "year-close-failed": { text: "The year was not closed: it is already closed, or an earlier year is still open.", tone: "bad" },
  "has-receipts": { text: "Not deleted: this transaction has receipts attached. Correct it instead, or reverse it once it is sealed.", tone: "bad" },
  reversed: { text: "Transaction reversed. The original stays, cancelled by a new transaction dated today.", tone: "ok" },
  "budget-saved": { text: "Budget saved.", tone: "ok" },
  "receipt-added": { text: "Receipt attached.", tone: "ok" },
  invalid: { text: "Nothing was saved. Check the type, the amount (like 12,50), the date and the description.", tone: "bad" },
  "reason-needed": { text: "Nothing was reversed. Give a short reason.", tone: "bad" },
  "already-reversed": { text: "That entry was already reversed.", tone: "bad" },
  "receipt-invalid": { text: "The receipt was not saved. Choose an entry and a file.", tone: "bad" },
  "receipt-too-big": { text: "Nothing was saved: that file is too large (max 10 MB).", tone: "bad" },
  "receipt-type": { text: "Nothing was saved: only photos (JPG, PNG, WebP, GIF) and PDF files can be attached.", tone: "bad" },
};

/** The result of the last action, passed in the URL by the server actions. */
export default function Notice({ code }: { code?: string }) {
  const message = code ? NOTICES[code] : undefined;
  if (!message) return null;
  return (
    <p role="status" className={`mb-4 rounded-md px-4 py-3 text-sm ${message.tone === "ok" ? "bg-accent-soft text-accent-text" : "bg-danger/10 text-danger"}`}>
      {message.text}
    </p>
  );
}
