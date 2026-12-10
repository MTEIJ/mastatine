import { describe, it as test } from "node:test";
import assert from "node:assert/strict";
import { alternativeLanguage, decodeEntities, chunkText, guessLanguage, parseMyMemory, readerLanguage, translationPair } from "@/lib/translate";

describe("readerLanguage", () => {
  test("takes the first supported language", () => {
    assert.equal(readerLanguage(["nl-NL", "en"]), "nl");
    assert.equal(readerLanguage(["ja", "de-AT"]), "de");
  });
  test("falls back to English", () => {
    assert.equal(readerLanguage(["ja"]), "en");
    assert.equal(readerLanguage([]), "en");
  });
});

test("alternativeLanguage", () => {
  assert.equal(alternativeLanguage("en"), "nl");
  assert.equal(alternativeLanguage("nl"), "en");
});

describe("chunkText", () => {
  test("keeps short text whole", () => {
    assert.deepEqual(chunkText("Wie heeft mijn bier op?"), ["Wie heeft mijn bier op?"]);
  });
  test("splits long text at sentence ends and loses nothing", () => {
    const text = Array.from({ length: 40 }, (_, i) => `Dit is zin nummer ${i}.`).join(" ");
    const chunks = chunkText(text, 100);
    assert.equal(chunks.join(""), text);
    for (const c of chunks) assert.ok(new TextEncoder().encode(c).length <= 100);
  });
  test("cuts a single overlong sentence", () => {
    const text = "é".repeat(300);
    const chunks = chunkText(text, 100);
    assert.equal(chunks.join(""), text);
    for (const c of chunks) assert.ok(new TextEncoder().encode(c).length <= 100);
  });
});

describe("parseMyMemory", () => {
  test("reads a translation", () => {
    assert.equal(parseMyMemory({ responseStatus: 200, responseData: { translatedText: "Who drank my beer?" } }), "Who drank my beer?");
  });
  test("rejects errors", () => {
    assert.equal(parseMyMemory({ responseStatus: 403, responseData: { translatedText: "INVALID LANGUAGE PAIR" } }), null);
    assert.equal(parseMyMemory({ responseStatus: "429", responseData: { translatedText: "MYMEMORY WARNING" } }), null);
    assert.equal(parseMyMemory(null), null);
  });
});


describe("guessLanguage", () => {
  test("tells Dutch from English", () => {
    assert.equal(guessLanguage("Wie heeft mijn bier opgedronken?"), "nl");
    assert.equal(guessLanguage("Who drank my beer? I was going to have that"), "en");
    assert.equal(guessLanguage("Proost!"), "nl");
  });
});

test("translationPair", () => {
  assert.deepEqual(translationPair("nl", "en"), { from: "nl", to: "en" });
  assert.deepEqual(translationPair("en", "en"), { from: "en", to: "nl" });
  assert.deepEqual(translationPair("nl", "nl"), { from: "nl", to: "en" });
  assert.deepEqual(translationPair("en", "de"), { from: "en", to: "de" });
});

test("decodeEntities", () => {
  assert.equal(decodeEntities("It&#39;s &quot;fine&quot; &amp; done &#x1F37A; &nope;"), 'It\'s "fine" & done 🍺 &nope;');
});
