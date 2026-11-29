import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkCanReview,
  checkCanSubmit,
  needsModeration,
  parseQuestForm,
  parseReviewForm,
  seasonLabel,
  seasonOf,
  statusAfterReviews,
} from "./quest-rules";

const NOW = new Date("2026-11-29T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const LIVE = { status: "live" as const, repeatable: false, cooldownDays: 0 };

describe("seasonOf", () => {
  it("puts September to August in one season", () => {
    assert.equal(seasonOf(new Date("2026-09-01T00:00:00Z")), "2026-27");
    assert.equal(seasonOf(new Date("2027-08-31T23:59:59Z")), "2026-27");
  });

  it("puts the summer before September in the previous season", () => {
    assert.equal(seasonOf(new Date("2026-08-31T12:00:00Z")), "2025-26");
  });

  it("formats the season for people", () => {
    assert.equal(seasonLabel("2026-27"), "2026–27 season");
  });
});

describe("statusAfterReviews", () => {
  it("stays pending until enough members agree", () => {
    assert.equal(statusAfterReviews({ legit: 2, notConvinced: 1 }), "pending");
  });

  it("confirms after 3 thumbs-up", () => {
    assert.equal(statusAfterReviews({ legit: 3, notConvinced: 0 }), "confirmed");
  });

  it("disputes after 2 flags, even with thumbs-up", () => {
    assert.equal(statusAfterReviews({ legit: 3, notConvinced: 2 }), "disputed");
  });
});

describe("needsModeration", () => {
  it("sends disputed proof to the board", () => {
    assert.equal(needsModeration({ status: "disputed", createdAt: daysAgo(1) }, NOW), true);
  });

  it("sends proof nobody settled within 7 days to the board", () => {
    assert.equal(needsModeration({ status: "pending", createdAt: daysAgo(8) }, NOW), true);
    assert.equal(needsModeration({ status: "pending", createdAt: daysAgo(6) }, NOW), false);
  });

  it("leaves decided proof alone", () => {
    assert.equal(needsModeration({ status: "confirmed", createdAt: daysAgo(30) }, NOW), false);
    assert.equal(needsModeration({ status: "rejected", createdAt: daysAgo(30) }, NOW), false);
  });
});

describe("checkCanSubmit", () => {
  it("allows a first attempt at a live quest", () => {
    assert.deepEqual(checkCanSubmit(LIVE, [], NOW), { ok: true });
  });

  it("refuses quests that are not live", () => {
    const result = checkCanSubmit({ ...LIVE, status: "draft" }, [], NOW);
    assert.equal(result.ok, false);
  });

  it("refuses a second submission while one is waiting", () => {
    const result = checkCanSubmit({ ...LIVE, repeatable: true }, [{ status: "pending", createdAt: daysAgo(1) }], NOW);
    assert.equal(result.ok, false);
    assert.match(!result.ok ? result.reason : "", /waiting/);
  });

  it("treats disputed proof as still waiting", () => {
    assert.equal(checkCanSubmit(LIVE, [{ status: "disputed", createdAt: daysAgo(1) }], NOW).ok, false);
  });

  it("refuses a one-off quest that is already done", () => {
    const result = checkCanSubmit(LIVE, [{ status: "confirmed", createdAt: daysAgo(20) }], NOW);
    assert.equal(result.ok, false);
    assert.match(!result.ok ? result.reason : "", /already finished/);
  });

  it("lets people try again after a rejection", () => {
    assert.deepEqual(checkCanSubmit(LIVE, [{ status: "rejected", createdAt: daysAgo(1) }], NOW), { ok: true });
  });

  it("allows a repeatable quest once its cooldown has passed", () => {
    const quest = { ...LIVE, repeatable: true, cooldownDays: 7 };
    assert.deepEqual(checkCanSubmit(quest, [{ status: "confirmed", createdAt: daysAgo(8) }], NOW), { ok: true });
  });

  it("refuses a repeatable quest during its cooldown and says when it opens", () => {
    const quest = { ...LIVE, repeatable: true, cooldownDays: 7 };
    const result = checkCanSubmit(quest, [{ status: "confirmed", createdAt: daysAgo(2) }], NOW);
    assert.equal(result.ok, false);
    assert.equal(!result.ok && result.availableAt?.toISOString(), daysAgo(-5).toISOString());
  });
});

describe("checkCanReview", () => {
  it("lets other members review pending proof", () => {
    assert.deepEqual(checkCanReview({ status: "pending", userId: "a" }, "b"), { ok: true });
  });

  it("refuses reviewing your own proof", () => {
    assert.equal(checkCanReview({ status: "pending", userId: "a" }, "a").ok, false);
  });

  it("refuses proof that is already decided", () => {
    assert.equal(checkCanReview({ status: "confirmed", userId: "a" }, "b").ok, false);
  });
});

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("parseQuestForm", () => {
  const base = { title: "Finish crate sitting", description: "Sit on a crate until it is empty.", proof_hint: "Photo of the empty crate", tier: "legendary" };

  it("uses the tier's points when none are given", () => {
    const result = parseQuestForm(form(base));
    assert.ok(result.ok);
    assert.equal(result.data.points, 100);
    assert.equal(result.data.repeatable, false);
    assert.equal(result.data.cooldown_days, 0);
  });

  it("keeps custom points and repeat settings", () => {
    const result = parseQuestForm(form({ ...base, tier: "common", points: "15", repeatable: "on", cooldown_days: "7" }));
    assert.ok(result.ok);
    assert.equal(result.data.points, 15);
    assert.equal(result.data.repeatable, true);
    assert.equal(result.data.cooldown_days, 7);
  });

  it("rejects an unknown tier", () => {
    assert.equal(parseQuestForm(form({ ...base, tier: "mythic" })).ok, false);
  });

  it("rejects a title that is too short", () => {
    const result = parseQuestForm(form({ ...base, title: "Hi" }));
    assert.equal(result.ok, false);
  });

  it("ignores a cooldown on a one-off quest", () => {
    const result = parseQuestForm(form({ ...base, cooldown_days: "7" }));
    assert.ok(result.ok);
    assert.equal(result.data.cooldown_days, 0);
  });
});

describe("parseReviewForm", () => {
  const id = "4f9a3c1e-2b7d-4e8a-9c21-7d4e5f6a8b90";

  it("accepts a thumbs-up without a reason", () => {
    const result = parseReviewForm(form({ submission_id: id, verdict: "legit" }));
    assert.ok(result.ok);
    assert.equal(result.data.reason, "");
  });

  it("asks for a reason with a flag", () => {
    assert.equal(parseReviewForm(form({ submission_id: id, verdict: "not_convinced" })).ok, false);
    assert.ok(parseReviewForm(form({ submission_id: id, verdict: "not_convinced", reason: "That is a lamppost" })).ok);
  });
});
