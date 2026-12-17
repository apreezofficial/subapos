// Payment-first regression suite. Two ways to run it:
//   Demo backend:     npm run dev                      then  node scripts/payment-gate.test.mjs
//   Laravel backend:  (API on :8010, app started with LARAVEL_API_URL, fresh seeded DB)
//                     BASE_URL=http://localhost:3020 STAFF_EMAIL=cashier@pastapos.test OWNER_EMAIL=demo@pastapos.test node scripts/payment-gate.test.mjs
// With STAFF_EMAIL it signs in as a cashier (so manager-PIN rules are really exercised) and uses the owner for finance screens.
const B = process.env.BASE_URL ?? "http://localhost:3000";
const login = async (email) => {
  const r = await fetch(B + "/api/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: "password" }) });
  const c = (r.headers.getSetCookie?.() ?? []).find((x) => x.startsWith("pasta_token="));
  if (!c) throw new Error(`could not sign in as ${email} (status ${r.status})`);
  return c.split(";")[0];
};
const STAFF = process.env.STAFF_EMAIL ? await login(process.env.STAFF_EMAIL) : null;
const OWNER = process.env.OWNER_EMAIL ? await login(process.env.OWNER_EMAIL) : null;
const cookieFor = (p) => (p.startsWith("/api/payments") ? OWNER ?? STAFF : STAFF);
const j = async (m, p, body, h = {}) => { const ck = cookieFor(p); const r = await fetch(B + p, { method: m, headers: { "content-type": "application/json", ...(ck ? { cookie: ck } : {}), ...h }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, d: await r.json().catch(() => ({})) }; };
// Item ids differ between backends (m3 in the demo, numbers in Laravel), so look them up by name.
const menu = (await (await fetch(B + "/api/store/a-plus-restaurant")).json()).menu;
const idOf = (n) => menu.find((m) => m.name === n).id;
const ID = { m1: idOf("1/4 Fried Chicken"), m2: idOf("1/4 Grilled Chicken"), m3: idOf("Assorted Meat Noodles"), m4: idOf("Assorted Meat Jollof"), m5: idOf("Banku"), m6: idOf("Beef Waakye"), m9: idOf("Beef Stew") };
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); };
const orders = async () => (await j("GET", "/api/orders?store=a-plus-restaurant")).d.orders;
const mk = async (lines, extra = {}, headers = {}) => j("POST", "/api/checkout-intents", { storeSlug: "a-plus-restaurant", customer: { name: "Ama", phone: "0240000000" }, lines, ...extra }, headers);
const pay = (id, method = "momo") => j("POST", `/api/checkout-intents/${id}/payments`, { method });
const gw = (txn, action) => j("POST", `/api/sandbox/gateway/${txn}`, { action });
const txnOf = async (id) => (await j("GET", `/api/checkout-intents/${id}`)).d.txnId;

await j("POST", "/api/shift", { action: "close", countedMinor: 0, pin: "1234" }); // start from a closed shift
const n0 = (await orders()).length;

// PAY-01 unpaid checkout never reaches the kitchen list
let a = await mk([{ itemId: ID.m3, qty: 1 }]);
ok("create intent (GH₵160 -> 16000 pesewas)", a.s === 201 && a.d.intent.totalMinor === 16000, `total=${a.d.intent?.totalMinor}`);
ok("PAY-01 intent alone creates no order", (await orders()).length === n0);
ok("old direct order endpoint is gone (410)", (await j("POST", "/api/orders", {})).s === 410);
let p = await pay(a.d.intent.id);
ok("payment started, still no order", p.s === 201 && (await orders()).length === n0);
ok("second attempt while pending is blocked (409)", (await pay(a.d.intent.id)).s === 409);

// PAY-03 forged webhook / wrong amount
let t = await txnOf(a.d.intent.id);
let forged = await gw(t, "forged");
ok("PAY-03 forged webhook rejected (401)", forged.d.results[0].error === "invalid signature" && (await orders()).length === n0);
let w = await mk([{ itemId: ID.m3, qty: 1 }]); await pay(w.d.intent.id); let wt = await txnOf(w.d.intent.id);
let wrong = await gw(wt, "approve_wrong_amount");
ok("PAY-03 GH₵159.99 for GH₵160 is quarantined, not released", wrong.d.results[0].outcome === "quarantined" && (await orders()).length === n0, wrong.d.results[0].reason);
const ex = (await j("GET", "/api/payments")).d.exceptions;
ok("exception recorded for finance", ex.some((e) => e.type === "amount_mismatch" && !e.resolved));

// PAY-02 + PAY-04: exact payment -> exactly one order, even with duplicate/replayed webhooks
let rep = await gw(t, "replay");
const released = rep.d.results.filter((r) => r.outcome === "released").length;
ok("PAY-04 replayed + concurrent webhooks release exactly one order", released === 1 && (await orders()).length === n0 + 1, JSON.stringify(rep.d.results.map((r) => r.outcome || (r.duplicate ? "duplicate" : "?"))));
ok("PAY-02 order is paid_queued (placed) with verified payment", (await orders())[0].paymentStatus === "verified" && (await orders())[0].status === "placed");
ok("customer tracking works by checkout id", (await j("GET", `/api/track/${a.d.intent.id}`)).d.order?.status === "placed");
ok("order numbers can't be used to track (no such route)", (await j("GET", `/api/orders/ORD-098071`)).s === 404);

// decline then safe retry
let d = await mk([{ itemId: ID.m5, qty: 2 }]); await pay(d.d.intent.id); let dt = await txnOf(d.d.intent.id);
await gw(dt, "decline");
ok("declined payment releases nothing and allows a retry", (await orders()).length === n0 + 1 && (await pay(d.d.intent.id)).s === 201);
let dt2 = await txnOf(d.d.intent.id); await gw(dt2, "approve");
ok("retry succeeds -> one more order", (await orders()).length === n0 + 2);

// PAY-05 late payment (prices unchanged) still releases; idempotency key
let l = await mk([{ itemId: ID.m9, qty: 1 }]); await pay(l.d.intent.id);
let late = await gw(await txnOf(l.d.intent.id), "approve_late");
ok("late payment with unchanged prices is released", late.d.results[0].outcome === "released");
const k1 = await mk([{ itemId: ID.m5, qty: 1 }], {}, { "idempotency-key": "same-key" }); const k2 = await mk([{ itemId: ID.m5, qty: 1 }], {}, { "idempotency-key": "same-key" });
ok("idempotency-key returns the same checkout", k1.d.intent.id === k2.d.intent.id && k2.s === 200);

// a held (quarantined) checkout must not trap a retry with the same cart
const q1 = await mk([{ itemId: ID.m6, qty: 1 }], {}, { "idempotency-key": "retry-after-hold" }); await pay(q1.d.intent.id);
await gw(await txnOf(q1.d.intent.id), "approve_wrong_amount");
const q2 = await mk([{ itemId: ID.m6, qty: 1 }], {}, { "idempotency-key": "retry-after-hold" });
ok("retry after a held payment gets a fresh checkout", q2.s === 201 && q2.d.intent.id !== q1.d.intent.id && q2.d.intent.status === "awaiting_payment");

// server-side pricing: code + points; client can't change price
let c = await mk([{ itemId: ID.m3, qty: 1 }], { code: "welcome", pointsUsed: 100, rewardAmount: 99999 });
ok("WELCOME + 100 points => GH₵134.00, client price ignored", c.d.intent.totalMinor === 13400, `total=${c.d.intent.totalMinor}`);
ok("tampered table token is ignored (not a QR order)", !(await mk([{ itemId: ID.m5, qty: 1 }], { table: "4", tableToken: "forged" })).d.intent.table);

// cash rules + discount approval
let noShift = await j("POST", "/api/staff/orders", { storeSlug: "a-plus-restaurant", kind: "takeaway", method: "cash", lines: [{ itemId: ID.m5, qty: 1 }] });
ok("cash needs an open shift (409)", noShift.s === 409 && noShift.d.code === "NO_SHIFT");
ok("open shift", (await j("POST", "/api/shift", { action: "open", floatMinor: 10000 })).s === 201);
const big = { storeSlug: "a-plus-restaurant", kind: "dine_in", table: "3", method: "cash", lines: [{ itemId: ID.m1, qty: 1 }, { itemId: ID.m3, qty: 1 }], discount: { type: "percent", value: 25, reason: "Regular guest" } };
ok("25% discount without approval is refused (403)", (await j("POST", "/api/staff/orders", big)).s === 403);
let cash = await j("POST", "/api/staff/orders", { ...big, discount: { ...big.discount, pin: "1234" } });
ok("manager-approved discount works and total = 75% of GH₵240", cash.s === 201 && cash.d.order.totalMinor === 18000, `total=${cash.d.order?.totalMinor}`);
ok("cash order is paid immediately", cash.d.order?.payment === "cash" && cash.d.order?.paymentStatus === "verified");

// PICK / KIT stations
const o = cash.d.order;
ok("order split into station tickets (grill + wok)", o.tickets.map((x) => x.station).sort().join() === "grill,wok");
await j("PATCH", `/api/orders/${o.id}/tickets/grill`); await j("PATCH", `/api/orders/${o.id}/tickets/grill`);
let mid = (await orders()).find((x) => x.id === o.id);
ok("partial readiness does not mark the whole order ready", mid.status === "preparing");
await j("PATCH", `/api/orders/${o.id}/tickets/wok`); await j("PATCH", `/api/orders/${o.id}/tickets/wok`);
mid = (await orders()).find((x) => x.id === o.id);
ok("order is ready only when all stations are ready", mid.status === "ready");
ok("wrong collection code rejected", (await j("POST", `/api/orders/${o.id}/handover`, { code: "0000" })).s === 403);
ok("right code hands over", (await j("POST", `/api/orders/${o.id}/handover`, { code: mid.collectionCode })).s === 200);
ok("duplicate handover prevented (409)", (await j("POST", `/api/orders/${o.id}/handover`, { code: mid.collectionCode })).s === 409);
const ns = (await j("GET", "/api/public/now-serving?store=a-plus-restaurant")).d;
ok("now-serving exposes only numbers", Object.keys(ns).sort().join() === "preparing,ready" && [...ns.ready, ...ns.preparing].every((x) => typeof x === "string"));

// refunds
ok("refund without manager approval refused", (await j("POST", `/api/orders/${o.id}/refund`, { reason: "x" })).s === 403);
ok("refund cannot exceed paid amount", (await j("POST", `/api/orders/${o.id}/refund`, { pin: "1234", reason: "cold", amountMinor: 99999 })).s === 400);
let rf = await j("POST", `/api/orders/${o.id}/refund`, { pin: "1234", reason: "Cold food", amountMinor: 5000 });
ok("partial refund keeps original payment + credit note", rf.s === 200 && rf.d.order.paymentStatus === "partially_refunded" && rf.d.refund.creditNote.startsWith("CN-"));
ok("over-refund after partial is capped", (await j("POST", `/api/orders/${o.id}/refund`, { pin: "1234", reason: "again", amountMinor: 13001 })).s === 400);

// tables + concurrency
const tables = (await j("GET", "/api/tables")).d.tables; const t3 = tables.find((x) => x.label === "3");
ok("dine-in order marked table 3 occupied/cleaning", ["occupied", "cleaning"].includes(t3.state));
const t5 = tables.find((x) => x.label === "5");
ok("table change succeeds with current version", (await j("PATCH", `/api/tables/${t5.id}`, { state: "reserved", expectedVersion: t5.version })).s === 200);
ok("stale table change is refused (409)", (await j("PATCH", `/api/tables/${t5.id}`, { state: "occupied", expectedVersion: t5.version })).s === 409);

// X-report is non-closing
const x1 = (await j("GET", "/api/reports/x")).d, x2 = (await j("GET", "/api/reports/x")).d;
ok("X-report reconciles and does not close the shift", x1.transactions >= 1 && x1.drawer && (await j("GET", "/api/shift")).d.shift && x1.netMinor === x2.netMinor, `net=${x1.netMinor} expectedDrawer=${x1.drawer?.expectedMinor}`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
