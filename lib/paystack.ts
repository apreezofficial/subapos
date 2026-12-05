// Paystack REST client + webhook signature checks (server only). Amounts are in pesewas, the subunit of GHS.
import crypto from "node:crypto";

export class PaystackError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

const base = () => (process.env.PAYSTACK_BASE_URL ?? "https://api.paystack.co").replace(/\/$/, "");
const secret = () => process.env.PAYSTACK_SECRET_KEY ?? "";

/** Paystack is the provider whenever a secret key is configured. Otherwise the local sandbox provider is used. */
export const paystackEnabled = () => secret() !== "";

async function call(path: string, init: { method: "GET" | "POST"; body?: unknown }, accept409 = false): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(`${base()}${path}`, {
      method: init.method,
      headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json", Accept: "application/json" },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
  } catch (e) {
    throw new PaystackError(`Could not reach Paystack: ${e instanceof Error ? e.message : "network error"}`);
  }
  const json = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: Record<string, unknown> };
  if (accept409 && res.status === 409) return { status: "pending", duplicate: true };
  // json.status says whether the API call worked. The transaction's own status is data.status.
  if (!res.ok || json.status !== true) throw new PaystackError(json.message ?? "Paystack request failed", res.status);
  return json.data ?? {};
}

export const initialize = (p: { email: string; amountMinor: number; currency: string; reference: string; channels: string[]; callbackUrl: string; metadata: Record<string, unknown> }) =>
  call("/transaction/initialize", {
    method: "POST",
    body: { email: p.email, amount: String(p.amountMinor), currency: p.currency, reference: p.reference, channels: p.channels, callback_url: p.callbackUrl, metadata: JSON.stringify(p.metadata) },
  });

/** data.status is success, failed, abandoned, ongoing, pending, processing, queued or reversed. */
export const verify = (reference: string) => call(`/transaction/verify/${encodeURIComponent(reference)}`, { method: "GET" });

/** Starts a refund (it begins as "pending"). The unique reference makes a retry safe: a duplicate is a 409. */
export const refund = (p: { transaction: string; amountMinor: number; reference: string; merchantNote?: string }) =>
  call("/refund", { method: "POST", body: { transaction: p.transaction, amount: p.amountMinor, reference: p.reference, merchant_note: p.merchantNote } }, true);

/* ---------- webhook signatures ---------- */
const eq = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Legacy: x-paystack-signature = HMAC-SHA512 of the raw body with the secret key. */
export const validLegacy = (raw: string, header: string, key: string) => eq(crypto.createHmac("sha512", key).update(raw).digest("hex"), header.toLowerCase());

/** Newer: "Paystack-Signature: t=...,v1=<kid>:<hex>" = HMAC-SHA512 of "t.rawBody" with the whsec_ secret, inside a 300s window. */
export function validTimestamped(raw: string, header: string, whsec: string, now = Math.floor(Date.now() / 1000), tolerance = 300) {
  let t: number | null = null;
  const sigs: string[] = [];
  for (const part of header.split(",").map((p) => p.trim())) {
    if (part.startsWith("t=")) {
      if (t !== null || !/^\d+$/.test(part.slice(2))) return false;
      t = Number(part.slice(2));
    } else if (part.startsWith("v1=") && part.includes(":")) sigs.push(part.slice(3).split(":").slice(1).join(":"));
  }
  if (t === null || !sigs.length || Math.abs(now - t) > tolerance) return false;
  const expected = crypto.createHmac("sha512", whsec).update(`${t}.${raw}`).digest("hex");
  return sigs.some((s) => eq(expected, s.toLowerCase()));
}

export const PAYSTACK_IPS = ["52.31.139.75", "52.49.173.169", "52.214.14.220"];
