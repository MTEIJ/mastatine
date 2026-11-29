"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { REASON_MAX } from "@/lib/quest-rules";
import { decideSubmission, type QuestFormState } from "../actions";

/** The board's verdict on disputed or stale proof. A rejection needs a reason, which the member sees. */
export default function DecisionForm({ submissionId }: { submissionId: string }) {
  const [state, action, pending] = useActionState<QuestFormState, FormData>(decideSubmission, {});

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="submission_id" value={submissionId} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" name="decision" value="confirmed" size="sm" variant="primary" disabled={pending}>Confirm</Button>
        <Input name="reason" maxLength={REASON_MAX} placeholder="Reason, needed to reject" aria-label="Reason for rejecting" className="!w-auto flex-1 !min-h-0 !py-1 !text-sm" />
        <Button type="submit" name="decision" value="rejected" size="sm" variant="danger" disabled={pending}>Reject</Button>
      </div>
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}
