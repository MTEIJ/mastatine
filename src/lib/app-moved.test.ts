import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { appMovedPage } from "@/lib/app-moved";

describe("appMovedPage", () => {
  it("names the new address as a link and as plain text", () => {
    const html = appMovedPage("https://mastatine.com");
    assert.match(html, /href="https:\/\/mastatine\.com\/app"/);
    assert.match(html, />mastatine\.com</);
  });

  it("keeps search engines away", () => {
    assert.match(appMovedPage("https://mastatine.com"), /<meta name="robots" content="noindex">/);
  });

  it("escapes the address", () => {
    const html = appMovedPage('https://evil.example/"><script>');
    assert.doesNotMatch(html, /<script>/);
  });
});
