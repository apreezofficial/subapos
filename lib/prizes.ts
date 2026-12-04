// Client-safe copy of the spin wheel prizes (server-side source of truth is lib/db.ts).
export const SPIN_PRIZES = [
  { label: "TRY AGAIN", kind: "none" },
  { label: "10% OFF", kind: "percent", value: 10 },
  { label: "FREE ITEM", kind: "free_item" },
  { label: "GH₵ 5", kind: "amount", value: 5 },
] as const;
