import { NextResponse } from "next/server";

/** Looks a scanned barcode up in the public Open Food Facts database so packaged items fill in their own name and photo. Only the code is sent. */
export async function GET(req: Request) {
  const code = (new URL(req.url).searchParams.get("code") ?? "").replace(/\D/g, "");
  if (code.length < 8 || code.length > 14) return NextResponse.json({ found: false });
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,quantity,image_front_small_url`, { signal: AbortSignal.timeout(4000), headers: { "User-Agent": "PastaPOS/1.0" } });
    const d = await res.json();
    const p = d?.product;
    if (d?.status !== 1 || !p?.product_name) return NextResponse.json({ found: false });
    return NextResponse.json({ found: true, name: [p.brands?.split(",")[0]?.trim(), p.product_name].filter(Boolean).join(" ").slice(0, 120), description: p.quantity ?? "", image: p.image_front_small_url ?? "" });
  } catch {
    return NextResponse.json({ found: false });
  }
}
