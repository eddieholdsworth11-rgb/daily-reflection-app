"use client";

import { useActionState, useEffect, useState } from "react";
import type { NudgeSettings } from "@/server/journal/nudge";
import { forgetDevice, registerDevice, saveReminderSettings, sendTestReminder } from "./actions";

export function Reminders({ settings, vapidPublicKey }: { settings: NudgeSettings; vapidPublicKey: string | null }) {
  const [state, save, saving] = useActionState(saveReminderSettings, {});
  return (
    <section className="stack" aria-labelledby="reminders-heading">
      <h2 id="reminders-heading">Reminders</h2>
      <form action={save} className="stack">
        <label className="field">
          <span>Remind me at</span>
          <input type="time" name="reminderTime" defaultValue={settings.reminderTime} required />
        </label>
        <label className="check">
          <input type="checkbox" name="repeatNudges" defaultChecked={settings.repeatNudges} />
          <span>Repeat every 30 minutes until 10:30pm</span>
        </label>
        <p className="muted">Reminders stop on every device as soon as today&apos;s Entry is saved. The first one always comes.</p>
        <div className="row">
          <button type="submit" disabled={saving}>Save reminders</button>
          {state.saved && !saving && <span role="status">Saved.</span>}
        </div>
        {state.error && <p className="error">{state.error}</p>}
      </form>
      <ThisDevice vapidPublicKey={vapidPublicKey} />
    </section>
  );
}

type DeviceState =
  | "checking"
  | "not-set-up"
  | "needs-install"
  | "unsupported"
  | "no-worker"
  | "blocked"
  | "off"
  | "on";

const MESSAGES: Partial<Record<DeviceState, string>> = {
  "not-set-up": "Reminders are not set up on the server yet.",
  "needs-install": "To get reminders on an iPhone, add this app to your Home Screen first (Share, then Add to Home Screen), and open it from there.",
  unsupported: "This browser cannot show reminders.",
  "no-worker": "Reminders work in the installed app.",
  blocked: "Notifications are blocked for this app. Allow them in your device's settings, then come back.",
};

function ThisDevice({ vapidPublicKey }: { vapidPublicKey: string | null }) {
  const [device, setDevice] = useState<DeviceState>("checking");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    deviceState(vapidPublicKey).then(async (state) => {
      // Re-register on each visit so the server has this device's current timezone.
      if (state === "on") await saveSubscription().catch(() => {});
      if (!cancelled) setDevice(state);
    });
    return () => {
      cancelled = true;
    };
  }, [vapidPublicKey]);

  async function turnOn() {
    setBusy(true);
    setNote("");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setDevice("blocked");
      const registration = (await navigator.serviceWorker.getRegistration())!;
      await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(vapidPublicKey!) });
      await saveSubscription();
      setDevice("on");
    } catch {
      setNote("Could not turn on reminders. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setNote("");
    try {
      const subscription = await currentSubscription();
      if (subscription) {
        await forgetDevice(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setDevice("off");
    } catch {
      setNote("Could not turn off reminders. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    const { sent } = await sendTestReminder().catch(() => ({ sent: 0 }));
    setNote(sent ? `Sent a test reminder to ${sent === 1 ? "1 device" : `${sent} devices`}.` : "Could not send a test reminder.");
    setBusy(false);
  }

  if (device === "checking") return null;
  return (
    <div className="stack" aria-label="This device">
      <h3>This device</h3>
      {MESSAGES[device] && <p className="muted">{MESSAGES[device]}</p>}
      {device === "off" && (
        <button type="button" onClick={turnOn} disabled={busy}>
          Turn on reminders on this device
        </button>
      )}
      {device === "on" && (
        <>
          <p>Reminders are on for this device.</p>
          <div className="row">
            <button type="button" className="secondary" onClick={test} disabled={busy}>
              Send a test reminder
            </button>
            <button type="button" className="link" onClick={turnOff} disabled={busy}>
              Turn off on this device
            </button>
          </div>
        </>
      )}
      {note && <p role="status">{note}</p>}
    </div>
  );
}

async function deviceState(vapidPublicKey: string | null): Promise<DeviceState> {
  if (!vapidPublicKey) return "not-set-up";
  const isIphone = /iPhone|iPad/.test(navigator.userAgent);
  const installed = matchMedia("(display-mode: standalone)").matches;
  if (isIphone && !installed) return "needs-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  // The service worker only runs in the built app, not in development.
  if (!(await navigator.serviceWorker.getRegistration())) return "no-worker";
  if (Notification.permission === "denied") return "blocked";
  return (await currentSubscription()) && Notification.permission === "granted" ? "on" : "off";
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

async function saveSubscription() {
  const subscription = await currentSubscription();
  const keys = subscription?.toJSON().keys;
  if (!subscription || !keys?.p256dh || !keys.auth) throw new Error("No subscription");
  await registerDevice({
    endpoint: subscription.endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
}

// Push keys travel as base64url text; the browser wants the raw bytes.
function base64UrlToBytes(text: string) {
  const base64 = (text + "=".repeat((4 - (text.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}
