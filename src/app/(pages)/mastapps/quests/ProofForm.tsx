"use client";

import { useActionState, useEffect, useRef, useState, startTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Hint, Label, Textarea } from "@/components/ui/Field";
import { cardClass } from "@/components/ui/classes";
import { compressImage } from "@/lib/compress-image";
import { CAPTION_MAX, CONFIRMATIONS_NEEDED, MAX_PHOTOS } from "@/lib/quest-rules";
import { submitProof, type QuestFormState } from "./actions";

interface ProofFormProps {
  questId: string;
  proofHint: string;
}

/** Photo proof for one quest. Photos are downscaled in the browser first, so phone pictures fit in one request. */
export default function ProofForm({ questId, proofHint }: ProofFormProps) {
  const [previews, setPreviews] = useState<string[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [localError, setLocalError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  // Clears the form once the proof is in, so the same photos are not sent twice.
  const [state, action, pending] = useActionState<QuestFormState, FormData>(async (prev, form) => {
    const result = await submitProof(prev, form);
    if (result.done) {
      formRef.current?.reset();
      setPreviews([]);
    }
    return result;
  }, {});

  // Object URLs hold memory until they are revoked.
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  function onFiles(files: FileList | null) {
    const list = Array.from(files ?? []);
    setLocalError(list.length > MAX_PHOTOS ? `Pick at most ${MAX_PHOTOS} photos.` : "");
    setPreviews(list.slice(0, MAX_PHOTOS).map((f) => URL.createObjectURL(f)));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length === 0) return setLocalError("Add at least one photo as proof.");
    if (files.length > MAX_PHOTOS) return setLocalError(`Pick at most ${MAX_PHOTOS} photos.`);

    setCompressing(true);
    try {
      const compressed = await Promise.all(files.map(compressImage));
      form.delete("photos");
      compressed.forEach((blob, i) => form.append("photos", blob, `photo-${i + 1}.jpg`));
    } catch {
      setCompressing(false);
      return setLocalError("One of the photos could not be read. Try another one.");
    }
    setCompressing(false);
    setLocalError("");
    startTransition(() => action(form));
  }

  const busy = pending || compressing;
  const error = localError || state.error;

  return (
    <form ref={formRef} onSubmit={onSubmit} className={cardClass("space-y-4 p-5")}>
      <input type="hidden" name="quest_id" value={questId} />
      <div>
        <Label htmlFor="photos">Photos (up to {MAX_PHOTOS})</Label>
        <input id="photos" name="photos" type="file" accept="image/*" multiple required onChange={(e) => onFiles(e.target.files)} className="block w-full text-sm" />
        {proofHint && <Hint>What counts: {proofHint}</Hint>}
      </div>
      {previews.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {previews.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element -- local preview (blob URL)
            <img key={url} src={url} alt="" className="aspect-square w-full rounded-md border border-line object-cover" />
          ))}
        </div>
      )}
      <div>
        <Label htmlFor="caption">Caption (optional)</Label>
        <Textarea id="caption" name="caption" maxLength={CAPTION_MAX} className="min-h-20" placeholder="Tell the story" />
      </div>
      {error && <p role="alert" className="rounded-md bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
      {state.done && !error && (
        <p role="status" className="rounded-md bg-success/15 px-4 py-3 text-sm text-success">
          Sent. It counts once {CONFIRMATIONS_NEEDED} members say it&apos;s legit.
        </p>
      )}
      <p className="text-sm text-muted">Only members see your photos. Only post photos of people who are fine with it.</p>
      <Button type="submit" variant="primary" disabled={busy}>{compressing ? "Preparing photos…" : pending ? "Sending…" : "Send proof"}</Button>
    </form>
  );
}
