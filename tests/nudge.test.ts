import { describe, expect, it } from "vitest";
import { dueNudgeSlot, localDateAndTime, nudgeSlots, type NudgeSettings } from "@/server/journal/nudge";

const defaults: NudgeSettings = { reminderTime: "21:00", repeatNudges: true };

function due(localTime: string, { settings = defaults, hasEntryToday = false, sentSlotsToday = [] as string[] } = {}) {
  return dueNudgeSlot({ settings, localTime, hasEntryToday, sentSlotsToday });
}

describe("when nudges go out", () => {
  it("lists the reminder, then every 30 minutes up to 10:30pm", () => {
    expect(nudgeSlots(defaults)).toEqual(["21:00", "21:30", "22:00", "22:30"]);
    expect(nudgeSlots({ reminderTime: "20:15", repeatNudges: true })).toEqual(["20:15", "20:45", "21:15", "21:45", "22:15"]);
  });

  it("is due at the reminder time, not before", () => {
    expect(due("20:59")).toBeNull();
    expect(due("21:00")).toBe("21:00");
    expect(due("21:04")).toBe("21:00");
  });

  it("is due again every 30 minutes after", () => {
    expect(due("21:30", { sentSlotsToday: ["21:00"] })).toBe("21:30");
    expect(due("22:00", { sentSlotsToday: ["21:00", "21:30"] })).toBe("22:00");
    expect(due("22:30", { sentSlotsToday: ["21:00", "21:30", "22:00"] })).toBe("22:30");
  });

  it("is not due after 10:30pm", () => {
    const allSent = { sentSlotsToday: ["21:00", "21:30", "22:00", "22:30"] };
    expect(due("22:35", allSent)).toBeNull();
    expect(due("23:00")).toBeNull();
    expect(due("23:59")).toBeNull();
  });

  it("is not due once today has an Entry", () => {
    expect(due("21:00", { hasEntryToday: true })).toBeNull();
    expect(due("21:30", { hasEntryToday: true, sentSlotsToday: ["21:00"] })).toBeNull();
  });

  it("sends only the first when repeats are off", () => {
    const settings = { reminderTime: "21:00", repeatNudges: false };
    expect(due("21:00", { settings })).toBe("21:00");
    expect(due("21:30", { settings, sentSlotsToday: ["21:00"] })).toBeNull();
    expect(due("22:00", { settings, sentSlotsToday: ["21:00"] })).toBeNull();
  });

  it("follows a changed reminder time", () => {
    const settings = { reminderTime: "19:45", repeatNudges: true };
    expect(due("19:45", { settings })).toBe("19:45");
    expect(due("19:40", { settings })).toBeNull();
    // 9pm is no longer a nudge time: the 8:45pm one is still the latest.
    expect(due("21:00", { settings, sentSlotsToday: ["20:45"] })).toBeNull();
    expect(due("21:15", { settings })).toBe("21:15");
  });

  it("always sends the first reminder, even when it is set after 10:30pm", () => {
    const settings = { reminderTime: "23:00", repeatNudges: true };
    expect(nudgeSlots(settings)).toEqual(["23:00"]);
    expect(due("23:00", { settings })).toBe("23:00");
  });

  it("never sends the same nudge twice", () => {
    expect(due("21:05", { sentSlotsToday: ["21:00"] })).toBeNull();
  });

  it("still sends a nudge when a scheduler run was missed, but not once the next is due", () => {
    expect(due("21:20")).toBe("21:00");
    expect(due("21:30")).toBe("21:30");
  });
});

describe("local time for a nudge", () => {
  it("reads the date and time in the user's timezone", () => {
    const now = new Date("2026-11-17T10:00:00Z");
    expect(localDateAndTime(now, "Australia/Sydney")).toEqual({ date: "2026-11-17", time: "21:00" });
    expect(localDateAndTime(now, "America/Los_Angeles")).toEqual({ date: "2026-11-17", time: "02:00" });
    expect(localDateAndTime(new Date("2026-11-17T23:59:00Z"), "UTC")).toEqual({ date: "2026-11-17", time: "23:59" });
    expect(localDateAndTime(new Date("2026-11-18T00:00:00Z"), "UTC")).toEqual({ date: "2026-11-18", time: "00:00" });
  });
});
