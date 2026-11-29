"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Hint, Input, Label, Select, Textarea } from "@/components/ui/Field";
import { cardClass } from "@/components/ui/classes";
import { TIERS, TIER_LABELS, TIER_POINTS } from "@/lib/quest-rules";
import type { Quest } from "@/lib/quests";
import { saveQuest, type QuestFormState } from "../actions";

/** Create a quest, or edit one when `quest` is given. New quests start as drafts. */
export default function QuestForm({ quest }: { quest?: Quest }) {
  const [state, action, pending] = useActionState<QuestFormState, FormData>(saveQuest, {});
  const [repeatable, setRepeatable] = useState(quest?.repeatable ?? false);

  return (
    <form action={action} className={cardClass("max-w-2xl space-y-5 p-6")}>
      {quest && <input type="hidden" name="id" value={quest.id} />}
      <div>
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" required minLength={3} maxLength={80} defaultValue={quest?.title} placeholder="Mast on a mast" />
      </div>
      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" maxLength={1000} className="min-h-24" defaultValue={quest?.description} />
        <Hint>Never ask for anything dangerous, illegal or about how much someone drinks.</Hint>
      </div>
      <div>
        <Label htmlFor="proof_hint">What counts as proof</Label>
        <Input id="proof_hint" name="proof_hint" maxLength={200} defaultValue={quest?.proof_hint} placeholder="Photo taken from the ground" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="tier">Tier</Label>
          <Select id="tier" name="tier" defaultValue={quest?.tier ?? "common"}>
            {TIERS.map((t) => <option key={t} value={t}>{TIER_LABELS[t]} ({TIER_POINTS[t]} pts)</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="points">Points</Label>
          <Input id="points" name="points" type="number" min={1} max={1000} defaultValue={quest?.points} placeholder="Tier default" />
          <Hint>Leave empty to use the tier&apos;s points.</Hint>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm font-bold">
        <input type="checkbox" name="repeatable" checked={repeatable} onChange={(e) => setRepeatable(e.target.checked)} />
        Members can do this quest more than once
      </label>
      {repeatable && (
        <div className="max-w-xs">
          <Label htmlFor="cooldown_days">Days between attempts</Label>
          <Input id="cooldown_days" name="cooldown_days" type="number" min={0} max={365} defaultValue={quest?.cooldown_days ?? 0} />
        </div>
      )}
      {state.error && <p role="alert" className="rounded-md bg-danger/10 px-4 py-3 text-sm text-danger">{state.error}</p>}
      <Button type="submit" variant="primary" disabled={pending}>{pending ? "Saving…" : quest ? "Save quest" : "Add as draft"}</Button>
    </form>
  );
}
