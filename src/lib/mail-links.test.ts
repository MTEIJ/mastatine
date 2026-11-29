import { describe, it as test } from "node:test";
import assert from "node:assert/strict";
import { mailLinkFor } from "./mail-links";

describe("mailLinkFor", () => {
  test("finds Gmail for a Gmail address, in any case", () => {
    assert.equal(mailLinkFor("Someone@GMAIL.com")?.label, "Open Gmail");
  });

  test("finds the university's Outlook through a subdomain", () => {
    assert.equal(mailLinkFor("i.student@student.maastrichtuniversity.nl")?.href, "https://outlook.office.com/mail/");
  });

  test("finds personal Outlook for Hotmail", () => {
    assert.equal(mailLinkFor("a@hotmail.com")?.href, "https://outlook.live.com/mail/0/");
  });

  test("returns null for an unknown domain", () => {
    assert.equal(mailLinkFor("a@example.org"), null);
  });

  test("returns null without a domain", () => {
    assert.equal(mailLinkFor("not-an-email"), null);
    assert.equal(mailLinkFor(""), null);
  });

  test("does not match a lookalike domain", () => {
    assert.equal(mailLinkFor("a@notgmail.com"), null);
  });
});
