import "server-only";
import webpush from "web-push";
import type { PushSender } from "../journal/ports";

export type VapidKeys = { publicKey: string; privateKey: string; subject: string };

// Reads the push keys set in Vercel (or .env.local). Null until they are set.
export function vapidKeysFromEnv(): VapidKeys | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

// Sends through each browser's own push service (Apple's for an iPhone). The message holds
// no Entry text, only the fixed reminder.
export function createWebPushSender(vapidDetails: VapidKeys): PushSender {
  return {
    async send({ endpoint, p256dh, auth }, message) {
      try {
        await webpush.sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
          vapidDetails,
          // A nudge older than 30 minutes is replaced by the next one, so don't deliver it late.
          TTL: 30 * 60,
          urgency: "high",
        });
        return "sent";
      } catch (error) {
        if (error instanceof webpush.WebPushError && (error.statusCode === 404 || error.statusCode === 410)) return "gone";
        throw error;
      }
    },
  };
}
