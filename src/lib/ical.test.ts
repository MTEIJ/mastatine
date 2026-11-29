import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildCalendar } from "@/lib/ical";

const activity = {
  id: "a1",
  name: "Borrel",
  location: "De Bastille",
  starts_at: new Date("2026-12-04T19:00:00Z"),
  ends_at: null,
  committee_name: "Board",
};

const event = {
  id: "e1",
  title: "Exam week",
  description: "",
  location: "",
  starts_at: new Date("2026-12-07T08:00:00Z"),
  ends_at: null,
  is_visible: true,
};

const uids = (ics: string) => ics.split("\r\n").filter((line) => line.startsWith("UID:"));

describe("buildCalendar", () => {
  it("keeps event UIDs the same when the site moves to another domain", () => {
    const options = { name: "Mastatine", now: new Date("2026-11-29T12:00:00Z") };
    const before = buildCalendar([activity], { ...options, siteUrl: "https://mastatine.nl" }, [event]);
    const after = buildCalendar([activity], { ...options, siteUrl: "https://mastatine.com" }, [event]);

    assert.deepEqual(uids(after), ["UID:a1@mastatine.nl", "UID:event-e1@mastatine.nl"]);
    assert.deepEqual(uids(after), uids(before));
  });

  it("links activities to the current site", () => {
    const ics = buildCalendar([activity], { name: "Mastatine", siteUrl: "https://mastatine.com" });
    assert.match(ics, /URL:https:\/\/mastatine\.com\/mastapps\/activities\/a1/);
  });
});
