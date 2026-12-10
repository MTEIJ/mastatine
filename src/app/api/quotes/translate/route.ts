import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMembership } from "@/lib/membership";
import { getQuoteBody } from "@/lib/quotes";
import { createRateLimiter } from "@/lib/rate-limit";
import { clientIp, isSameOrigin } from "@/lib/request";
import { chunkText, guessLanguage, isSupportedLanguage, parseMyMemory, translationPair } from "@/lib/translate";

const limiter = createRateLimiter(30, 60 * 1000);

// Translations of the same quote are asked for again and again; keep them so MyMemory's daily quota lasts.
const cache = new Map<string, { text: string; from: string; to: string }>();
const CACHE_MAX = 2000;

const language = z.string().refine(isSupportedLanguage);
const Body = z.object({ id: z.string().uuid(), to: language, from: language.optional() });

async function myMemory(text: string, from: string, to: string): Promise<string | null> {
  const url = new URL("https://api.mymemory.translated.net/get");
  url.searchParams.set("q", text);
  url.searchParams.set("langpair", `${from}|${to}`);
  // With a contact address MyMemory allows 50,000 characters a day instead of 5,000.
  if (process.env.CONTACT_EMAIL) url.searchParams.set("de", process.env.CONTACT_EMAIL);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    return res.ok ? parseMyMemory(await res.json()) : null;
  } catch {
    return null;
  }
}

/** Translates one quote by id, so this cannot be used to translate arbitrary text. Members only, like the quotes. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  if (!limiter.allow(clientIp(req))) return NextResponse.json({ error: "Slow down a little." }, { status: 429 });
  if (!(await getMembership()).isMember) return NextResponse.json({ error: "Members only." }, { status: 403 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request." }, { status: 400 });

  const body = await getQuoteBody(parsed.data.id);
  if (body === null) return NextResponse.json({ error: "Quote not found." }, { status: 404 });

  const { from, to } = translationPair(parsed.data.from ?? guessLanguage(body), parsed.data.to);
  const key = `${parsed.data.id}:${from}:${to}`;
  const cached = cache.get(key);
  if (cached) return NextResponse.json(cached);

  const parts: string[] = [];
  for (const chunk of chunkText(body)) {
    const translated = await myMemory(chunk, from, to);
    if (translated === null) return NextResponse.json({ error: "Translation is not available right now." }, { status: 502 });
    parts.push(chunk.match(/^\s*/)![0] + translated.trim() + chunk.match(/\s*$/)![0]);
  }

  const result = { text: parts.join(""), from, to };
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(key, result);
  return NextResponse.json(result);
}
