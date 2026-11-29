"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { REASON_MAX, type Verdict } from "@/lib/quest-rules";
import { reviewSubmission, type QuestFormState } from "./actions";

interface ReviewFormProps {
  submissionId: string;
  myVerdict: Verdict | null;
}

/** "Legit" or "Not convinced" on someone else's proof. A flag asks for a short reason, which the board reads. */
export default function ReviewForm({ submissionId, myVerdict }: ReviewFormProps) {
  const [state, action, pending] = useActionState<QuestFormState, FormData>(reviewSubmission, {});
  const [flagging, setFlagging] = useState(false);

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="submission_id" value={submissionId} />
      {flagging ? (
        <div className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="verdict" value="not_convinced" />
          <Input name="reason" required maxLength={REASON_MAX} placeholder="Why not? e.g. that is a lamppost" aria-label="Why you're not convinced" className="!w-auto flex-1 !min-h-0 !py-1 !text-sm" />
          <Button type="submit" size="sm" variant="danger" disabled={pending}>Send flag</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setFlagging(false)}>Cancel</Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" name="verdict" value="legit" size="sm" variant={myVerdict === "legit" ? "primary" : "secondary"} disabled={pending} aria-pressed={myVerdict === "legit"}>
            Legit
          </Button>
          <Button type="button" size="sm" variant={myVerdict === "not_convinced" ? "danger" : "ghost"} onClick={() => setFlagging(true)} aria-pressed={myVerdict === "not_convinced"}>
            Not convinced
          </Button>
          {myVerdict && <span className="text-sm text-muted">You can change your review while it waits.</span>}
        </div>
      )}
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}
