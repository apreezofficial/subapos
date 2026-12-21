/* eslint-disable @typescript-eslint/no-explicit-any -- Laravel's JSON is mapped field by field below */
// Backend adapter. With LARAVEL_API_URL set, the Next /api routes forward to the Laravel API and translate its snake_case JSON
// into the shapes the UI already uses. Unset, the in-memory demo backend runs exactly as before (see lib/db.ts, lib/commerce.ts).
// The Laravel token lives in an httpOnly cookie, so browser JavaScript never sees it.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SPIN_PRIZES } from "./db";

export const TOKEN_COOKIE = "pasta_token";
export const laravelUrl = () => (process.env.LARAVEL_API_URL ?? "").replace(/\/$/, "");
export const laravelOn = () => laravelUrl() !== "";

export type LvRes = { status: number; data: any };

export async function lv(path: string, o: { method?: string; body?: unknown; raw?: string; token?: string; headers?: Record<string, string> } = {}): Promise<LvRes> {
  try {
    const hasBody = o.body !== undefined || o.raw !== undefined;
    const res = await fetch(`${laravelUrl()}/api${path}`, {
      method: o.method ?? (hasBody ? "POST" : "GET"),
      headers: { Accept: "application/json", ...(hasBody ? { "Content-Type": "application/json" } : {}), ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}), ...o.headers },
      body: o.raw !== undefined ? o.raw : o.body !== undefined ? JSON.stringify(o.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  } catch {
    return { status: 503, data: { message: "The server is not reachable right now. Try again." } };
  }
}

export const getToken = async () => (await cookies()).get(TOKEN_COOKIE)?.value;

/** A call made as the signed-in staff member. Without a session it is a 401, not a request to Laravel. */
export async function auth(path: string, o: Parameters<typeof lv>[1] = {}): Promise<LvRes> {
  const token = await getToken();
  if (!token) return { status: 401, data: { message: "Sign in to continue.", code: "UNAUTHENTICATED" } };
  return lv(path, { ...o, token });
}

/** Turns a manager's PIN into a short-lived, single-use approval token (null if the PIN is wrong or unset). */
export async function approval(pin: unknown): Promise<string | null> {
  const r = await auth("/dashboard/approvals", { method: "POST", body: { pin: String(pin ?? "") } });
  return r.status === 200 && r.data.token ? String(r.data.token) : null;
}
const NEEDS_APPROVAL = (error = "Manager approval required.") => NextResponse.json({ error, code: "NEEDS_APPROVAL" }, { status: 403 });

export const message = (d: any): string => {
  if (d?.errors) { const first = Object.values(d.errors)[0] as string[] | string; return Array.isArray(first) ? first[0] : String(first); }
  return d?.message ?? "Something went wrong.";
};
/** Laravel's 422 (validation) is a plain 400 to the UI. */
export function fail(r: LvRes, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: message(r.data), ...extra }, { status: r.status === 422 ? 400 : r.status });
}
const json = (o: unknown, status = 200) => NextResponse.json(o, { status });

/* ---------------- mapping helpers ---------------- */
const ms = (iso?: string | null) => (iso ? Date.parse(iso) : undefined);
export const orderCode = (id: number | string) => `ORD-${String(id).padStart(6, "0")}`;
/** Order codes are ORD-<id padded>, so the numeric database id can be read back from the code. */
const orderId = (code: string) => Number(code.replace(/^ORD-0*/, "")) || 0;

export function mapOrder(o: any, slug = "") {
  return {
    id: o.code, tag: o.tag ?? String(o.code).slice(-3), collectionCode: o.collection_code ?? "", storeSlug: slug, intentId: String(o.checkout_intent_id ?? ""),
    channel: o.channel === "in_store" ? "pos" : o.channel === "qr" ? "qr" : "online", table: o.table_label ?? undefined,
    customer: { name: o.customer_name, phone: o.customer_phone ?? "in-store" }, fulfilment: o.fulfilment === "delivery" ? "delivery" : "pickup",
    payment: o.payment_method, paymentStatus: o.payment_status, note: o.note ?? "",
    lines: (o.items ?? []).map((i: any) => ({ itemId: String(i.product_id), name: i.name, price: Number(i.unit_price), qty: i.quantity })),
    subtotal: Number(o.subtotal), pointsUsed: o.points_used ?? 0, discount: Number(o.discount_total ?? 0), total: Number(o.total), totalMinor: o.total_minor ?? 0, refundedMinor: o.refunded_minor ?? 0,
    status: o.status,
    tickets: (o.tickets ?? []).map((t: any) => ({ station: t.station, status: t.status, lines: t.lines ?? [], startedAt: ms(t.started_at), readyAt: ms(t.ready_at) })),
    createdAt: ms(o.created_at) ?? Date.now(), paidAt: ms(o.paid_at) ?? ms(o.created_at) ?? Date.now(),
    handover: o.handed_over_at ? { at: ms(o.handed_over_at), by: "Staff" } : undefined,
  };
}
const mapMoves = (m: any[] = []) => m.map((x) => ({ type: x.type, amountMinor: x.amount_minor, reason: x.reason, at: ms(x.created_at) }));
const mapShift = (s: any) => ({
  id: `SH-${s.id}`, openedAt: ms(s.opened_at), closedAt: ms(s.closed_at), floatMinor: s.float_minor, cashSalesMinor: s.cash_sales_minor ?? 0,
  expectedMinor: s.expected_minor, moves: mapMoves(s.movements), countedMinor: s.counted_minor ?? undefined, varianceMinor: s.variance_minor ?? undefined,
});
const mapTable = (t: any) => ({ id: String(t.id), label: t.label, zone: t.zone, capacity: t.capacity, state: t.state, version: t.version, x: t.x ?? undefined, y: t.y ?? undefined, w: t.w ?? 100, h: t.h ?? 100, shape: (t.shape ?? "square") as "square" | "round" | "wide" });
const mapRefund = (r: any, orderCodeStr: string) => ({ id: `RF-${r.id}`, creditNote: r.credit_note, orderId: orderCodeStr, amountMinor: r.amount_minor, reason: r.reason, by: "Manager", at: ms(r.created_at), status: "confirmed", providerStatus: r.provider_status ?? undefined });
const intentSummary = (i: any) => ({ id: i.public_id, ref: i.reference, status: i.status, totalMinor: i.total_minor, currency: i.currency, expiresAt: ms(i.expires_at), table: i.table_label ?? undefined });

/* ---------------- public storefront ---------------- */
/** Store + menu in the shapes the UI uses, or null if there is no such published store. */
export async function lvStoreData(slug: string) {
  const r = await lv(`/stores/${encodeURIComponent(slug)}`);
  if (r.status !== 200) return null;
  const cats = new Map<number, string>((r.data.categories ?? []).map((c: any) => [c.id, c.name]));
  const item = (p: any, extra = false) => ({ id: String(p.id), name: p.name, soldOut: !!p.sold_out, price: Number(p.price), category: extra ? "Extras" : cats.get(p.category_id) ?? "Menu", image: p.image_url ?? "", description: p.description ?? "", barcode: p.barcode ?? undefined, station: p.station ?? undefined });
  const s = r.data.store;
  return {
    store: { slug: s.slug as string, name: s.name as string, logo: (s.logo_url ?? "") as string, headerImage: (s.header_image_url ?? "") as string, primaryColor: (s.primary_color ?? "#0c513f") as string, headingFont: (s.heading_font ?? "sans") as "sans" | "serif" | "mono", type: s.type as "restaurant" | "retail" | "cafe", acceptingOrders: s.accepting_orders !== false, orderingMessage: (s.ordering_message ?? "") as string, prepMinutes: Number(s.prep_minutes) || undefined, reservationsEnabled: !!s.reservations_enabled, spinEnabled: !!s.spin_enabled, about: s.about ?? undefined, highlights: s.highlights ?? [], address: s.address ?? undefined, mapLink: s.map_link ?? undefined, visitNote: s.visit_note ?? undefined, gameTitle: s.game_title ?? undefined, gameText: s.game_text ?? undefined, gameSound: s.game_sound !== false, phone: s.phone ?? undefined, city: s.city ?? undefined },
    menu: [...(r.data.products ?? []).map((p: any) => item(p)), ...(r.data.extras ?? []).map((p: any) => item(p, true))],
  };
}

export async function lvStoreGet(slug: string) {
  const d = await lvStoreData(slug);
  return d ? json(d) : json({ error: "Store not found" }, 404);
}

export async function lvTableValid(slug: string, table: string, t: string) {
  const r = await lv(`/stores/${encodeURIComponent(slug)}/table-token/verify?table=${encodeURIComponent(table)}&t=${encodeURIComponent(t)}`);
  return r.data.valid === true;
}

export async function lvStorePut(body: any) {
  const map: Record<string, string> = { name: "name", type: "type", logo: "logo_url", headerImage: "header_image_url", primaryColor: "primary_color", headingFont: "heading_font" };
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(map)) if (k in body) out[v] = body[k] === "" ? null : body[k];
  const r = await auth("/dashboard/storefront", { method: "PUT", body: out });
  if (r.status !== 200) return fail(r);
  const b = r.data.business, s = r.data.storefront ?? {};
  return json({ store: { slug: b.slug, name: b.name, logo: s.logo_url ?? "", headerImage: s.header_image_url ?? "", primaryColor: s.primary_color, headingFont: s.heading_font, type: b.type } });
}

export async function lvNowServing(slug: string) {
  const r = await lv(`/stores/${encodeURIComponent(slug)}/now-serving`);
  return r.status === 200 ? json({ ready: r.data.ready ?? [], preparing: r.data.preparing ?? [] }) : fail(r);
}

export async function lvSpin(slug: string) {
  const r = await lv(`/stores/${encodeURIComponent(slug)}/spin`, { method: "POST" });
  if (r.status !== 200) return fail(r);
  const p = r.data.prize;
  const index = Math.max(0, SPIN_PRIZES.findIndex((x) => x.label === p.label)); // the wheel graphic is a fixed set of four segments
  return json({ index, prize: { label: p.label, kind: p.kind, value: p.value ?? undefined }, rewardToken: r.data.reward_token ?? undefined });
}

export async function lvQrVerify(slug: string, table: string, t: string) {
  const r = await lv(`/stores/${encodeURIComponent(slug)}/table-token/verify?table=${encodeURIComponent(table)}&t=${encodeURIComponent(t)}`);
  return json({ valid: r.data.valid === true });
}
export async function lvQrToken(tables: number) {
  const r = await auth(`/dashboard/qr-tokens?tables=${tables}`);
  return r.status === 200 ? json({ tokens: r.data.tokens }) : fail(r);
}

/* ---------------- checkout and payment ---------------- */
export async function lvCreateIntent(b: any, idempotencyKey: string | null) {
  const body = {
    customer_name: b.customer?.name, customer_phone: b.customer?.phone, customer_email: b.email || undefined, fulfilment: b.fulfilment, note: b.note || undefined,
    table_label: b.table || undefined, table_token: b.tableToken || undefined, discount_code: b.code || undefined, points_used: b.pointsUsed || undefined, reward_token: b.rewardToken || undefined,
    items: (b.lines ?? []).map((l: any) => ({ product_id: Number(l.itemId), quantity: l.qty })),
  };
  const r = await lv(`/stores/${encodeURIComponent(String(b.storeSlug ?? ""))}/checkouts`, { body, headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {} });
  if (r.status !== 200 && r.status !== 201) return fail(r);
  const i = intentSummary(r.data.intent);
  return json({ intent: { id: i.id, ref: i.ref, status: i.status, totalMinor: i.totalMinor, expiresAt: i.expiresAt, table: i.table } }, r.status);
}

const lastVerify = new Map<string, number>();
export async function lvIntentGet(id: string) {
  let r = await lv(`/checkouts/${encodeURIComponent(id)}`);
  if (r.status !== 200) return fail(r);
  // Paystack only sends webhooks for successes, so a customer coming back (or this page polling) asks Laravel to verify, at most every 4s.
  if (r.data.intent.status === "pending" && r.data.attempt?.provider === "paystack" && Date.now() - (lastVerify.get(id) ?? 0) > 4000) {
    lastVerify.set(id, Date.now());
    await lv(`/checkouts/${encodeURIComponent(id)}/verify`, { method: "POST" });
    r = await lv(`/checkouts/${encodeURIComponent(id)}`);
  }
  const i = intentSummary(r.data.intent), a = r.data.attempt;
  return json({
    intent: { ...i, storeSlug: "", orderId: r.data.order?.code },
    attempt: a ? { status: a.status, method: a.method, provider: a.provider, checkoutUrl: a.checkout_url ?? undefined } : null,
    txnId: a?.txn_id ?? undefined,
  });
}

export async function lvPay(id: string, method: string) {
  const r = await lv(`/checkouts/${encodeURIComponent(id)}/payments`, { body: { method } });
  if (r.status !== 201) return fail(r);
  const a = r.data.attempt;
  return json({ attempt: { id: "", status: a.status, method: a.method, provider: a.provider, checkoutUrl: a.checkout_url ?? undefined } }, 201);
}

export async function lvSandbox(txn: string, action: string) {
  const r = await lv(`/sandbox/gateway/${encodeURIComponent(txn)}`, { body: { action } });
  return NextResponse.json(r.data, { status: r.status });
}

/** Provider webhooks are verified by Laravel. This forwards the exact bytes and signature headers untouched. */
export async function lvWebhook(provider: string, raw: string, h: Headers) {
  const headers: Record<string, string> = {};
  for (const k of ["x-signature", "x-paystack-signature", "paystack-signature", "x-forwarded-for"]) { const v = h.get(k); if (v) headers[k] = v; }
  const r = await lv(`/webhooks/payments/${provider}`, { raw, headers });
  return NextResponse.json(r.data, { status: r.status });
}

export async function lvTrack(intentId: string) {
  const r = await lv(`/checkouts/${encodeURIComponent(intentId)}`);
  const o = r.data?.order;
  if (r.status !== 200 || !o) return json({ error: "Order not found" }, 404);
  return json({ order: {
    id: o.code, tag: o.tag ?? String(o.code).slice(-3), status: o.status, fulfilment: o.fulfilment, payment: o.payment_method, paymentStatus: o.payment_status,
    total: Number(o.total), table: o.table_label ?? undefined, storeSlug: "", collectionCode: o.collection_code ?? undefined,
    lines: (o.items ?? []).map((i: any) => ({ itemId: String(i.product_id), name: i.name, price: Number(i.unit_price), qty: i.quantity })),
  } });
}

/* ---------------- staff ---------------- */
export async function lvOrders(slug: string) {
  const r = await auth("/dashboard/orders?per_page=100");
  return r.status === 200 ? json({ orders: (r.data.data ?? []).map((o: any) => mapOrder(o, slug)) }) : fail(r);
}

export async function lvTicket(code: string, station: string) {
  const r = await auth(`/dashboard/orders/${orderId(code)}/tickets/${encodeURIComponent(station)}`, { method: "PATCH" });
  return r.status === 200 ? json({ order: mapOrder(r.data.data) }) : fail(r);
}

export async function lvHandover(code: string, pin: string) {
  const r = await auth(`/dashboard/orders/${orderId(code)}/handover`, { body: { code: pin } });
  return r.status === 200 ? json({ order: mapOrder(r.data.data) }) : fail(r);
}

export async function lvRefund(code: string, b: any) {
  const token = await approval(b.pin);
  if (!token) return NEEDS_APPROVAL();
  const body: Record<string, unknown> = { reason: b.reason ?? "" };
  if (b.amountMinor !== undefined) body.amount_minor = b.amountMinor;
  const r = await auth(`/dashboard/orders/${orderId(code)}/refund`, { body, headers: { "X-Approval-Token": token } });
  return r.status === 200 ? json({ refund: mapRefund(r.data.refund, code), order: mapOrder(r.data.order) }) : fail(r);
}

export async function lvStaffOrder(b: any) {
  const headers: Record<string, string> = {};
  if (b.discount?.pin) {
    const t = await approval(b.discount.pin);
    if (!t) return NEEDS_APPROVAL("That PIN is not correct.");
    headers["X-Approval-Token"] = t;
  }
  const body: Record<string, unknown> = {
    kind: b.kind, table_label: b.kind === "dine_in" ? String(b.table ?? "") : undefined, method: b.method, tag: b.tag || undefined, note: b.note || undefined,
    items: (b.lines ?? []).map((l: any) => ({ product_id: Number(l.itemId), quantity: l.qty })),
  };
  if (b.discount && Number(b.discount.value) > 0) body.discount = { type: b.discount.type, value: Number(b.discount.value), reason: b.discount.reason ?? "" };
  const r = await auth("/dashboard/orders", { body, headers });
  if (r.status === 403) return NEEDS_APPROVAL(message(r.data));
  if (r.status === 409 && /shift/i.test(message(r.data))) return fail(r, { code: "NO_SHIFT" });
  if (r.status === 201 && r.data.data) return json({ order: mapOrder(r.data.data) }, 201);
  if (r.status === 201 && r.data.intent) return json({ intent: { id: r.data.intent.public_id, status: r.data.intent.status, totalMinor: r.data.intent.total_minor } }, 201);
  return fail(r);
}

export async function lvTables() {
  const r = await auth("/dashboard/tables");
  return r.status === 200 ? json({ tables: (r.data.data ?? []).map(mapTable) }) : fail(r);
}
export async function lvTablePatch(id: string, b: any) {
  const r = await auth(`/dashboard/tables/${encodeURIComponent(id)}`, { method: "PUT", body: { state: b.state, expected_version: b.expectedVersion } });
  if (r.status === 200) return json({ table: mapTable(r.data.data) });
  if (r.status === 409) return json({ error: "Someone else just changed this table. Refreshed.", table: r.data.data ? mapTable(r.data.data) : undefined }, 409);
  return fail(r);
}

export async function lvShiftGet() {
  const r = await auth("/dashboard/shift");
  if (r.status !== 200) return fail(r);
  return json({ shift: r.data.shift ? mapShift(r.data.shift) : null, history: (r.data.history ?? []).map(mapShift) });
}
export async function lvShiftPost(b: any) {
  if (b.action === "open") {
    const r = await auth("/dashboard/shift/open", { body: { float_minor: b.floatMinor } });
    return r.status === 201 ? json({ shift: mapShift(r.data.shift) }, 201) : fail(r);
  }
  if (b.action === "movement") {
    const r = await auth("/dashboard/shift/movements", { body: { type: b.type, amount_minor: b.amountMinor, reason: b.reason } });
    return r.status === 200 ? json({ shift: mapShift(r.data.shift) }) : fail(r);
  }
  if (b.action === "close") {
    const token = await approval(b.pin);
    if (!token) return NEEDS_APPROVAL("Manager approval required to close a shift.");
    const r = await auth("/dashboard/shift/close", { body: { counted_minor: b.countedMinor }, headers: { "X-Approval-Token": token } });
    return r.status === 200 ? json({ shift: mapShift(r.data.shift) }) : fail(r);
  }
  return json({ error: "Unknown action" }, 400);
}

export async function lvReportX() {
  const r = await auth("/dashboard/reports/x");
  if (r.status !== 200) return fail(r);
  const d = r.data;
  return json({
    generatedAt: ms(d.generated_at), since: ms(d.since), shiftId: d.shift_id ? `SH-${d.shift_id}` : null,
    grossMinor: d.gross_minor, discountsMinor: d.discounts_minor, refundsMinor: d.refunds_minor, taxMinor: d.tax_minor, taxNote: d.tax_note, netMinor: d.net_minor,
    byMethodMinor: d.by_method_minor, transactions: d.transactions,
    drawer: d.drawer ? { floatMinor: d.drawer.float_minor, cashSalesMinor: d.drawer.cash_sales_minor, moves: mapMoves(d.drawer.movements), expectedMinor: d.drawer.expected_minor } : null,
  });
}

export async function lvPaymentsGet() {
  const [p, a] = await Promise.all([auth("/dashboard/payments"), auth("/dashboard/audit?limit=40")]);
  if (p.status !== 200) return fail(p);
  const d = p.data;
  return json({
    payments: (d.payments ?? []).map((x: any) => ({ id: `PA-${x.id}`, intentId: String(x.checkout_intent_id), method: x.method, provider: x.provider, providerTxnId: x.provider_txn_id, amountMinor: x.amount_minor, currency: x.currency, status: x.status, createdAt: ms(x.created_at), verifiedAt: ms(x.verified_at), ref: x.intent?.reference, orderId: x.intent?.order_id ? orderCode(x.intent.order_id) : undefined })),
    exceptions: (d.exceptions ?? []).map((x: any) => ({ id: String(x.id), type: x.type, intentId: String(x.checkout_intent_id), txnId: x.txn_id, detail: x.detail, at: ms(x.created_at), resolved: !!x.resolved })),
    refunds: (d.refunds ?? []).map((x: any) => mapRefund(x, orderCode(x.order_id))),
    audit: a.status === 200 ? (a.data.data ?? []).map((x: any) => ({ id: String(x.id), at: ms(x.at), actor: x.actor, action: x.action, subject: x.subject ?? undefined, meta: x.meta ?? undefined })) : [],
    reconciliation: { verifiedMinor: d.reconciliation.verified_minor, verifiedCount: d.reconciliation.verified_count, pendingCount: d.reconciliation.pending_count, openExceptions: d.reconciliation.open_exceptions, ordersWithoutPayment: d.reconciliation.orders_without_payment },
  });
}
export async function lvPaymentsPost(b: any) {
  const token = await approval(b.pin);
  if (!token) return NEEDS_APPROVAL();
  const r = await auth(`/dashboard/payment-exceptions/${encodeURIComponent(String(b.id))}/resolve`, { body: { resolution: b.resolution === "refunded" ? "refunded" : "dismissed" }, headers: { "X-Approval-Token": token } });
  if (r.status !== 200) return fail(r);
  const x = r.data.exception;
  return json({ exception: { id: String(x.id), type: x.type, intentId: String(x.checkout_intent_id), txnId: x.txn_id, detail: x.detail, at: ms(x.created_at), resolved: !!x.resolved } });
}

/* ---------------- sessions ---------------- */
const secureCookie = (req: Request) => (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "")) === "https";
const sessionBody = (user: any, business: any) => ({ laravel: true, user: { name: user.name, email: user.email, role: user.role, branchId: user.branch_id ?? null, mfaEnabled: !!user.mfa_enabled }, business: { slug: business?.slug, name: business?.name, type: business?.type } });
function withSession(res: NextResponse, req: Request, token: string) {
  res.cookies.set(TOKEN_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: secureCookie(req), path: "/", maxAge: 60 * 60 * 24 * 30 });
  return res;
}

export async function lvLogin(req: Request, email: string, password: string) {
  const r = await lv("/auth/login", { body: { email, password } });
  if (r.status === 422) return json({ error: /turned off/i.test(message(r.data)) ? message(r.data) : "That email and password don't match." }, 401);
  if (r.status !== 200) return fail(r);
  // Two-step sign-in is on: no session yet, only a short-lived challenge that the code turns into one.
  if (r.data.mfa_required) return json({ mfaRequired: true, challenge: r.data.challenge });
  return withSession(json(sessionBody(r.data.user, r.data.business)), req, r.data.token);
}
export async function lvMfaVerify(req: Request, challenge: string, code: string) {
  const r = await lv("/auth/mfa/verify", { body: { challenge, code } });
  if (r.status !== 200) return json({ error: message(r.data) }, r.status === 422 ? 401 : r.status);
  return withSession(json(sessionBody(r.data.user, r.data.business)), req, r.data.token);
}
export async function lvRegister(req: Request, b: any) {
  const r = await lv("/auth/register", { body: { name: b.name, email: b.email, password: b.password, business_name: b.businessName, business_type: b.businessType, phone: b.phone || undefined, city: b.city || undefined, pin: b.pin || undefined, sample_menu: !!b.sampleMenu } });
  if (r.status !== 201) return fail(r);
  return withSession(json(sessionBody(r.data.user, r.data.business), 201), req, r.data.token);
}
export async function lvMe() {
  const r = await auth("/auth/me");
  return r.status === 200 ? json(sessionBody(r.data.user, r.data.business)) : json({ error: "Sign in to continue.", code: "UNAUTHENTICATED" }, 401);
}
export async function lvLogout() {
  const token = await getToken();
  if (token) await lv("/auth/logout", { method: "POST", token });
  const res = json({ ok: true });
  res.cookies.set(TOKEN_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}

/* ---------------- menu management (owner / manager) ---------------- */
const mapProduct = (p: any) => ({
  id: String(p.id), name: p.name as string, price: Number(p.price), description: (p.description ?? "") as string, image: (p.image_url ?? "") as string,
  categoryId: p.category_id ? String(p.category_id) : "", category: (p.category?.name ?? "") as string, isExtra: !!p.is_extra, isAvailable: !!p.is_available,
  stock: p.stock === null || p.stock === undefined ? null : Number(p.stock), barcode: (p.barcode ?? "") as string, station: (p.station ?? "pots") as string,
});
const productBody = (b: any) => {
  const out: Record<string, unknown> = {};
  const map: Record<string, string> = { name: "name", price: "price", description: "description", image: "image_url", categoryId: "category_id", isExtra: "is_extra", isAvailable: "is_available", stock: "stock", barcode: "barcode", station: "station" };
  for (const [k, v] of Object.entries(map)) if (k in b) out[v] = b[k] === "" ? null : b[k];
  if ("name" in out && out.name === null) delete out.name;
  if ("station" in out && out.station === null) delete out.station;
  return out;
};

export async function lvMenuList() {
  const [p, c] = await Promise.all([auth("/dashboard/products"), auth("/dashboard/categories")]);
  if (p.status !== 200) return fail(p);
  return json({ products: (p.data.data ?? []).map(mapProduct), categories: (c.data.data ?? []).map((x: any) => ({ id: String(x.id), name: x.name as string })) });
}
export async function lvMenuSave(id: string | null, body: any) {
  const r = await auth(id ? `/dashboard/products/${encodeURIComponent(id)}` : "/dashboard/products", { method: id ? "PUT" : "POST", body: productBody(body) });
  if (r.status !== 200 && r.status !== 201) return fail(r);
  return json({ product: mapProduct(r.data.data) }, r.status);
}
export async function lvMenuDelete(id: string) {
  const r = await auth(`/dashboard/products/${encodeURIComponent(id)}`, { method: "DELETE" });
  return r.status === 200 ? json({ ok: true }) : fail(r);
}
export async function lvCategoryCreate(name: string) {
  const r = await auth("/dashboard/categories", { method: "POST", body: { name } });
  return r.status === 201 ? json({ category: { id: String(r.data.data.id), name: r.data.data.name as string } }, 201) : fail(r);
}

/* ---------------- floor plan ---------------- */
const planBody = (r: any) => ({ canvas: r.canvas, tables: (r.tables ?? []).map(mapTable), decor: r.decor ?? [] });
export async function lvFloorGet() {
  const r = await auth("/dashboard/floor-plan");
  return r.status === 200 ? json(planBody(r.data)) : fail(r);
}
export async function lvFloorPut(b: any) {
  const num = (v: unknown) => Math.round(Number(v));
  const tables = (Array.isArray(b.tables) ? b.tables : []).map((t: any) => ({ id: t.id ? Number(t.id) : null, label: String(t.label ?? "").trim(), zone: String(t.zone ?? "").trim() || "Indoor", capacity: num(t.capacity), x: num(t.x), y: num(t.y), w: num(t.w), h: num(t.h), shape: t.shape }));
  const decor = (Array.isArray(b.decor) ? b.decor : []).map((d: any) => ({ id: String(d.id), kind: d.kind, label: String(d.label ?? "").slice(0, 40), x: num(d.x), y: num(d.y), w: num(d.w), h: num(d.h) }));
  const r = await auth("/dashboard/floor-plan", { method: "PUT", body: { tables, decor } });
  return r.status === 200 ? json(planBody(r.data)) : fail(r);
}


/* ---------------- team, branches, invitations and the platform console ---------------- */

/** Passes a dashboard-style request straight to Laravel as the signed-in user and hands back its JSON (validation errors become a plain 400). */
export async function lvForward(req: Request, laravelPath: string) {
  const method = req.method.toUpperCase();
  const search = new URL(req.url).search;
  const hasBody = method !== "GET" && method !== "DELETE";
  const body = hasBody ? await req.json().catch(() => ({})) : undefined;
  const r = await auth(`${laravelPath}${search}`, { method, body: hasBody ? body : undefined });
  if (r.status >= 200 && r.status < 300) return json(r.data, r.status);
  return fail(r);
}

/** What an invitation link shows before the person chooses a password. No sign-in needed. */
export async function lvInvitation(token: string) {
  const r = await lv(`/invitations/${encodeURIComponent(token)}`);
  return r.status === 200 ? json(r.data) : fail(r);
}
/** Accepting creates the account and signs the person in. */
export async function lvAcceptInvitation(req: Request, token: string, b: any) {
  const r = await lv(`/invitations/${encodeURIComponent(token)}`, { body: { name: b.name, password: b.password, phone: b.phone || undefined } });
  if (r.status !== 201) return fail(r);
  return withSession(json(sessionBody(r.data.user, r.data.business), 201), req, r.data.token);
}

/** A call that needs no sign-in (a guest's table request or their own booking link). Failures become a plain message. */
export async function lvPublic(path: string, method: "GET" | "POST", body?: unknown) {
  const r = await lv(path, { method, body: method === "POST" ? (body ?? {}) : undefined });
  return r.status >= 200 && r.status < 300 ? json(r.data, r.status) : fail(r);
}
