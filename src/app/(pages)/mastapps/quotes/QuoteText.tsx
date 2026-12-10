"use client";

import { useState } from "react";
import { TranslateIcon } from "@/components/ui/icons";
import { Button } from "@/components/ui/Button";
import { isSupportedLanguage, LANGUAGE_NAMES, readerLanguage, translationPair } from "@/lib/translate";

interface Translation {
  text: string;
  from: string;
  to: string;
}

type State = { kind: "original" } | { kind: "loading" } | { kind: "translated"; translation: Translation } | { kind: "error"; message: string };

// Chrome's built-in, on-device Translator and LanguageDetector APIs. Not in TypeScript's DOM types yet.
type Availability = "unavailable" | "downloadable" | "downloading" | "available";
interface OnDeviceApis {
  LanguageDetector?: {
    availability(): Promise<Availability>;
    create(): Promise<{ detect(text: string): Promise<{ detectedLanguage?: string; confidence: number }[]> }>;
  };
  Translator?: {
    availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<Availability>;
    create(o: { sourceLanguage: string; targetLanguage: string }): Promise<{ translate(text: string): Promise<string> }>;
  };
}

/** Translates on this device when the browser can (nothing leaves it), or returns the detected language for the server. */
async function translateOnDevice(text: string, reader: string): Promise<{ translation?: Translation; from?: string }> {
  const { LanguageDetector, Translator } = globalThis as OnDeviceApis;
  if (!LanguageDetector) return {};
  try {
    if ((await LanguageDetector.availability()) !== "available") return {};
    const [best] = await (await LanguageDetector.create()).detect(text);
    const detected = best?.detectedLanguage?.split("-")[0];
    if (!detected || best.confidence < 0.6 || !isSupportedLanguage(detected)) return {};
    const pair = translationPair(detected, reader);
    const options = { sourceLanguage: pair.from, targetLanguage: pair.to };
    if (!Translator || (await Translator.availability(options)) !== "available") return { from: detected };
    const translated = await (await Translator.create(options)).translate(text);
    return { translation: { text: translated, ...pair } };
  } catch {
    return {};
  }
}

async function translate(id: string, text: string): Promise<Translation> {
  const reader = readerLanguage(navigator.languages ?? [navigator.language]);
  const local = await translateOnDevice(text, reader);
  if (local.translation) return local.translation;

  const res = await fetch("/api/quotes/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, to: reader, from: local.from }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data.text !== "string") throw new Error(data.error ?? "Translation is not available right now.");
  return data as Translation;
}

/** The quote's text with a small button that swaps it for a translation into the reader's language, and back. */
export default function QuoteText({ id, body, author }: { id: string; body: string; author: string }) {
  const [state, setState] = useState<State>({ kind: "original" });
  const translated = state.kind === "translated" ? state.translation : null;

  async function toggle() {
    if (state.kind === "loading") return;
    if (translated) return setState({ kind: "original" });
    setState({ kind: "loading" });
    try {
      setState({ kind: "translated", translation: await translate(id, body) });
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : "Translation is not available right now." });
    }
  }

  const label = translated ? "Show original" : state.kind === "loading" ? "Translating…" : "Translate";

  return (
    <>
      <blockquote lang={translated?.to} className="mt-1 whitespace-pre-line text-lg font-medium leading-snug text-ink">
        {translated ? translated.text : body}
      </blockquote>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <Button
          type="button"
          variant="ghost"
          onClick={toggle}
          aria-label={`${label} (quote by ${author})`}
          aria-busy={state.kind === "loading"}
          className="!-ml-2 !inline-flex !min-h-0 items-center gap-1 !rounded-sm !border-0 !bg-transparent !px-2 !py-1 !text-sm !font-bold !text-muted !shadow-none transition-colors hover:!bg-accent/10 hover:!text-ink"
        >
          <TranslateIcon />
          {label}
        </Button>
        <p role="status" className="text-xs text-muted">
          {translated && `Machine-translated from ${LANGUAGE_NAMES[translated.from]} to ${LANGUAGE_NAMES[translated.to]}.`}
          {state.kind === "error" && state.message}
        </p>
      </div>
    </>
  );
}
