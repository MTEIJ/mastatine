/** Display names are what other people see instead of an email address, so everyone needs a proper one. */
export const NAME_MIN = 2;
export const NAME_MAX = 60;

/** A usable display name: long enough, and not an email address (which would defeat the point). */
export function hasDisplayName(name: string | null | undefined): boolean {
  const trimmed = (name ?? "").trim();
  return trimmed.length >= NAME_MIN && !trimmed.includes("@");
}

/** Control characters, zero-width spaces and text-direction overrides: invisible, or able to disguise a name. */
const INVISIBLE = /[\p{Cc}\u200B\u2060\uFEFF\u202A-\u202E\u2066-\u2069]/gu;

export function validateDisplayName(input: string): { name: string } | { error: string } {
  const name = input.replace(/\s+/g, " ").replace(INVISIBLE, "").trim();
  if (name.length < NAME_MIN) return { error: `Use at least ${NAME_MIN} characters.` };
  if (name.length > NAME_MAX) return { error: `Use at most ${NAME_MAX} characters.` };
  if (!/[\p{L}\p{N}]/u.test(name)) return { error: "Use at least one letter or number." };
  if (name.includes("@")) return { error: "Please do not use an email address. Other members will see this name." };
  return { name };
}
