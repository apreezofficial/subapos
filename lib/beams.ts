"use client";
import * as PusherPushNotifications from "@pusher/push-notifications-web";

const instanceId = process.env.NEXT_PUBLIC_BEAMS_INSTANCE_ID ?? "";
export const beamsEnabled = () => !!instanceId && typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;

let started: Promise<boolean> | null = null;

/** True once this device receives push notifications, so the in-page alert can stand down and avoid a duplicate. */
export const beamsActive = () => beamsOn;
let beamsOn = false;

/** Register this device with Pusher Beams as the store's staff user. Safe to call repeatedly. */
export function startBeams(slug: string): Promise<boolean> {
  if (!beamsEnabled() || Notification.permission !== "granted") return Promise.resolve(false);
  return (started ??= (async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      const client = new PusherPushNotifications.Client({ instanceId, serviceWorkerRegistration: registration });
      await client.start();
      await client.setUserId(`store-${slug}`, new PusherPushNotifications.TokenProvider({ url: "/api/beams/token" }));
      beamsOn = true;
      return true;
    } catch (err) {
      console.error("beams start failed", err);
      started = null;
      return false;
    }
  })());
}
