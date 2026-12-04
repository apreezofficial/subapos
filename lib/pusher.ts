// Server-side Pusher trigger. Does nothing until PUSHER_* keys are set, so the app runs without it.
import Pusher from "pusher";

const appId = process.env.PUSHER_APP_ID;
const key = process.env.PUSHER_KEY ?? process.env.NEXT_PUBLIC_PUSHER_KEY;
const secret = process.env.PUSHER_SECRET;
const cluster = process.env.PUSHER_CLUSTER ?? process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

const server = appId && key && secret && cluster ? new Pusher({ appId, key, secret, cluster, useTLS: true }) : null;

export const realtimeOn = () => !!server;

/** Announce an order event to every open dashboard for a store. Failures never block the order. */
export async function announce(storeSlug: string, event: "order.created" | "order.updated", data: Record<string, unknown>) {
  if (!server) return;
  try {
    await server.trigger(`store-${storeSlug}`, event, data);
  } catch (err) {
    console.error("pusher trigger failed", err);
  }
}
