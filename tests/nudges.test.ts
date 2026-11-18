import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/server/database.types";
import { createNudger } from "@/server/journal/nudger";
import type { PushDevice, PushSender } from "@/server/journal/ports";
import { createSupabaseNudgeRepository } from "@/server/journal/supabase-nudge-repository";
import { fixedClock } from "./support/fakes";
import { journalFor, noScores } from "./support/journal";
import { signedInUser, type TestUser } from "./support/users";

// The scheduled sender uses the secret key, as it does in the app.
const admin = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

// Records what would have been pushed. Endpoints in `gone` act like an uninstalled app.
function fakePush(gone: string[] = []) {
  const sent: string[] = [];
  const push: PushSender = {
    async send(device) {
      if (gone.includes(device.endpoint)) return "gone";
      sent.push(device.endpoint);
      return "sent";
    },
  };
  return { push, sent };
}

let deviceCount = 0;
function newDevice(): PushDevice {
  deviceCount += 1;
  return { endpoint: `https://push.example/${crypto.randomUUID()}-${deviceCount}`, p256dh: "key", auth: "secret" };
}

// Only the test user's own devices: other test files leave devices behind.
async function nudgerFor(user: TestUser, iso: string, gone: string[] = []) {
  const nudges = createSupabaseNudgeRepository(admin);
  const own = { ...nudges, accounts: async () => (await nudges.accounts()).filter((a) => a.ownerId === user.id) };
  const { push, sent } = fakePush(gone);
  return { nudger: createNudger({ nudges: own, push, clock: fixedClock(iso) }), sent };
}

describe("the scheduled sender", () => {
  it("sends the 9pm nudge to every device, once", async () => {
    const user = await signedInUser("nudge-devices");
    const [phone, laptop] = [newDevice(), newDevice()];
    await journalFor(user).registerDevice(phone, "UTC");
    await journalFor(user).registerDevice(laptop, "UTC");

    const at9 = await nudgerFor(user, "2026-11-17T21:00:00Z");
    expect(await at9.nudger.sendDueNudges()).toEqual({ sent: 2 });
    expect(at9.sent.toSorted()).toEqual([phone.endpoint, laptop.endpoint].toSorted());

    const fiveMinutesLater = await nudgerFor(user, "2026-11-17T21:05:00Z");
    expect(await fiveMinutesLater.nudger.sendDueNudges()).toEqual({ sent: 0 });

    const at930 = await nudgerFor(user, "2026-11-17T21:30:00Z");
    expect(await at930.nudger.sendDueNudges()).toEqual({ sent: 2 });
  });

  it("stops as soon as today has an Entry", async () => {
    const user = await signedInUser("nudge-entry");
    await journalFor(user).registerDevice(newDevice(), "UTC");
    await journalFor(user, { clock: fixedClock("2026-11-17T20:00:00Z") }).saveEntry({
      date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: null, scores: noScores, rawText: "Done early.",
    });
    const { nudger, sent } = await nudgerFor(user, "2026-11-17T21:00:00Z");
    await nudger.sendDueNudges();
    expect(sent).toEqual([]);
  });

  it("follows the reminder time and repeat setting saved in Settings", async () => {
    const user = await signedInUser("nudge-settings");
    await journalFor(user).registerDevice(newDevice(), "UTC");
    await journalFor(user).saveNudgeSettings({ reminderTime: "20:00", repeatNudges: false });

    expect((await (await nudgerFor(user, "2026-11-17T20:00:00Z")).nudger.sendDueNudges()).sent).toBe(1);
    expect((await (await nudgerFor(user, "2026-11-17T20:30:00Z")).nudger.sendDueNudges()).sent).toBe(0);
    expect((await (await nudgerFor(user, "2026-11-17T21:00:00Z")).nudger.sendDueNudges()).sent).toBe(0);
  });

  it("uses the timezone of the latest Entry or device, whichever is newer", async () => {
    const user = await signedInUser("nudge-timezone");
    // Registered in Sydney, where 9pm is 10:00 UTC.
    await journalFor(user).registerDevice(newDevice(), "Australia/Sydney");
    const sydney9pm = await nudgerFor(user, "2026-11-17T10:00:00Z");
    expect(await sydney9pm.nudger.sendDueNudges()).toEqual({ sent: 1 });

    // Then an Entry saved after landing in Los Angeles: 9pm there is 05:00 UTC the next morning.
    await new Promise((resolve) => setTimeout(resolve, 10));
    await journalFor(user, { clock: fixedClock("2026-11-18T02:00:00Z") }).saveEntry({
      date: "2026-11-17", timezone: "America/Los_Angeles", tagIds: [], expectedUpdatedAt: null, scores: noScores, rawText: "Landed.",
    });
    const { nudger } = await nudgerFor(user, "2026-11-19T05:00:00Z"); // 9pm on 18 Nov in Los Angeles
    expect(await nudger.sendDueNudges()).toEqual({ sent: 1 });
  });

  it("forgets a device whose app was removed", async () => {
    const user = await signedInUser("nudge-gone");
    const [kept, removed] = [newDevice(), newDevice()];
    await journalFor(user).registerDevice(kept, "UTC");
    await journalFor(user).registerDevice(removed, "UTC");

    const { nudger, sent } = await nudgerFor(user, "2026-11-17T21:00:00Z", [removed.endpoint]);
    await nudger.sendDueNudges();
    expect(sent).toEqual([kept.endpoint]);
    expect((await journalFor(user).devices()).map((d) => d.endpoint)).toEqual([kept.endpoint]);
  });

  it("sends to each user's own devices only", async () => {
    const [owner, stranger] = await Promise.all([signedInUser("nudge-owner"), signedInUser("nudge-stranger")]);
    const ownersPhone = newDevice();
    await journalFor(owner).registerDevice(ownersPhone, "UTC");
    await journalFor(stranger).registerDevice(newDevice(), "UTC");
    // The stranger has written today; the owner has not.
    await journalFor(stranger, { clock: fixedClock("2026-11-17T20:00:00Z") }).saveEntry({
      date: "2026-11-17", timezone: "UTC", tagIds: [], expectedUpdatedAt: null, scores: noScores, rawText: "Mine.",
    });

    const nudges = createSupabaseNudgeRepository(admin);
    const both = { ...nudges, accounts: async () => (await nudges.accounts()).filter((a) => [owner.id, stranger.id].includes(a.ownerId)) };
    const { push, sent } = fakePush();
    await createNudger({ nudges: both, push, clock: fixedClock("2026-11-17T21:00:00Z") }).sendDueNudges();
    expect(sent).toEqual([ownersPhone.endpoint]);
  });
});

describe("reminder settings", () => {
  it("start at 9pm with repeats on, and keep what is saved", async () => {
    const journal = journalFor(await signedInUser("nudge-defaults"));
    expect(await journal.nudgeSettings()).toEqual({ reminderTime: "21:00", repeatNudges: true });
    await journal.saveNudgeSettings({ reminderTime: "20:30", repeatNudges: false });
    expect(await journal.nudgeSettings()).toEqual({ reminderTime: "20:30", repeatNudges: false });
  });

  it("refuse a time that is not a time, and incomplete device details", async () => {
    const journal = journalFor(await signedInUser("nudge-invalid"));
    await expect(journal.saveNudgeSettings({ reminderTime: "9pm", repeatNudges: true })).rejects.toMatchObject({
      code: "invalid_reminder_time",
    });
    await expect(journal.registerDevice({ ...newDevice(), auth: "" }, "UTC")).rejects.toMatchObject({ code: "invalid_device" });
    await expect(journal.registerDevice(newDevice(), "Mars/Base")).rejects.toMatchObject({ code: "invalid_timezone" });
  });

  it("registering the same device twice keeps one row, with the newer timezone", async () => {
    const user = await signedInUser("nudge-reregister");
    const phone = newDevice();
    await journalFor(user).registerDevice(phone, "UTC");
    await journalFor(user).registerDevice(phone, "Australia/Sydney");
    const { data } = await user.supabase.from("push_subscriptions").select("timezone");
    expect(data).toEqual([{ timezone: "Australia/Sydney" }]);
  });
});

describe("nudge data is private", () => {
  it("another user cannot see or remove the owner's devices or settings", async () => {
    const [owner, stranger] = await Promise.all([signedInUser("nudge-private-owner"), signedInUser("nudge-private-stranger")]);
    const phone = newDevice();
    await journalFor(owner).registerDevice(phone, "UTC");
    await journalFor(owner).saveNudgeSettings({ reminderTime: "20:00", repeatNudges: true });

    expect(await journalFor(stranger).devices()).toEqual([]);
    expect(await journalFor(stranger).nudgeSettings()).toEqual({ reminderTime: "21:00", repeatNudges: true });
    await journalFor(stranger).forgetDevice(phone.endpoint);
    expect((await journalFor(owner).devices()).map((d) => d.endpoint)).toEqual([phone.endpoint]);
  });

  it("users cannot record sent nudges themselves", async () => {
    const user = await signedInUser("nudge-sent-forge");
    const { error } = await user.supabase.from("nudges_sent").insert({ owner_id: user.id, nudge_date: "2026-11-17", slot: "21:00" });
    expect(error).not.toBeNull();
  });
});
