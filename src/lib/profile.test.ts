import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hasDisplayName, validateDisplayName } from "@/lib/profile";

const refused = (input: string) => assert.ok("error" in validateDisplayName(input), `expected "${input}" to be refused`);

describe("validateDisplayName", () => {
  it("collapses spaces and line breaks", () => {
    assert.deepEqual(validateDisplayName("  Ada   Lovelace "), { name: "Ada Lovelace" });
    assert.deepEqual(validateDisplayName("Ada\nLovelace"), { name: "Ada Lovelace" });
  });

  it("drops invisible and direction-changing characters", () => {
    assert.deepEqual(validateDisplayName("Ad​a‮"), { name: "Ada" });
    refused("​​​");
  });

  it("keeps emoji sequences joined", () => {
    assert.deepEqual(validateDisplayName("Jo 👨‍👩‍👧"), { name: "Jo 👨‍👩‍👧" });
  });

  it("needs a letter or number", () => {
    refused("...");
    assert.deepEqual(validateDisplayName("R2"), { name: "R2" });
  });

  it("refuses email addresses and lengths out of range", () => {
    refused("me@example.com");
    refused("A");
    assert.deepEqual(validateDisplayName("a".repeat(60)), { name: "a".repeat(60) });
    refused("a".repeat(61));
  });
});

describe("hasDisplayName", () => {
  it("does not count an empty or email-like name", () => {
    assert.equal(hasDisplayName(""), false);
    assert.equal(hasDisplayName("me@example.com"), false);
    assert.equal(hasDisplayName("Ada"), true);
  });
});
