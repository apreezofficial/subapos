"use client";
import { useCallback, useEffect, useState } from "react";

export type Cart = Record<string, number>; // itemId -> qty
const key = (slug: string) => `subapos:cart:${slug}`;

export function useCart(slug: string) {
  const [cart, setCart] = useState<Cart>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- hydrate from localStorage after mount */
    try {
      setCart(JSON.parse(localStorage.getItem(key(slug)) ?? "{}"));
    } catch {}
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [slug]);

  const save = useCallback(
    (next: Cart) => {
      setCart(next);
      localStorage.setItem(key(slug), JSON.stringify(next));
    },
    [slug],
  );

  const add = (id: string) => save({ ...cart, [id]: (cart[id] ?? 0) + 1 });
  const remove = (id: string) => {
    const n = { ...cart };
    if ((n[id] ?? 0) <= 1) delete n[id];
    else n[id]--;
    save(n);
  };
  const clear = () => save({});
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  return { cart, add, remove, clear, count, ready };
}

export const ghs = (n: number) => `GH₵${n.toFixed(2)}`;
