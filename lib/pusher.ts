// Server-side Pusher trigger. Does nothing until PUSHER_* keys are set, so the app runs without it.
import Pusher from "pusher";
import { pushToStore } from "./beams-server";

const appId = process.env.PUSHER_APP_ID;
const key = process.env.PUSHER_KEY ?? process.env.NEXT_PUBLIC_PUSHER_KEY;
const secret = process.env.PUSHER_SECRET;
const cluster = process.env.PUSHER_CLUSTER ?? process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

const server = appId && key && secret && cluster ? new Pusher({ appId, key, secret, cluster, useTLS: true }) : null;

export const realtimeOn = () => !!server;

/** Announce an order event to every open dashboard for a store. Failures never block the order. */
export async function announce(storeSlug: string, event: "order.created" | "order.updated", data: Record<string, unknown>) {
  if (server) {
    try {
      await server.trigger(`store-${storeSlug}`, event, data);
    } catch (err) {
      console.error("pusher trigger failed", err);
    }
  }
  // Push notification for phones with the app closed: online and table orders, and orders that become ready.
  const tag = String(data.tag ?? "");
  if (event === "order.created" && (data.source === "online" || data.source === "qr")) {
    const who = (data.customer as { name?: string } | undefined)?.name || "A customer";
    await pushToStore(storeSlug, data.source === "qr" ? "New table order" : "New online order", `#${tag} · ${who} · GH₵${Number(data.total).toFixed(2)}`, "/dashboard/kitchen");
  }
  if (event === "order.updated" && data.status === "ready") await pushToStore(storeSlug, "Order ready", `#${tag} is ready to call out`, "/dashboard/pickup");
}
