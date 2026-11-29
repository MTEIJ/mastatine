import Link from "next/link";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { cardClass } from "@/components/ui/classes";
import { CONFIRMATIONS_NEEDED } from "@/lib/quest-rules";
import type { Submission } from "@/lib/quests";
import { deleteSubmission } from "./actions";
import { PhotoGrid, StatusBadge, formatShortDate, nameOf } from "./parts";
import ReviewForm from "./ReviewForm";

interface SubmissionCardProps {
  submission: Submission;
  viewerId: string;
  /** Moderators may remove any proof. */
  canModerate?: boolean;
  /** Hide the quest title when the page is already about that quest. */
  showQuest?: boolean;
}

export default function SubmissionCard({ submission: s, viewerId, canModerate = false, showQuest = true }: SubmissionCardProps) {
  const own = s.user_id === viewerId;
  // Members withdraw proof only while it waits for reviews; once it is with the board, the board decides.
  const canDelete = canModerate || (own && s.status === "pending");

  return (
    <article className={cardClass("space-y-3 p-4")}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-sm text-muted">
          <strong className="font-extrabold text-accent-text">{nameOf(s.user_name)}</strong>
          {showQuest && (
            <>
              {" "}did{" "}
              <Link href={`/mastapps/quests/${s.quest_id}`} className="font-bold text-ink underline">{s.quest_title}</Link>
            </>
          )}
          {" "}· {formatShortDate(s.created_at)}
        </p>
        <StatusBadge status={s.status} />
      </header>

      <PhotoGrid photos={s.photos} alt={`Proof by ${nameOf(s.user_name)} for ${s.quest_title}`} />
      {s.caption && <p className="whitespace-pre-line">{s.caption}</p>}
      {s.status === "rejected" && s.reject_reason && <p className="text-sm text-danger">Rejected: {s.reject_reason}</p>}

      <footer className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {s.status === "confirmed" ? `+${s.points} points` : `${s.legit} of ${CONFIRMATIONS_NEEDED} thumbs-up`}
          {s.not_convinced > 0 && ` · ${s.not_convinced} not convinced`}
        </p>
        {canDelete && (
          <form action={deleteSubmission}>
            <input type="hidden" name="id" value={s.id} />
            <ConfirmButton message={own ? "Withdraw this proof?" : "Remove this proof for everyone?"} className="cursor-pointer text-sm font-bold text-muted underline hover:text-danger">
              {own ? "Withdraw" : "Remove"}
            </ConfirmButton>
          </form>
        )}
      </footer>

      {s.status === "pending" && !own && <ReviewForm submissionId={s.id} myVerdict={s.my_verdict} />}
    </article>
  );
}
