"use client";
import { useState } from "react";
import * as PusherPushNotifications from "@pusher/push-notifications-web";

const instanceId = process.env.NEXT_PUBLIC_BEAMS_INSTANCE_ID ?? "";

/** Registers this browser with Pusher Beams so the Beams setup wizard can see a device. Safe to leave in place. */
export default function BeamsTest() {
  const [log, setLog] = useState<string[]>([]);
  const say = (m: string) => setLog((l) => [...l, m]);

  async function register() {
    setLog([]);
    try {
      if (!instanceId) return say("NEXT_PUBLIC_BEAMS_INSTANCE_ID is not set on this build.");
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return say("This browser does not support web push. On iPhone, add the site to the Home Screen first.");
      say("Asking for permission…");
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return say(`Notifications are ${perm}. Allow them in the address bar and try again.`);
      say("Registering the service worker…");
      const serviceWorkerRegistration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const client = new PusherPushNotifications.Client({ instanceId, serviceWorkerRegistration });
      await client.start();
      await client.addDeviceInterest("hello");
      say("Successfully registered and subscribed! Go back to the Beams page: the device should show up.");
    } catch (e) {
      say(`Failed: ${(e as Error).message}`);
    }
  }

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-extrabold">Push notification test</h1>
      <p className="mt-2 text-sm font-medium text-ink/60">Registers this browser with Pusher Beams.</p>
      <button onClick={register} className="mt-5 rounded-2xl border-2 border-ink bg-butter px-5 py-3 text-sm font-extrabold shadow-[3px_3px_0_#0b130f]">Register this device</button>
      <ul className="mt-5 space-y-1 text-sm font-bold">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </main>
  );
}
