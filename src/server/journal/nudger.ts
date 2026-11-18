import { dueNudgeSlot, localDateAndTime } from "./nudge";
import type { Clock, NudgeAccount, NudgeRepository, PushMessage, PushSender } from "./ports";

export const NUDGE_MESSAGE: PushMessage = { title: "How was your Day?", body: "Tap to write today's Entry.", url: "/" };

// The scheduled side of nudges: every few minutes, send whatever is due to every device.
export function createNudger({ nudges, push, clock }: { nudges: NudgeRepository; push: PushSender; clock: Clock }) {
  // The Day and slot to nudge this account for right now, or null.
  async function isNudgeDue(account: NudgeAccount) {
    const { date, time } = localDateAndTime(clock.now(), account.timezone);
    const [hasEntryToday, sentSlotsToday] = await Promise.all([
      nudges.hasEntryOn(account.ownerId, date),
      nudges.sentSlots(account.ownerId, date),
    ]);
    const slot = dueNudgeSlot({ settings: account.settings, localTime: time, hasEntryToday, sentSlotsToday });
    return slot ? { date, slot } : null;
  }

  return {
    isNudgeDue,

    async sendDueNudges() {
      let sent = 0;
      for (const account of await nudges.accounts()) {
        const due = await isNudgeDue(account);
        // Recording first means an overlapping run can never send the same nudge twice.
        if (!due || !(await nudges.recordSent(account.ownerId, due.date, due.slot))) continue;
        for (const device of account.devices) {
          try {
            if ((await push.send(device, NUDGE_MESSAGE)) === "gone") await nudges.removeDevice(device.id);
            else sent++;
          } catch (error) {
            // One broken device must not stop the others.
            console.error("A nudge could not be sent:", error instanceof Error ? error.message : error);
          }
        }
      }
      return { sent };
    },
  };
}
