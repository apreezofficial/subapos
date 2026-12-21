// In-memory data store (demo). Swap for the Laravel API/Postgres later. Money is held in integer pesewas (minor units) wherever it is verified.
export type Station = "grill" | "wok" | "pots";
export const STATIONS: { id: Station; label: string }[] = [
  { id: "grill", label: "Grill" },
  { id: "wok", label: "Wok" },
  { id: "pots", label: "Pots & sides" },
];

export type MenuItem = { id: string; name: string; price: number; category: string; image: string; description: string; barcode?: string; station?: Station; soldOut?: boolean };
export type StoreSettings = {
  slug: string; name: string; logo: string; headerImage: string; primaryColor: string;
  headingFont: "sans" | "serif" | "mono"; type: "restaurant" | "retail" | "cafe";
  /** False while the account is suspended: customers can look at the menu but not order. */
  acceptingOrders?: boolean;
  /** Why not, in words the customer can read (paused, closed, busy, suspended). */
  orderingMessage?: string;
  /** Real preparation time set by the restaurant; nothing is shown until it is known. */
  prepMinutes?: number;
  /** The restaurant takes table requests on its page. */
  reservationsEnabled?: boolean;
  /** The owner has turned the Spin-It game on. Off by default. */
  spinEnabled?: boolean;
  /** Words the owner writes for the public page. All optional; the page hides what is empty. */
  about?: string; highlights?: string[]; address?: string; mapLink?: string; visitNote?: string;
  gameTitle?: string; gameText?: string; gameSound?: boolean; phone?: string; city?: string;
};

/** Order lifecycle. "placed" means paid and queued (the PRD's paid_queued). Unpaid orders never exist. */
export type OrderStatus = "placed" | "preparing" | "ready" | "picked_up";
export type PaymentMethod = "momo" | "card" | "cash";
/** Payment state is tracked separately from order state. */
export type PaymentStatus = "verified" | "refund_pending" | "partially_refunded" | "refunded";
export type TicketStatus = "queued" | "preparing" | "ready";
export type Ticket = { station: Station; status: TicketStatus; lines: { name: string; qty: number }[]; startedAt?: number; readyAt?: number };

export type Order = {
  id: string;
  /** Short call-out number shown big on the kitchen ticket. */
  tag: string;
  collectionCode: string;
  storeSlug: string;
  intentId: string;
  channel: "online" | "qr" | "pos";
  table?: string;
  customer: { name: string; phone: string };
  fulfilment: "pickup" | "delivery";
  payment: PaymentMethod;
  paymentStatus: PaymentStatus;
  note: string;
  lines: { itemId: string; name: string; price: number; qty: number }[];
  subtotal: number;
  pointsUsed: number;
  discount: number;
  total: number;
  totalMinor: number;
  refundedMinor: number;
  status: OrderStatus;
  tickets: Ticket[];
  createdAt: number;
  paidAt: number;
  handover?: { at: number; by: string };
};

export type IntentStatus = "awaiting_payment" | "pending" | "paid" | "failed" | "expired" | "quarantined";
export type Intent = {
  id: string;
  /** Reference sent to the payment provider. */
  ref: string;
  storeSlug: string;
  channel: "online" | "qr" | "pos";
  table?: string;
  customer: { name: string; phone: string };
  email?: string;
  fulfilment: "pickup" | "delivery";
  note: string;
  tag?: string;
  lines: { itemId: string; name: string; unitMinor: number; qty: number }[];
  subtotalMinor: number;
  pointsUsed: number;
  discountMinor: number;
  totalMinor: number;
  currency: "GHS";
  status: IntentStatus;
  createdAt: number;
  expiresAt: number;
  orderId?: string;
};

export type AttemptStatus = "initiated" | "pending" | "verified" | "failed" | "expired" | "refund_pending" | "partially_refunded" | "refunded" | "disputed";
export type Attempt = { id: string; intentId: string; method: PaymentMethod; provider: "mock" | "cashier" | "paystack"; providerTxnId: string; amountMinor: number; currency: "GHS"; status: AttemptStatus; createdAt: number; verifiedAt?: number; checkoutUrl?: string; lastCheckedAt?: number };
/** The payment provider's own record. Verification always re-reads this, never trusts the webhook body alone. */
export type GatewayTxn = { txnId: string; reference: string; merchantId: string; amountMinor: number; currency: string; status: "pending" | "success" | "failed" };
export type PaymentException = { id: string; type: "amount_mismatch" | "late_payment_unavailable" | "excess_payment"; intentId: string; txnId: string; detail: string; at: number; resolved: boolean };
export type Refund = { id: string; creditNote: string; orderId: string; amountMinor: number; reason: string; by: string; at: number; status: "confirmed"; providerStatus?: string };
export type AuditEvent = { id: string; at: number; actor: string; action: string; subject?: string; meta?: Record<string, unknown> };

export type TableState = "available" | "reserved" | "occupied" | "cleaning" | "unavailable";
export type TableShape = "square" | "round" | "wide";
export type TableRow = { id: string; label: string; zone: string; capacity: number; state: TableState; version: number; x?: number; y?: number; w?: number; h?: number; shape?: TableShape };
export type Decor = { id: string; kind: "bar" | "kitchen" | "entrance" | "restroom" | "wall" | "plant" | "label"; label: string; x: number; y: number; w: number; h: number };

export type CashMove = { type: "in" | "out"; amountMinor: number; reason: string; at: number };
export type Shift = { id: string; openedAt: number; openedBy: string; floatMinor: number; cashSalesMinor: number; moves: CashMove[]; closedAt?: number; countedMinor?: number; varianceMinor?: number };

export const STATUS_FLOW: OrderStatus[] = ["placed", "preparing", "ready", "picked_up"];
export const MERCHANT_ID = "MERCH-PASTA-DEMO";

const img = (q: string) => `https://images.unsplash.com/${q}?auto=format&fit=crop&w=600&q=70`;

export const MENU: MenuItem[] = [
  { id: "m1", name: "1/4 Fried Chicken", price: 80, category: "Chicken", station: "grill", barcode: "6001000000018", image: img("photo-1626645738196-c2a7c87a8f58"), description: "Crispy fried quarter chicken with pepper sauce." },
  { id: "m2", name: "1/4 Grilled Chicken", price: 82, category: "Chicken", station: "grill", barcode: "6001000000025", image: img("photo-1598103442097-8b74394b95c6"), description: "Charcoal grilled quarter chicken." },
  { id: "m3", name: "Assorted Meat Noodles", price: 160, category: "Noodles", station: "wok", barcode: "6001000000032", image: img("photo-1569718212165-3a8278d5f624"), description: "Noodles with beef, chicken and sausage." },
  { id: "m4", name: "Assorted Meat Jollof", price: 120, category: "Rice", station: "pots", barcode: "6001000000049", image: img("photo-1604329760661-e71dc83f8f26"), description: "Smoky jollof with assorted meat." },
  { id: "m5", name: "Banku", price: 40, category: "Local", station: "pots", barcode: "6001000000056", image: img("photo-1606850780554-b55ea4dd0b70"), description: "Banku with hot pepper and tilapia." },
  { id: "m6", name: "Beef Waakye", price: 70, category: "Rice", station: "pots", barcode: "6001000000063", image: img("photo-1547592180-85f173990554"), description: "Waakye with beef, egg and gari." },
  { id: "m7", name: "Beef & Green Pepper Noodles", price: 110, category: "Noodles", station: "wok", barcode: "6001000000070", image: img("photo-1582878826629-29b7ad1cdc43"), description: "Stir-fried noodles with beef strips." },
  { id: "m8", name: "Beef & Green Pepper Sauce", price: 95, category: "Local", station: "pots", barcode: "6001000000087", image: img("photo-1544025162-d76694265947"), description: "Beef in green pepper sauce." },
  { id: "m9", name: "Beef Stew", price: 60, category: "Local", station: "pots", barcode: "6001000000094", image: img("photo-1547592166-23ac45744acd"), description: "Rich tomato beef stew." },
  // Extras: shown as "Additions" in the product modal, hidden from the main grid.
  { id: "x1", name: "Pepper", price: 3, category: "Extras", station: "pots", image: "", description: "" },
  { id: "x2", name: "Fried Egg", price: 5, category: "Extras", station: "pots", image: "", description: "" },
  { id: "x3", name: "Extra Rice", price: 15, category: "Extras", station: "pots", image: "", description: "" },
  { id: "x4", name: "Plantain", price: 10, category: "Extras", station: "pots", image: "", description: "" },
];

type DB = {
  stores: Map<string, StoreSettings>;
  orders: Map<string, Order>;
  seq: number;
  intentSeq: number;
  intents: Map<string, Intent>;
  attempts: Map<string, Attempt>; // keyed by providerTxnId
  gateway: Map<string, GatewayTxn>;
  webhookEvents: Set<string>;
  exceptions: PaymentException[];
  refunds: Refund[];
  audit: AuditEvent[];
  tables: TableRow[];
  shifts: Shift[];
  idem: Map<string, string>;
  usedRewards: Set<string>;
};

const g = globalThis as unknown as { __pasta?: DB };
export const db: DB = (g.__pasta ??= {
  stores: new Map<string, StoreSettings>([
    ["a-plus-restaurant", { slug: "a-plus-restaurant", name: "A Plus Restaurant", logo: "", headerImage: img("photo-1555939594-58d7cb561ad1"), primaryColor: "#1fb57a", headingFont: "sans", type: "restaurant" }],
  ]),
  orders: new Map(),
  seq: 98070,
  intentSeq: 1000,
  intents: new Map(),
  attempts: new Map(),
  gateway: new Map(),
  webhookEvents: new Set(),
  exceptions: [],
  refunds: [],
  audit: [],
  tables: [
    ...[1, 2, 3, 4, 5].map((n): TableRow => ({ id: `t${n}`, label: String(n), zone: "Indoor", capacity: n <= 2 ? 2 : 4, state: "available", version: 1 })),
    ...[6, 7, 8].map((n): TableRow => ({ id: `t${n}`, label: String(n), zone: "Patio", capacity: 4, state: "available", version: 1 })),
  ],
  shifts: [],
  idem: new Map(),
  usedRewards: new Set(),
});

export const toMinor = (n: number) => Math.round(n * 100);
export const fromMinor = (m: number) => m / 100;

export const WELCOME_CODE = { code: "WELCOME", percent: 10 };
export const POINTS_BALANCE = 240; // demo customer balance; 1 point = GH₵0.10
export const POINT_VALUE = 0.1;

export const SPIN_PRIZES = [
  { label: "TRY AGAIN", kind: "none" },
  { label: "10% OFF", kind: "percent", value: 10 },
  { label: "FREE ITEM", kind: "free_item" },
  { label: "GH₵ 5", kind: "amount", value: 5 },
] as const;
