import Link from "next/link";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Nav from "@/components/Nav";
import SnapScroll from "@/components/SnapScroll";
import FeatureSection from "@/components/FeatureSection";
import { CtaSection, Footer, Marquee, PageHero } from "@/components/marketing";
import { InventoryMock, KitchenMock, LoyaltyMock, OfflineMock, OnlineMock, QrMock, ReceiptMock, ReportsMock, WaiterMock, WhatsappMock } from "@/components/mockups";

export const metadata: Metadata = pageMeta({ title: "Features", description: "Waiter app, kitchen display, QR codes, online orders, loyalty, inventory, receipts, reports, offline mode and a WhatsApp AI agent.", path: "/features" });

const sections = [
  { tag: "Waiter app", title: "Orders at the table.", sub: "Faster service, zero mix-ups.", body: "Waiters see every table at a glance, tap dishes, add extras and send the order to the kitchen in one tap. No paper, no shouting across the room.", points: ["Live table map", "Add extras & notes", "Split and merge bills", "Shift tracking per waiter"], bg: "bg-cream", mock: <WaiterMock /> },
  { tag: "Kitchen & ready screen", title: "A kitchen that never misses a ticket.", sub: "Real-time, colour-coded, calm.", body: "Orders land on the kitchen display the second they're sent. Move them from Placed to Preparing to Ready, and the ready screen tells everyone what's up.", points: ["Instant tickets", "Placed → Preparing → Ready", "Ready / picking screen", "Special instructions up front"], bg: "bg-lilac", mock: <KitchenMock /> },
  { tag: "QR & tablet ordering", title: "Scan. Browse. Order.", sub: "Your menu on every table.", body: "Print a QR code per table. Guests scan, see your dishes with photos and order from their own phone, while you keep serving.", points: ["Per-table QR codes", "Photo-first menus", "Order from the table", "Prints in one click"], bg: "bg-butter", flip: true, mock: <QrMock /> },
  { tag: "Online orders", title: "Your own online shop.", sub: "Checkout and live tracking included.", body: "A branded storefront takes pickup and delivery orders. Customers apply points and codes, pay by mobile money or card, and only then does the kitchen see the order. They watch it move in real time.", points: ["Pickup & delivery", "Points & discount codes", "Live order tracking", "Paid up front, then sent to the kitchen"], bg: "bg-sky", mock: <OnlineMock /> },
  { tag: "Loyalty & games", title: "Make them come back.", sub: "Points, codes and Spin-to-win game.", body: "Reward regulars with points on every order, send discount codes, and let customers spin the wheel for surprise rewards. Prizes are drawn securely on the server.", points: ["Points on every order", "Discount codes", "Spin-to-win game reward wheel", "Customer history"], bg: "bg-blush", flip: true, mock: <LoyaltyMock /> },
  { tag: "Inventory", title: "Know what's in stock.", sub: "Before it runs out.", body: "Track stock, barcodes and products in real time. Items deduct as you sell, and low-stock alerts keep the kitchen ahead of the rush.", points: ["Live stock counts", "Barcode scanning", "Low-stock alerts", "Availability toggles"], bg: "bg-mint", mock: <InventoryMock /> },
  { tag: "Receipts & invoices", title: "Receipts that look the part.", sub: "Branded, with the full tax breakdown.", body: "Print or send branded receipts and invoices with taxes and discounts itemised. Share them to the customer on WhatsApp in a tap.", points: ["Branded receipts", "Tax breakdown", "Print or WhatsApp", "Invoice history"], bg: "bg-cream", flip: true, mock: <ReceiptMock /> },
  { tag: "Reports & audit logs", title: "See the whole business.", sub: "Real-time sales and a trail of every action.", body: "Sales, orders and best sellers update live. Every key action (prices, refunds, status changes) is recorded in a secure audit log.", points: ["Live sales dashboard", "Best sellers", "Staff performance", "Secure audit log"], bg: "bg-lilac", mock: <ReportsMock /> },
  { tag: "Works offline", title: "No internet? No wahala.", sub: "Sales continue and sync later.", body: "When the network drops, PastaPOS keeps taking orders and stores them on the device. The moment you're back online, everything syncs by itself.", points: ["Keep selling offline", "Automatic sync", "No lost orders", "Clear status banner"], bg: "bg-butter", flip: true, mock: <OfflineMock /> },
  { tag: "WhatsApp AI agent", title: "An AI that sells while you sleep.", sub: "Orders on WhatsApp, 24/7.", body: "The agent answers questions from your menu, takes orders on WhatsApp and your website, and sends them straight to the kitchen, in your tone.", points: ["Takes orders automatically", "Answers questions", "Syncs to your kitchen", "Always on, 24/7"], bg: "bg-sky", mock: <WhatsappMock /> },
];

export default function Features() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <SnapScroll />
      <PageHero tag="Features" title={<>From the first order to the <span className="text-forest">last receipt.</span></>} sub="Your waiters, kitchen, online shop and WhatsApp line all work off the same live order, so nothing gets lost between them.">
        <Link href="/setup" className="inline-flex h-11 items-center rounded-md bg-forest px-5 text-sm font-medium text-white hover:bg-forest-deep">Start your store</Link>
        <Link href="/pricing" className="text-sm font-medium underline decoration-ink/30 underline-offset-4 hover:decoration-ink">See pricing</Link>
      </PageHero>
      <Marquee />
      {sections.map((s, i) => (
        <FeatureSection key={s.tag} n={i + 1} tag={s.tag} title={s.title} sub={s.sub} body={s.body} points={s.points} bg={s.bg} flip={s.flip}>{s.mock}</FeatureSection>
      ))}
      <CtaSection title="Ready to see it in action?" secondary={{ href: "/s/a-plus-restaurant", label: "Open a live store" }} />
      <Footer />
    </main>
  );
}
