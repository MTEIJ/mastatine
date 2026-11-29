"use client";

import { useActionState } from "react";
import { saveDisplayName, type DisplayNameState } from "../actions";
import { NAME_MAX } from "@/lib/profile";
import { Button } from "@/components/ui/Button";
import { Hint, Input, Label } from "@/components/ui/Field";

interface DisplayNameFormProps {
  initialName: string;
  next: string;
  /** New accounts answer the newsletter question here too, so they do not get a separate page for it. */
  askNewsletter: boolean;
  submitLabel: string;
}

export default function DisplayNameForm({ initialName, next, askNewsletter, submitLabel }: DisplayNameFormProps) {
  const [state, action, pending] = useActionState<DisplayNameState, FormData>(saveDisplayName, {});

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <div>
        <Label htmlFor="display-name">Display name</Label>
        <Input
          id="display-name"
          name="name"
          defaultValue={initialName}
          maxLength={NAME_MAX}
          autoComplete="name"
          autoCapitalize="words"
          autoFocus
          required
          aria-describedby="display-name-hint"
          aria-invalid={state.error ? true : undefined}
          className="py-3 text-base"
        />
        <Hint id="display-name-hint">Your first name or a nickname is fine.</Hint>
      </div>

      {askNewsletter && (
        <>
          <input type="hidden" name="newsletter_asked" value="1" />
          <label className="focus-check">
            <input type="checkbox" name="newsletter" value="yes" />
            <span>
              <strong>Send me the newsletter</strong>
              <span className="focus-check__hint">The best masts and what is coming up. About four a year, one-click unsubscribe.</span>
            </span>
          </label>
        </>
      )}

      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" variant="primary" className="w-full py-3 text-base" disabled={pending}>{pending ? "Saving…" : submitLabel}</Button>
    </form>
  );
}
