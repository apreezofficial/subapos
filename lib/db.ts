// In-memory data store (demo). Swap for a real database (Postgres/Prisma) later.
export type MenuItem = { id: string; name: string; price: number; category: string; image: string; description: string };
export type StoreSettings = {
  slug: string;
  name: string;
  logo: string;
  headerImage: string;
  primaryColor: string;
  headingFont: "sans" | "serif" | "mono";
  type: "restaurant" | "retail" | "cafe";
};
export type OrderStatus = "placed" | "preparing" | "ready" | "picked_up";
export type Order = {
  id: string;
  /** Short call-out number shown big on the kitchen ticket, e.g. "071" or a pager number. */
  tag: string;
  storeSlug: string;
  customer: { name: string; phone: string };
  fulfilment: "pickup" | "delivery";
  payment: "pay_at_pickup" | "momo" | "card";
  note: string;
  lines: { itemId: string; name: string; price: number; qty: number }[];
  subtotal: number;
  pointsUsed: number;
  discount: number;
  total: number;
  status: OrderStatus;
  createdAt: number;
};

export const STATUS_FLOW: OrderStatus[] = ["placed", "preparing", "ready", "picked_up"];

const img = (q: string) => `https://images.unsplash.com/${q}?auto=format&fit=crop&w=600&q=70`;

export const MENU: MenuItem[] = [
  { id: "m1", name: "1/4 Fried Chicken", price: 80, category: "Chicken", image: img("photo-1626645738196-c2a7c87a8f58"), description: "Crispy fried quarter chicken with pepper sauce." },
  { id: "m2", name: "1/4 Grilled Chicken", price: 82, category: "Chicken", image: img("photo-1598103442097-8b74394b95c6"), description: "Charcoal grilled quarter chicken." },
  { id: "m3", name: "Assorted Meat Noodles", price: 160, category: "Noodles", image: img("photo-1569718212165-3a8278d5f624"), description: "Noodles with beef, chicken and sausage." },
  { id: "m4", name: "Assorted Meat Jollof", price: 120, category: "Rice", image: img("photo-1604329760661-e71dc83f8f26"), description: "Smoky jollof with assorted meat." },
  { id: "m5", name: "Banku", price: 40, category: "Local", image: img("photo-1606850780554-b55ea4dd0b70"), description: "Banku with hot pepper and tilapia." },
  { id: "m6", name: "Beef Waakye", price: 70, category: "Rice", image: img("photo-1547592180-85f173990554"), description: "Waakye with beef, egg and gari." },
  { id: "m7", name: "Beef & Green Pepper Noodles", price: 110, category: "Noodles", image: img("photo-1582878826629-29b7ad1cdc43"), description: "Stir-fried noodles with beef strips." },
  { id: "m8", name: "Beef & Green Pepper Sauce", price: 95, category: "Local", image: img("photo-1544025162-d76694265947"), description: "Beef in green pepper sauce." },
  { id: "m9", name: "Beef Stew", price: 60, category: "Local", image: img("photo-1547592166-23ac45744acd"), description: "Rich tomato beef stew." },
  // Extras: shown as "Additions" in the product modal, hidden from the main grid.
  { id: "x1", name: "Pepper", price: 3, category: "Extras", image: "", description: "" },
  { id: "x2", name: "Fried Egg", price: 5, category: "Extras", image: "", description: "" },
  { id: "x3", name: "Extra Rice", price: 15, category: "Extras", image: "", description: "" },
  { id: "x4", name: "Plantain", price: 10, category: "Extras", image: "", description: "" },
];

const g = globalThis as unknown as { __subapos?: { stores: Map<string, StoreSettings>; orders: Map<string, Order>; seq: number } };
export const db = (g.__subapos ??= {
  stores: new Map<string, StoreSettings>([
    [
      "a-plus-restaurant",
      {
        slug: "a-plus-restaurant",
        name: "A Plus Restaurant",
        logo: "",
        headerImage: img("photo-1555939594-58d7cb561ad1"),
        primaryColor: "#1fb57a",
        headingFont: "sans",
        type: "restaurant",
      },
    ],
  ]),
  orders: new Map<string, Order>(),
  seq: 98070,
});

export const WELCOME_CODE = { code: "WELCOME", percent: 10 };
export const POINTS_BALANCE = 240; // demo customer balance; 1 point = GH₵0.10
export const POINT_VALUE = 0.1;

export const SPIN_PRIZES = [
  { label: "TRY AGAIN", kind: "none" },
  { label: "10% OFF", kind: "percent", value: 10 },
  { label: "FREE ITEM", kind: "free_item" },
  { label: "GH₵ 5", kind: "amount", value: 5 },
] as const;
