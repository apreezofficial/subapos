"use client";
import PusherJS from "pusher-js";
import { beamsActive } from "./beams";

export const realtimeEnabled = () => !!process.env.NEXT_PUBLIC_PUSHER_KEY && !!process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

let client: PusherJS | null = null;
type Handler = (event: "order.created" | "order.updated", data: Record<string, unknown>) => void;

/** Listen for live order events for a store. Returns an unsubscribe function. */
export function listen(storeSlug: string, handler: Handler): () => void {
  if (!realtimeEnabled()) return () => {};
  if (!client) client = new PusherJS(process.env.NEXT_PUBLIC_PUSHER_KEY!, { cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER! });
  const name = `store-${storeSlug}`;
  const ch = client.subscribe(name);
  const events = ["order.created", "order.updated"] as const;
  const bound = events.map((ev) => {
    const fn = (d: Record<string, unknown>) => handler(ev, d);
    ch.bind(ev, fn);
    return [ev, fn] as const;
  });
  return () => {
    bound.forEach(([ev, fn]) => ch.unbind(ev, fn));
    client?.unsubscribe(name);
  };
}

/** Show an OS notification through the service worker (works even when the tab is in the background). */
export function notify(title: string, body: string, tag: string) {
  // When this device gets Beams push notifications, they already alert it; skip the in-page duplicate.
  if (typeof Notification === "undefined" || Notification.permission !== "granted" || beamsActive()) return;
  const opts = { body, tag, icon: "/icons/icon.svg", badge: "/icons/icon.svg", data: { url: "/dashboard/kitchen" } };
  // Prefer the service worker (works with the tab in the background); fall back to a plain notification when none is registered, as in dev mode.
  (navigator.serviceWorker?.getRegistration() ?? Promise.resolve(undefined)).then((reg) => {
    if (reg) reg.showNotification(title, opts);
    else new Notification(title, opts);
  }).catch(() => { try { new Notification(title, opts); } catch { /* notifications blocked */ } });
}

export async function enableNotifications(): Promise<NotificationPermission | "unsupported"> {
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.requestPermission();
}
