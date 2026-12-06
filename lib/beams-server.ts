// Pusher Beams (push notifications to phones and browsers when the app is closed). REST only, no server SDK needed.
import crypto from "node:crypto";

const instanceId = () => process.env.BEAMS_INSTANCE_ID ?? process.env.NEXT_PUBLIC_BEAMS_INSTANCE_ID ?? "";
const secretKey = () => process.env.BEAMS_SECRET_KEY ?? "";

export const beamsOn = () => !!instanceId() && !!secretKey();

/** Every staff device of a store signs in to Beams as this user. Must match the Laravel notifier. */
export const beamsUser = (slug: string) => `store-${slug}`;

const b64 = (o: object | Buffer) => Buffer.from(o instanceof Buffer ? o : JSON.stringify(o)).toString("base64url");

/** Beams "authenticated user" token: a short-lived HS256 JWT proving this device may receive that user's pushes. */
export function beamsToken(userId: string) {
  const head = b64({ alg: "HS256", typ: "JWT" });
  const body = b64({ sub: userId, iss: `https://${instanceId()}.pushnotifications.pusher.com`, exp: Math.floor(Date.now() / 1000) + 24 * 60 * 60 });
  const sig = b64(crypto.createHmac("sha256", secretKey()).update(`${head}.${body}`).digest());
  return `${head}.${body}.${sig}`;
}

/** Send a push to every signed-in device of a store. Never throws: a push outage must not block an order. */
export async function pushToStore(slug: string, title: string, body: string, deepLink: string) {
  if (!beamsOn()) return;
  try {
    const id = instanceId();
    const res = await fetch(`https://${id}.pushnotifications.pusher.com/publish_api/v1/instances/${id}/publishes/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secretKey()}` },
      body: JSON.stringify({ users: [beamsUser(slug)], web: { notification: { title, body, deep_link: deepLink } } }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) console.error("beams publish failed", res.status);
  } catch (err) {
    console.error("beams publish failed", err);
  }
}
