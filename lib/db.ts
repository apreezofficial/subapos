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

// Starter Ghanaian menu (demo mode). Same list as backend/database/data/ghanaian_menu.json. Photos are links to public pages: replace them with your own.
export const MENU: MenuItem[] = [
  {id: "m1", name: "Waakye with Beef and Egg", price: 45, category: "Rice", station: "pots", barcode: "6001000000018", image: "https://images.bolt.eu/store/2025/2025-10-29/e0570d57-a7c1-40f6-8b8f-23e4ba2e3765.png", description: "Rice and beans with beef, boiled egg, spaghetti and shito."},
  {id: "m2", name: "Ghanaian Jollof Rice with Chicken", price: 55, category: "Rice", station: "pots", barcode: "6001000000025", image: "https://accrabites.com/images/JollofChickenClassic-2-p-800.png", description: "Tomato and pepper rice with seasoned chicken."},
  {id: "m3", name: "Banku with Grilled Tilapia", price: 85, category: "Local dishes", station: "pots", barcode: "6001000000032", image: "https://deeskitchengh.com/hero-images/grilled-fish-banku.jpg", description: "Fermented maize and cassava dough with grilled tilapia and pepper."},
  {id: "m4", name: "Fufu with Goat Light Soup", price: 65, category: "Local dishes", station: "pots", barcode: "6001000000049", image: "https://images.bolt.eu/store/2024/2024-09-01/1227ae29-6ce4-4067-985d-7a05c7334ab8.jpeg", description: "Pounded cassava and plantain with spicy goat light soup."},
  {id: "m5", name: "Kenkey with Fried Fish", price: 35, category: "Local dishes", station: "pots", barcode: "6001000000056", image: "https://commons.wikimedia.org/wiki/Special:FilePath/Ga_kenkey_and_shito_in_asanka.jpg?width=800", description: "Fermented maize dumplings with fried fish and pepper."},
  {id: "m6", name: "Red Red with Fried Plantain", price: 30, category: "Beans", station: "pots", barcode: "6001000000063", image: "https://i.pinimg.com/736x/4a/63/dd/4a63ddda57351809e9ae0c82ca312ead.jpg", description: "Black-eyed bean stew with ripe fried plantain."},
  {id: "m7", name: "Tuo Zaafi with Ayoyo Soup", price: 40, category: "Local dishes", station: "pots", barcode: "6001000000070", image: "https://commons.wikimedia.org/wiki/Special:FilePath/Tuo_Zaafi_and_ayoyo_soup.jpg?width=800", description: "Soft maize dough with smooth ayoyo leaf soup."},
  {id: "m8", name: "Omo Tuo with Groundnut Soup", price: 50, category: "Local dishes", station: "pots", barcode: "6001000000087", image: "https://images.bolt.eu/store/2023/2023-08-25/feb30594-07c3-4298-be7d-f96444cb3b7c.jpeg", description: "Soft rice balls with peanut soup."},
  {id: "m9", name: "Ampesi with Kontomire Stew", price: 40, category: "Local dishes", station: "pots", barcode: "6001000000094", image: "https://travelandmunchies.com/wp-content/uploads/2022/12/IMG_9858-scaled.jpg", description: "Boiled yam and plantain with cocoyam leaf stew."},
  {id: "m10", name: "Kelewele", price: 20, category: "Snacks", station: "pots", barcode: "6001000000100", image: "https://images.squarespace-cdn.com/content/v1/65cfd1369377d32bcd0051fa/34764d34-bba3-4c87-bbaf-57438fee7616/362886327_658675622814247_3440017675938964884_n%281%29.jpg", description: "Spiced ripe plantain pieces fried until golden."},
  {id: "m11", name: "Fried Rice with Chicken", price: 50, category: "Rice", station: "pots", barcode: "6001000000117", image: "https://www.mecsmacstm.com/assets/fried-rice-LWQRBLNC.jpg", description: "Vegetable fried rice served with seasoned chicken."},
  {id: "m12", name: "Gari Foto", price: 30, category: "Local dishes", station: "pots", barcode: "6001000000124", image: "https://images.squarespace-cdn.com/content/v1/521d01afe4b091b0c32c703c/1428737359328-HSC82ST9TA6BX25RKFUO/image-asset.jpeg?format=1000w", description: "Gari tossed in tomato stew with vegetables and egg."},
  {id: "m13", name: "Akple with Okro Soup", price: 40, category: "Local dishes", station: "pots", barcode: "6001000000131", image: "https://v0-ghana-travel-hub.vercel.app/images/food/akple.png", description: "Maize dumplings with savory okro soup."},
  {id: "m14", name: "Kokonte with Groundnut Soup", price: 40, category: "Local dishes", station: "pots", barcode: "6001000000148", image: "https://images.bolt.eu/store/2024/2024-05-11/2f00bfed-0a81-4ebf-bb55-209af90e5b9b.jpeg", description: "Cassava flour dough served with peanut soup."},
  {id: "m15", name: "Fufu with Palm Nut Soup", price: 60, category: "Local dishes", station: "pots", barcode: "6001000000155", image: "https://mariamshittu.com/wp-content/uploads/2019/01/img_3335.jpg?h=559&w=600", description: "Pounded fufu served with rich palm nut soup."},
  {id: "m16", name: "Banku with Okro Stew", price: 45, category: "Local dishes", station: "pots", barcode: "6001000000162", image: "https://crstafoods.com/cdn/shop/files/IMG_8480.png?v=1773189998&width=3840", description: "Soft banku served with seasoned okro stew."},
  {id: "m17", name: "Boiled Yam with Garden Egg Stew", price: 40, category: "Yam", station: "pots", barcode: "6001000000179", image: "https://i.pinimg.com/originals/e0/64/d0/e064d0a63fae7a0f91942a29fa32e9f5.jpg", description: "Boiled yam served with garden egg stew."},
  {id: "m18", name: "Angwa Mo with Fried Egg", price: 30, category: "Rice", station: "pots", barcode: "6001000000186", image: "https://dynamic-media-cdn.tripadvisor.com/media/photo-o/25/2e/7a/da/angwamo.jpg?h=500&s=1&w=800", description: "Traditional onion oil rice with fried egg."},
  {id: "m19", name: "Ghanaian Vegetable Rice", price: 35, category: "Rice", station: "pots", barcode: "6001000000193", image: "https://www.washingtonpost.com/wp-apps/imrs.php?h=1800&src=https%3A%2F%2Farc-anglerfish-washpost-prod-washpost.s3.amazonaws.com%2Fpublic%2FOFTVXCAFXEI6ZM6EYRRLD3OPZA.jpg&w=1800", description: "Seasoned rice with mixed vegetables."},
  {id: "m20", name: "Fried Yam with Turkey Tail", price: 45, category: "Street food", station: "pots", barcode: "6001000000209", image: "https://135409956.cdn6.editmysite.com/uploads/1/3/5/4/135409956/OEKIIVTXGW4TILVCVFDVVJNU.jpeg", description: "Golden fried yam with seasoned turkey tail."},
  {id: "m21", name: "Chinchinga", price: 20, category: "Grills", station: "grill", barcode: "6001000000216", image: "https://i.pinimg.com/originals/55/30/16/5530161d142d4e78fd1ead197d1e3baa.jpg", description: "Spiced Ghanaian grilled meat skewers."},
  {id: "m22", name: "Hausa Koko with Koose", price: 15, category: "Breakfast", station: "pots", barcode: "6001000000223", image: "https://i.pinimg.com/originals/d0/2e/71/d02e71f2c691e98feb6bc5c5330cbdc7.jpg", description: "Spiced millet porridge with bean fritters."},
  {id: "m23", name: "Tom Brown Porridge", price: 15, category: "Breakfast", station: "pots", barcode: "6001000000230", image: "https://redpendaily.files.wordpress.com/2023/06/img_1813.jpg", description: "Warm roasted grain porridge."},
  {id: "m24", name: "Tubaani", price: 20, category: "Beans", station: "pots", barcode: "6001000000247", image: "https://i0.wp.com/greenviewsresidential.com/wp-content/uploads/2025/06/Ghanaian-Tubaani-dish.jpg?resize=1080%2C1005&ssl=1", description: "Steamed bean pudding served with pepper and oil."},
  {id: "m25", name: "Tatale with Bambara Beans", price: 25, category: "Local dishes", station: "pots", barcode: "6001000000254", image: "https://media.licdn.com/dms/image/sync/v2/D4E27AQH-fwbtedGw5g/articleshare-shrink_800/articleshare-shrink_800/0/1741968698452?e=2147483647&t=3claPeiXfE4mFthgrW-OmKLNlA8O9Y6kgX-ATfqqMyc&v=beta", description: "Ripe plantain pancakes served with Bambara beans."},
  {id: "m26", name: "Aboboi", price: 25, category: "Beans", station: "pots", barcode: "6001000000261", image: "https://image.api.sportal365.com/process/smp-images-production/pulse.com.gh/24072024/d2fa9539-7ca8-46e8-8190-7968c445a737?operations=autocrop%28700%3A467%29", description: "Seasoned Bambara bean stew."},
  {id: "m27", name: "Aprapransa", price: 40, category: "Local dishes", station: "pots", barcode: "6001000000278", image: "https://sportal365images.com/process/smp-images-production/pulse.com.gh/04032025/751fe400-73a4-4b1a-8077-d83d72204983.jpg?operations=fit%28770%3A%29", description: "Roasted maize flour cooked in palm nut soup."},
  {id: "m28", name: "Ghanaian Chicken Light Soup", price: 45, category: "Soups", station: "pots", barcode: "6001000000285", image: "https://eatwellabi.com/wp-content/uploads/2022/03/Ghana-light-soup-7.jpg", description: "Spiced light tomato-based soup with chicken."},
  {id: "m29", name: "Ghanaian Meat Pie", price: 15, category: "Pastries", station: "pots", barcode: "6001000000292", image: "https://tasteit.com/uploads/1200x630/recipes/0/3009.jpg", description: "Flaky baked pastry with seasoned meat filling."},
  {id: "m30", name: "Bofrot", price: 10, category: "Snacks", station: "pots", barcode: "6001000000308", image: "https://tasteit.com/uploads/recipes/0/2880.jpg", description: "Soft golden Ghanaian fried dough balls."},
  {id: "m31", name: "Vegetable Spring Rolls", price: 18, category: "Small chops", station: "pots", barcode: "6001000000315", image: "https://www.thewok.us/assets/images/spring_rolls.png", description: "Three crisp rolls filled with vegetables."},
  {id: "m32", name: "Chicken Samosas", price: 20, category: "Small chops", station: "pots", barcode: "6001000000322", image: "https://www.homemadetohome.com/wp-content/uploads/2025/07/chicken-samosas-featured-1024x1024.jpg", description: "Three pastries with spiced chicken filling."},
  {id: "m33", name: "Beef Samosas", price: 20, category: "Small chops", station: "pots", barcode: "6001000000339", image: "https://pamojaeats.com/images/samosas.jpg", description: "Three crisp pastries with minced beef filling."},
  {id: "m34", name: "Mini Puff Puff", price: 12, category: "Small chops", station: "pots", barcode: "6001000000346", image: "https://d1w7312wesee68.cloudfront.net/aowDl54jfJHhciPU4848FQJUETFIdBe4nDOugWleNlA/resize%3Afit%3A720%3A720/plain/s3%3A/toasttab/restaurants/restaurant-70860000000000000/menu/items/8/item-5740010592677648_1630777156.png", description: "Five bite-sized fried dough balls."},
  {id: "m35", name: "Mini Meat Pies", price: 20, category: "Small chops", station: "pots", barcode: "6001000000353", image: "https://cloudfront-eu-central-1.images.arcpublishing.com/williamreed/DTNGEHFNOFKPLAXSCUOEQE7RYM.jpg", description: "Three bite-sized meat-filled pastries."},
  {id: "m36", name: "Mini Sausage Rolls", price: 18, category: "Small chops", station: "pots", barcode: "6001000000360", image: "https://image.api.sportal365.com/process/smp-images-production/pulse.com.gh/12082024/d03ec41b-275e-41e0-a9c2-72f4564d5dac?operations=autocrop%281200%3A630%29", description: "Three small flaky sausage rolls."},
  {id: "m37", name: "Chicken Wings", price: 30, category: "Small chops", station: "pots", barcode: "6001000000377", image: "https://pub-5bcc3edf34304d04b59dc91e1ad9d2fd.r2.dev/tortoisepath.com/uploads/2023/09/03134226/Pizzaman-Chickenman-Tafo-Truck-Kumasi-Kumasi-Ghana-TortoisePathcom-12-1024x705.webp", description: "Four seasoned fried chicken wings."},
  {id: "m38", name: "Chicken Skewers", price: 25, category: "Small chops", station: "pots", barcode: "6001000000384", image: "https://i0.wp.com/mealsbymavis.com/wp-content/uploads/2020/05/chichinga_1.png?fit=1200%2C800&ssl=1", description: "Two bite-sized grilled chicken skewers."},
  {id: "m39", name: "Mini Beef Kebabs", price: 25, category: "Small chops", station: "pots", barcode: "6001000000391", image: "https://i0.wp.com/thisafricancooks.com/wp-content/uploads/2019/08/IMG_6143.jpg?fit=850%2C567&ssl=1", description: "Two small seasoned beef skewers."},
  {id: "m40", name: "Yam Chips", price: 15, category: "Small chops", station: "pots", barcode: "6001000000407", image: "https://noxgrill.com/img/yam-chips.jpg", description: "A small portion of crisp fried yam sticks."},
  {id: "m41", name: "Plantain Chips", price: 10, category: "Small chops", station: "pots", barcode: "6001000000414", image: "https://sportal365images.com/process/smp-images-production/pulse.ng/06032026/de0bc453-88b4-4b0d-8c5d-24b8e074fba1.jpg?operations=autocrop%281200%3A675%29", description: "A small portion of crunchy plantain chips."},
  {id: "m42", name: "Chin Chin", price: 10, category: "Small chops", station: "pots", barcode: "6001000000421", image: "https://cdn.shopify.com/s/files/1/0807/4903/5848/files/Air_Fryer_Chin_Chin.jpg?v=1738278282", description: "A small serving of crunchy fried pastry cubes."},
  {id: "m43", name: "Fish Rolls", price: 18, category: "Small chops", station: "pots", barcode: "6001000000438", image: "https://www.nigerianfoodtv.com/wp-content/uploads/2019/12/Nigerian-fish-rolls-how-to-make-nigerian-fish-rolls-2.jpg", description: "Three fried pastries with fish filling."},
  {id: "m44", name: "Koose", price: 12, category: "Small chops", station: "pots", barcode: "6001000000445", image: "https://s3.us-east-2.amazonaws.com/pfimg1/013/86/1a/861ae697520da6924e91867a50083cb2_500x500.jpg", description: "Three seasoned black-eyed bean fritters."},
  {id: "m45", name: "Coconut Candy", price: 10, category: "Small chops", station: "pots", barcode: "6001000000452", image: "https://www.foodrepublic.com/img/gallery/13-iconic-ghanaian-dishes-you-need-to-try-at-least-once/kube-cake-1742413069.jpg", description: "A small serving of sweet toasted coconut pieces."},
  // Extras: shown as "Additions" in the product modal, hidden from the main grid.
  {id: "x1", name: "Boiled Egg", price: 5, category: "Extras", station: "pots", image: "https://styleafrique.com/wp-content/uploads/2023/08/18Komolafe-promo-lzgh-mediumSquareAt3X.jpg", description: "One hard-boiled egg."},
  {id: "x2", name: "Fried Egg", price: 8, category: "Extras", station: "pots", image: "https://ellegourmet.ca/wp-content/uploads/2023/04/perfect-fried-eggs.jpg", description: "One pan-fried egg."},
  {id: "x3", name: "Grilled Chicken", price: 25, category: "Extras", station: "pots", image: "https://dynamic-media-cdn.tripadvisor.com/media/photo-o/25/23/ce/7b/grilled-chicken.jpg?h=-1&s=1&w=1200", description: "One seasoned grilled chicken portion."},
  {id: "x4", name: "Fried Chicken", price: 22, category: "Extras", station: "pots", image: "https://marwako.vercel.app/marwako/friedricechicken.JPG", description: "One crispy fried chicken portion."},
  {id: "x5", name: "Beef Stew Portion", price: 20, category: "Extras", station: "pots", image: "https://i0.wp.com/biscuitsandladles.com/wp-content/uploads/2017/03/beef-stew.jpg?resize=708%2C531&ssl=1", description: "One portion of beef in tomato stew."},
  {id: "x6", name: "Goat Meat", price: 25, category: "Extras", station: "pots", image: "https://tyitelle.wordpress.com/wp-content/uploads/2015/12/800px-ghanaian_roast_goat_cuisine_dish_food.jpg", description: "One portion of cooked goat meat."},
  {id: "x7", name: "Fried Fish", price: 20, category: "Extras", station: "pots", image: "https://images.bolt.eu/store/2025/2025-11-21/f8892002-754e-44f4-96c4-2455562178d2.jpeg", description: "One portion of seasoned fried fish."},
  {id: "x8", name: "Grilled Tilapia", price: 45, category: "Extras", station: "pots", image: "https://i0.wp.com/www.jamrock.com.gh/wp-content/uploads/2023/02/grilled_tilapia_regular_with_banku_a.jpg?fit=500%2C510&ssl=1", description: "One small grilled tilapia."},
  {id: "x9", name: "Smoked Fish", price: 15, category: "Extras", station: "pots", image: "https://www.elviadelices.fr/cdn/shop/files/Silivi_Fum.jpg?v=1743029163&width=1445", description: "One portion of smoked fish."},
  {id: "x10", name: "Fried Turkey Tail", price: 20, category: "Extras", station: "pots", image: "https://i.ebayimg.com/images/g/YyoAAOSwrvRm9qkZ/s-l1600.jpg", description: "One portion of seasoned fried turkey tail."},
  {id: "x11", name: "Sausage", price: 10, category: "Extras", station: "pots", image: "https://snapcalorie-webflow-website.s3.us-east-2.amazonaws.com/media/food_pics_v2/grilled_sausages.jpg", description: "One grilled sausage."},
  {id: "x12", name: "Shito", price: 5, category: "Extras", station: "pots", image: "https://theafrikanstore.com/cdn/shop/articles/shito_PCmealsbymavis_9531b3a8-73d7-49e3-a429-7ea9a5b51673_1024x1024.png?v=1688105730", description: "One small serving of Ghanaian black pepper sauce."},
  {id: "x13", name: "Fried Plantain", price: 12, category: "Extras", station: "pots", image: "https://images.bolt.eu/store/2025/2025-11-06/fff7ef71-79ce-46e5-afe6-9160d0ea2897.webp", description: "One serving of golden ripe plantain."},
  {id: "x14", name: "Gari", price: 3, category: "Extras", station: "pots", image: "https://www.arinka.ca/cdn/shop/products/yellow-garigarri-arinka-623315.jpg?v=1746068041", description: "One small portion of cassava granules."},
  {id: "x15", name: "Coleslaw", price: 8, category: "Extras", station: "pots", image: "https://www.texaghanaeatz.com/assets/coleslaw-BWzSh1TA.jpg", description: "One serving of creamy shredded cabbage and carrot."},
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
