// End-to-end test of the Paystack integration against a FAKE Paystack API (no keys, no network, no money).
// Build first:  npm run build && node scripts/paystack-flow.test.mjs
import crypto from "node:crypto";
import http from "node:http";
import { spawn } from "node:child_process";

const SK = "sk_test_fake_secret";
const WHSEC = "whsec_fake_signing";
const NEXT_PORT = 3010;
const B = `http://localhost:${NEXT_PORT}`;

/* ---------------- fake Paystack ---------------- */
const txns = new Map(); const log = []; const mode = { verifyDown: false, refundFail: false, initFail: false };
const fake = http.createServer(async (req, res) => {
  let body = ""; for await (const c of req) body += c;
  const url = new URL(req.url, "http://x"); const json = (code, o) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  const input = body ? JSON.parse(body) : {};
  if (url.pathname.startsWith("/__")) { // test controls
    if (url.pathname === "/__mode") Object.assign(mode, input);
    if (url.pathname === "/__set") Object.assign(txns.get(input.reference) ?? {}, input.patch);
    if (url.pathname === "/__log") return json(200, log);
    return json(200, { ok: true });
  }
  log.push({ method: req.method, path: url.pathname, auth: req.headers.authorization, body: input });
  if (req.headers.authorization !== `Bearer ${SK}`) return json(401, { status: false, message: "Invalid key" });
  if (url.pathname === "/transaction/initialize") {
    if (mode.initFail) return json(400, { status: false, message: "Invalid email" });
    txns.set(input.reference, { id: 4000000000 + txns.size, reference: input.reference, status: "abandoned", amount: Number(input.amount), currency: input.currency, metadata: JSON.parse(input.metadata) });
    return json(200, { status: true, message: "Authorization URL created", data: { authorization_url: `http://fake-paystack.test/checkout/${input.reference}`, access_code: "ac", reference: input.reference } });
  }
  if (url.pathname.startsWith("/transaction/verify/")) {
    if (mode.verifyDown) return json(500, { status: false, message: "down" });
    const t = txns.get(decodeURIComponent(url.pathname.split("/").pop()));
    return t ? json(200, { status: true, message: "Verification successful", data: t }) : json(400, { status: false, message: "Transaction reference not found" });
  }
  if (url.pathname === "/refund") return mode.refundFail ? json(400, { status: false, message: "Insufficient balance" }) : json(200, { status: true, message: "Refund has been queued for processing", data: { status: "pending", amount: input.amount } });
  json(404, { status: false });
});
await new Promise((r) => fake.listen(0, "127.0.0.1", r));
const FAKE = `http://127.0.0.1:${fake.address().port}`;
const ctl = (p, o) => fetch(FAKE + p, { method: "POST", body: JSON.stringify(o ?? {}) });
const pay = (ref, patch) => ctl("/__set", { reference: ref, patch });

/* ---------------- the app, in production mode, pointed at the fake ---------------- */
const app = spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", String(NEXT_PORT)], {
  env: { ...process.env, PAYSTACK_SECRET_KEY: SK, PAYSTACK_WEBHOOK_SECRET: WHSEC, PAYSTACK_BASE_URL: FAKE, APP_URL: B, NODE_ENV: "production" }, stdio: "ignore",
});
const cleanup = () => { app.kill(); fake.close(); };
process.on("exit", cleanup);
for (let i = 0; i < 40; i++) { try { if ((await fetch(B + "/api/orders")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }

/* ---------------- helpers ---------------- */
const j = async (m, p, body, h = {}) => { const r = await fetch(B + p, { method: m, headers: { "content-type": "application/json", ...h }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, d: await r.json().catch(() => ({})) }; };
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); };
const orders = async () => (await j("GET", "/api/orders?store=a-plus-restaurant")).d.orders;
const mk = (lines, extra = {}) => j("POST", "/api/checkout-intents", { storeSlug: "a-plus-restaurant", customer: { name: "Ama", phone: "0240000000" }, lines, ...extra });
const start = async (lines = [{ itemId: "m5", qty: 1 }], method = "momo", extra = {}) => {
  const i = await mk(lines, extra); const p = await j("POST", `/api/checkout-intents/${i.d.intent.id}/payments`, { method });
  const ref = p.d.attempt?.checkoutUrl?.split("/").pop(); return { id: i.d.intent.id, ref, p, total: i.d.intent.totalMinor };
};
const legacySig = (raw) => crypto.createHmac("sha512", SK).update(raw).digest("hex");
const hook = (ref, headers, raw) => { raw ??= JSON.stringify({ event: "charge.success", data: { id: 99, reference: ref, status: "success", amount: 99999999, currency: "GHS" } }); return fetch(B + "/api/webhooks/payments/paystack", { method: "POST", headers: { "content-type": "application/json", ...(headers ?? { "x-paystack-signature": legacySig(raw) }) }, body: raw }).then(async (r) => ({ s: r.status, d: await r.json().catch(() => ({})) })); };
const verifies = async () => (await (await fetch(FAKE + "/__log", { method: "POST" })).json()).filter((l) => l.path.startsWith("/transaction/verify/")).length;

const n0 = (await orders()).length;

// 1. starting a payment calls Paystack correctly
const a = await start([{ itemId: "m3", qty: 1 }]);
const init = (await (await fetch(FAKE + "/__log", { method: "POST" })).json()).find((l) => l.path === "/transaction/initialize");
ok("payment starts a Paystack hosted checkout", a.p.s === 201 && a.p.d.attempt.provider === "paystack" && a.p.d.attempt.checkoutUrl?.includes("fake-paystack.test/checkout/PS-"));
ok("initialize: amount in pesewas, GHS, mobile_money, callback, reference", init.body.amount === "16000" && init.body.currency === "GHS" && init.body.channels[0] === "mobile_money" && init.body.callback_url === `${B}/s/a-plus-restaurant/pay/${a.id}` && /^PS-[A-Z0-9]+$/.test(init.body.reference));
ok("initialize: uses the secret key and a placeholder email", init.auth === `Bearer ${SK}` && /@customers\.invalid$/.test(init.body.email) && JSON.parse(init.body.metadata).intent_reference.startsWith("PP-"));
ok("no order exists yet", (await orders()).length === n0);
ok("a second payment while one is open is blocked (409)", (await j("POST", `/api/checkout-intents/${a.id}/payments`, { method: "card" })).s === 409);

// 2. polling an unpaid (abandoned) checkout verifies with Paystack and changes nothing
const st = await j("GET", `/api/checkout-intents/${a.id}`);
ok("polling a customer who hasn't paid stays pending, no order", st.d.intent.status === "pending" && (await orders()).length === n0 && st.d.attempt.checkoutUrl);

// 3. webhook authentication
const v0 = await verifies();
ok("bad signature rejected (401), no Paystack call", (await hook(a.ref, { "x-paystack-signature": "0".repeat(128) })).s === 401 && (await verifies()) === v0);
ok("missing signature rejected (401)", (await hook(a.ref, {})).s === 401);
ok("tampered body fails the signature", (await hook(a.ref, { "x-paystack-signature": legacySig("{}") })).s === 401);
ok("other events are acknowledged and ignored", (await hook(a.ref, undefined, JSON.stringify({ event: "charge.failed", data: { reference: a.ref } }))).d.ignored === "charge.failed");

// 4. the webhook body can't override Paystack's own record
await pay(a.ref, { status: "success", amount: 1 });
const lie = await hook(a.ref);
ok("body claims GH₵999999 but Paystack says GH₵0.01 -> held, not released", lie.d.outcome === "quarantined" && (await orders()).length === n0, lie.d.reason);

// 5. correct payment + five simultaneous deliveries -> exactly one order
const b = await start([{ itemId: "m5", qty: 2 }]);
await pay(b.ref, { status: "success" });
const burst = await Promise.all([1, 2, 3, 4, 5].map(() => hook(b.ref)));
const releasedCount = burst.filter((r) => r.d.outcome === "released").length;
ok("five simultaneous webhooks release exactly one order", releasedCount === 1 && (await orders()).length === n0 + 1, burst.map((r) => r.d.outcome).join(","));
const created = (await orders()).find((o) => o.intentId === b.id);
ok("order is paid by Paystack, verified, exact amount", created.payment === "momo" && created.paymentStatus === "verified" && created.totalMinor === 8000);
ok("customer can track it by the private checkout id", (await j("GET", `/api/track/${b.id}`)).d.order?.status === "placed");

// 6. the customer returns before any webhook: the poll verifies
const c = await start([{ itemId: "m9", qty: 1 }]);
await pay(c.ref, { status: "success" });
const back = await j("GET", `/api/checkout-intents/${c.id}`);
ok("returning from Paystack confirms immediately (no webhook needed)", back.d.intent.status === "paid" && (await orders()).length === n0 + 2);

// 7. Paystack unreachable: never release, then recover on redelivery
const d = await start([{ itemId: "m5", qty: 1 }]);
await pay(d.ref, { status: "success" });
await ctl("/__mode", { verifyDown: true });
const down = await hook(d.ref);
ok("Paystack down -> webhook answers 503 so Paystack retries, nothing released", down.s === 503 && down.d.reason === "provider unreachable" && (await orders()).length === n0 + 2);
await ctl("/__mode", { verifyDown: false });
ok("redelivery after recovery releases the order", (await hook(d.ref)).d.outcome === "released" && (await orders()).length === n0 + 3);

// 8. failed payment frees the checkout; an unfinished one answers 503
const e = await start([{ itemId: "m5", qty: 1 }]);
await pay(e.ref, { status: "ongoing" });
ok("an unfinished payment answers 503 (retry), no order", (await hook(e.ref)).s === 503 && (await orders()).length === n0 + 3);
await pay(e.ref, { status: "failed" });
await new Promise((r) => setTimeout(r, 4300)); // the status poll re-checks Paystack at most every 4 seconds
const failed = await j("GET", `/api/checkout-intents/${e.id}`);
ok("failed payment returns the checkout to awaiting payment", failed.d.intent.status === "awaiting_payment" && failed.d.attempt.status === "failed");
ok("and a retry starts a new Paystack checkout", (await j("POST", `/api/checkout-intents/${e.id}/payments`, { method: "card" })).s === 201);

// 9. timestamped signature (whsec_)
const f = await start([{ itemId: "m5", qty: 1 }], "card"); await pay(f.ref, { status: "success" });
const raw = JSON.stringify({ event: "charge.success", data: { id: 7, reference: f.ref } });
const ts = (t, secret = WHSEC) => ({ "paystack-signature": `t=${t},v1=whk_1:${crypto.createHmac("sha512", secret).update(`${t}.${raw}`).digest("hex")}` });
const now = Math.floor(Date.now() / 1000);
ok("stale timestamped signature rejected (replay)", (await hook(f.ref, ts(now - 400), raw)).s === 401);
ok("wrong signing secret rejected", (await hook(f.ref, ts(now, "whsec_other"), raw)).s === 401);
ok("a bad timestamped header doesn't fall back to a valid legacy one", (await hook(f.ref, { ...ts(now, "whsec_other"), "x-paystack-signature": legacySig(raw) }, raw)).s === 401);
ok("valid timestamped signature releases the order", (await hook(f.ref, ts(now), raw)).d.outcome === "released");

// 10. refunds go through Paystack and roll back if it rejects them
const g = (await orders()).find((o) => o.intentId === b.id);
const bad = (await ctl("/__mode", { refundFail: true }), await j("POST", `/api/orders/${g.id}/refund`, { pin: "1234", reason: "Cold", amountMinor: 3000 }));
ok("Paystack rejects the refund -> 502 and nothing changes", bad.s === 502 && (await orders()).find((o) => o.id === g.id).refundedMinor === 0);
await ctl("/__mode", { refundFail: false });
const good = await j("POST", `/api/orders/${g.id}/refund`, { pin: "1234", reason: "Cold", amountMinor: 3000 });
const rlog = (await (await fetch(FAKE + "/__log", { method: "POST" })).json()).filter((l) => l.path === "/refund").pop();
ok("refund is sent to Paystack against the right transaction", good.s === 200 && rlog.body.transaction === b.ref && rlog.body.amount === 3000 && rlog.body.merchant_note === "Cold" && /^CN_\d{4}_/.test(rlog.body.reference));
ok("refund keeps the ledger and records Paystack's status", good.d.refund.providerStatus === "pending" && good.d.order.paymentStatus === "partially_refunded");

// 11. staff terminal + sandbox is off
const staff = await j("POST", "/api/staff/orders", { storeSlug: "a-plus-restaurant", kind: "takeaway", method: "momo", lines: [{ itemId: "m5", qty: 1 }] });
const sp = await j("POST", `/api/checkout-intents/${staff.d.intent.id}/payments`, { method: "momo" });
ok("terminal mobile money gets a Paystack link to show as a QR", staff.s === 201 && sp.d.attempt.checkoutUrl?.includes("fake-paystack.test"));
ok("sandbox gateway and mock webhook are off with Paystack", (await j("POST", "/api/sandbox/gateway/TX-1", { action: "approve" })).s === 404 && (await j("POST", "/api/webhooks/payments/mock", {})).s === 404);

console.log(`\n${pass} passed, ${fail} failed`);
cleanup();
process.exit(fail ? 1 : 0);
