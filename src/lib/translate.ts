/**
 * Quote translation. Browsers with on-device translation (Chrome's Translator API) translate locally; everyone else
 * asks /api/quotes/translate, which sends only the quote text to MyMemory (translated.net, a free EU service).
 */

/** Languages we offer as a target. Anything else falls back to English. */
export const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  nl: "Dutch",
  de: "German",
  fr: "French",
  es: "Spanish",
  it: "Italian",
  pt: "Portuguese",
  pl: "Polish",
};

export const isSupportedLanguage = (code: string): boolean => Object.hasOwn(LANGUAGE_NAMES, code);

/** The reader's language from navigator.languages, as a two-letter code we support (English if none is). */
export function readerLanguage(preferred: readonly string[]): string {
  for (const tag of preferred) {
    const code = tag.toLowerCase().split("-")[0];
    if (isSupportedLanguage(code)) return code;
  }
  return "en";
}

/** Where to translate to when the quote is already in the reader's own language: English, or Dutch for English readers. */
export const alternativeLanguage = (code: string): string => (code === "en" ? "nl" : "en");

const MAX_CHUNK_BYTES = 450; // MyMemory accepts at most 500 bytes per request.
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** Splits text into pieces small enough for one MyMemory request, at line or sentence ends where possible. */
export function chunkText(text: string, max = MAX_CHUNK_BYTES): string[] {
  const pieces = text.match(/[^\n.!?]*(?:[.!?]+|\n+|$)/g)?.filter(Boolean) ?? [text];
  const chunks: string[] = [];
  let current = "";
  const push = (piece: string) => {
    if (bytes(current + piece) <= max) {
      current += piece;
      return;
    }
    if (current) chunks.push(current);
    current = "";
    // A single sentence that is still too long is cut by characters.
    while (bytes(piece) > max) {
      let cut = max;
      while (bytes(piece.slice(0, cut)) > max) cut--;
      chunks.push(piece.slice(0, cut));
      piece = piece.slice(cut);
    }
    current = piece;
  };
  for (const piece of pieces) push(piece);
  if (current) chunks.push(current);
  return chunks;
}

/** The translated text from a MyMemory /get response, or null when it reports an error. */
export function parseMyMemory(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const { responseStatus, responseData } = body as { responseStatus?: unknown; responseData?: { translatedText?: unknown } };
  if (Number(responseStatus) !== 200) return null;
  const text = responseData?.translatedText;
  return typeof text === "string" && text.trim() !== "" ? decodeEntities(text) : null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** MyMemory sometimes returns HTML entities (&#39;, &quot;); we show plain text. */
export const decodeEntities = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] !== "#") return ENTITIES[name.toLowerCase()] ?? whole;
    const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });


// Short, frequent words that tell Dutch from English. Quotes are short, so counting these is enough for the two
// languages the quote board is written in. MyMemory cannot detect the source language itself.
const DUTCH = new Set("de het een en van ik je jij hij zij wij we jullie niet wel is zijn was ben bent heb heeft hebben dat die dit deze er op in met voor naar maar ook nog al dan als wat wie waar hoe waarom mijn jouw ons kan kun moet wil gaat ga zo heel echt geen toch even gewoon".split(" "));
const ENGLISH = new Set("the a an and of i you he she we they not is are was were be been have has had that this these there on in with for to but also still then if what who where how why my your our can could must will would going so very really no just".split(" "));

/** "nl" or "en", whichever the text looks most like (Dutch when it is a tie: most quotes are Dutch). */
export function guessLanguage(text: string): "nl" | "en" {
  let nl = 0;
  let en = 0;
  for (const word of text.toLowerCase().match(/\p{L}+/gu) ?? []) {
    if (DUTCH.has(word)) nl++;
    if (ENGLISH.has(word)) en++;
  }
  return en > nl ? "en" : "nl";
}

/** Which way to translate: into the reader's language, or into the alternative when the quote is already in it. */
export function translationPair(from: string, reader: string): { from: string; to: string } {
  return { from, to: from === reader ? alternativeLanguage(reader) : reader };
}
