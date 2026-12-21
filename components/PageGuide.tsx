"use client";
import { useState } from "react";
import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Guide = { title: string; what: string; steps: string[] };

/** Plain-language guides, one per screen. Keys are the screen addresses. */
export const GUIDES: Record<string, Guide> = {
  "/dashboard": { title: "Sell", what: "Take an order from a customer and get paid.", steps: ["Tap a dish to add it to the order. Tap + to add one more.", "Pick Dine-in, Takeaway or Delivery. For Dine-in, tap the table number.", "Press Take cash if the customer pays now, or Request payment to send them a payment link.", "The order goes to the kitchen once it is paid."] },
  "/dashboard/kitchen": { title: "Kitchen", what: "The cooks see every paid order here.", steps: ["New orders appear in the Queued column.", "Press Start cooking when they begin. Press Ready when the dish is done.", "When every part of an order is ready, press Call out to tell the waiter or customer."] },
  "/dashboard/tables": { title: "Tables", what: "See which tables are free and mark them.", steps: ["First, type how many tables you have and press Set up my tables.", "Each table has three buttons: Free, Taken, Being cleaned.", "Tap a button to change the table. Mark it Taken when guests sit, and Being cleaned after they leave.", "Only use Show the room layout if you want to draw where the tables are."] },
  "/dashboard/pickup": { title: "Collect orders", what: "Hand over orders that are ready for pickup.", steps: ["Ready orders show up here.", "Ask the customer for their pickup code.", "Type the code in and press Confirm. The order is then marked as collected."] },
  "/dashboard/reports": { title: "Cash drawer and sales", what: "Track the money at your till during your shift.", steps: ["A shift is one work session: from when you start to when you finish.", "Press Start the cash drawer when your shift starts, and type in the cash you have.", "Use Cash added or taken out when money goes in or out.", "Press Print daily sales summary to see today's sales. This does not end your shift.", "At the end of the shift, press Close the cash drawer and count the cash."] },
  "/dashboard/menu": { title: "Menu", what: "Your dishes, prices and photos.", steps: ["Press Add dish to add a new one, with a name and price.", "Use the switch on a dish to turn it off when it is finished.", "Only dishes that are on show to customers and at the till."] },
  "/dashboard/stock": { title: "Stock", what: "Count what is on the shelf.", steps: ["Find the item and type the number you counted.", "Press + or − to change it by one.", "The number goes down by itself when dishes are sold."] },
  "/dashboard/inventory": { title: "Ingredients", what: "What you buy and use in the kitchen.", steps: ["Add each ingredient with its unit (kg, litres, pieces) and how much you have.", "Tap an ingredient to see its history and record what came in or was wasted.", "Use What each dish uses to tell the system how much of each ingredient one dish needs.", "Use Buying from suppliers to order more and record what arrives."] },
  "/dashboard/expenses": { title: "Expenses", what: "Record what the restaurant spends money on.", steps: ["Pick a category (gas, rent, transport), type what it was for and how much.", "The owner or a manager approves it. Once approved, mark it paid.", "Press Export CSV to download a file for your accountant."] },
  "/dashboard/reservations": { title: "Table bookings", what: "Guests who asked to book a table.", steps: ["Add a booking yourself with Book a table, or confirm a request from the website.", "Choose a table for the booking.", "When the guest arrives, press Arrived. When they leave, press Finished."] },
  "/dashboard/team": { title: "Staff", what: "The people who use the system.", steps: ["Type a staff member's email and choose their job, then press Create invitation.", "Send them the link. It works once and runs out after 7 days.", "To stop someone working, use Turn off. Their access ends straight away."] },
  "/dashboard/settings": { title: "Settings", what: "How your restaurant works online.", steps: ["Pause online orders when you cannot take them.", "Set your opening hours, so online orders only come in when you are open.", "Set your tax if your accountant tells you one.", "Turn on table bookings or the Spin-to-win game if you want them."] },
  "/dashboard/payments": { title: "Payments", what: "Money that came in online and by card.", steps: ["Check each payment shows as paid.", "Use Refund on an order if a customer should get money back. A manager has to approve it.", "If a customer disputes a payment, record it under Customer payment disputes."] },
  "/dashboard/builder": { title: "Online shop", what: "How your online page looks.", steps: ["Upload your logo and pick a header picture.", "Pick your main colour and the font.", "Press Save draft to keep changes, and Publish when you are happy. Customers see it only after you publish."] },
  "/dashboard/qr": { title: "QR codes", what: "Codes customers scan to see the menu.", steps: ["Print a code for each table.", "Stick it on the table. Customers scan it with their phone camera.", "They see the menu and can order from their phone."] },
};

export default function PageGuide({ path, icon = false }: { path: string; icon?: boolean }) {
  const [open, setOpen] = useState(false);
  const g = GUIDES[path];
  if (!g) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {icon ? (
          <button type="button" aria-label={`Help: how to use ${g.title}`} title="How to use this page" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink/15 bg-white text-ink/70 shadow-sm transition hover:border-forest hover:text-forest"><CircleHelp size={16} /></button>
        ) : (
          <Button variant="outline" size="sm" className="gap-1.5 rounded-full"><CircleHelp size={15} /> How to use this page</Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{g.title}</DialogTitle>
          <DialogDescription className="text-sm text-ink/75">{g.what}</DialogDescription>
        </DialogHeader>
        <ol className="space-y-3">
          {g.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-extrabold text-white">{i + 1}</span>
              <p className="pt-0.5 text-base font-medium leading-relaxed">{s}</p>
            </li>
          ))}
        </ol>
        <Button className="mt-2 w-full" onClick={() => setOpen(false)}>Got it</Button>
      </DialogContent>
    </Dialog>
  );
}
