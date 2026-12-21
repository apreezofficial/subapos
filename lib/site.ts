/** The store the marketing pages link to as "a live store". Set NEXT_PUBLIC_DEMO_STORE to point it at another one. */
export const DEMO_STORE = process.env.NEXT_PUBLIC_DEMO_STORE || "demo-kitchen";
export const DEMO_STORE_URL = `/s/${DEMO_STORE}`;
