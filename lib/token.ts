// Server-only signing helpers (HMAC). Secrets come from the environment; the defaults below are for local demos only.
import crypto from "node:crypto";

const SIGNING_SECRET = process.env.APP_SIGNING_SECRET ?? "dev-only-signing-secret-change-me";
const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET ?? "dev-only-webhook-secret-change-me";

const hmac = (secret: string, data: string) => crypto.createHmac("sha256", secret).update(data).digest("hex");
function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Opaque, signed token for a table QR. The customer cannot choose another branch or table without the secret. */
export const signTable = (slug: string, table: string) => hmac(SIGNING_SECRET, `table:${slug}:${table}`).slice(0, 20);
export const verifyTable = (slug: string, table: string, token: string) => !!token && safeEqual(signTable(slug, table), token);

export type RewardClaim = { slug: string; kind: string; value: number; nonce: string; exp: number };
export function signReward(c: RewardClaim) {
  const body = Buffer.from(JSON.stringify(c)).toString("base64url");
  return `${body}.${hmac(SIGNING_SECRET, `reward:${body}`).slice(0, 24)}`;
}
export function verifyReward(token: string): RewardClaim | null {
  const [body, sig] = token.split(".");
  if (!body || !sig || !safeEqual(hmac(SIGNING_SECRET, `reward:${body}`).slice(0, 24), sig)) return null;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString()) as RewardClaim;
    return c.exp > Date.now() ? c : null;
  } catch {
    return null;
  }
}

/** Payment webhook signature (what the provider would send in a header). */
export const signWebhook = (raw: string) => hmac(WEBHOOK_SECRET, raw);
export const verifyWebhook = (raw: string, sig: string | null) => !!sig && safeEqual(signWebhook(raw), sig);

/** Manager approval for discounts above the limit and for refunds. Demo PIN unless MANAGER_PIN is set. */
export const verifyManagerPin = (pin: unknown) => typeof pin === "string" && safeEqual(pin, process.env.MANAGER_PIN ?? "1234");
