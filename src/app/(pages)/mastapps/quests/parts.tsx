import { Badge } from "@/components/ui/Card";
import { cx } from "@/components/ui/classes";
import { TIER_LABELS, type SubmissionStatus, type Tier } from "@/lib/quest-rules";

/** Small shared pieces of the Side Quests pages. */

const TIER_TONE: Record<Tier, string> = {
  common: "!bg-surface-container-high !text-on-surface",
  rare: "!bg-secondary-container !text-on-secondary-container",
  epic: "!bg-tertiary-container !text-on-tertiary-container",
  legendary: "!bg-accent !text-accent-fg",
};

export function TierBadge({ tier, points }: { tier: Tier; points: number }) {
  return (
    <Badge className={TIER_TONE[tier]}>
      {TIER_LABELS[tier]} · {points} pts
    </Badge>
  );
}

const STATUS: Record<SubmissionStatus, { label: string; tone: string }> = {
  pending: { label: "Waiting for review", tone: "" },
  confirmed: { label: "Confirmed", tone: "!bg-success/15 !text-success" },
  disputed: { label: "With the board", tone: "!bg-danger/10 !text-danger" },
  rejected: { label: "Rejected", tone: "!bg-danger/10 !text-danger" },
};

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  return <Badge className={STATUS[status].tone}>{STATUS[status].label}</Badge>;
}

/** Proof photos. Plain <img>: they are members-only and must not pass through the shared, cached image optimiser. */
export function PhotoGrid({ photos, alt }: { photos: string[]; alt: string }) {
  if (photos.length === 0) return null;
  return (
    <div className={cx("grid gap-2", photos.length > 1 && "grid-cols-2")}>
      {photos.map((url, i) => (
        <a key={url} href={url} target="_blank" rel="noreferrer" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- members-only /uploads image, already re-encoded */}
          <img src={url} alt={photos.length > 1 ? `${alt} (photo ${i + 1})` : alt} loading="lazy" className="max-h-96 w-full rounded-md border border-line object-cover" />
        </a>
      ))}
    </div>
  );
}

export const nameOf = (name: string | null): string => name?.trim() || "Unnamed member";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Amsterdam" });
export const formatShortDate = (date: Date): string => dateFormat.format(date);
