import { NextResponse } from "next/server";
import { fail, getToken, laravelOn, laravelUrl, lvForward } from "@/lib/laravel";

// One door for the newer dashboard areas. /api/x/<area>/... is passed to Laravel as the signed-in user, and only the areas listed here
// can be reached. Laravel decides who is allowed; this list only keeps the proxy from forwarding to anything else.
const AREAS: Record<string, string> = {
  inventory: "/dashboard/inventory",
  menu: "/dashboard/products", // only /api/x/menu/sample

  suppliers: "/dashboard/suppliers",
  "purchase-orders": "/dashboard/purchase-orders",
  expenses: "/dashboard/expenses",
  "expense-categories": "/dashboard/expense-categories",
  disputes: "/dashboard/disputes",
  "tax-rules": "/dashboard/tax-rules",
  ordering: "/dashboard/ordering",
  reservations: "/dashboard/reservations",
  theme: "/dashboard/storefront", // theme, draft, publish, restore
  "page-text": "/dashboard/storefront/story",
  mfa: "/auth/mfa",
};
const THEME_PATHS: Record<string, string> = { "": "/theme", draft: "/draft", publish: "/publish" };

type Ctx = { params: Promise<{ path: string[] }> };

async function go(req: Request, { params }: Ctx) {
  if (!laravelOn()) return NextResponse.json({ error: "This needs the Laravel backend." }, { status: 501 });
  const [area, ...rest] = (await params).path;
  const base = AREAS[area];
  if (!base) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // The accountant's CSV is a file, not JSON: stream it through with its headers.
  if (area === "expenses" && rest[0] === "export" && req.method === "GET") {
    const token = await getToken();
    if (!token) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
    const res = await fetch(`${laravelUrl()}/api${base}/export${new URL(req.url).search}`, { headers: { Authorization: `Bearer ${token}`, Accept: "text/csv" }, cache: "no-store" });
    if (!res.ok) return fail({ status: res.status, data: await res.json().catch(() => ({})) });
    return new NextResponse(res.body, { status: 200, headers: { "Content-Type": "text/csv; charset=UTF-8", "Content-Disposition": 'attachment; filename="expenses.csv"' } });
  }

  if (area === "menu" && !(rest.length === 1 && rest[0] === "sample" && req.method === "POST")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  let tail = rest.length ? `/${rest.map(encodeURIComponent).join("/")}` : "";
  if (area === "theme") {
    // The theme tools live under the storefront. Only these four shapes are reachable.
    const head = rest[0] ?? "";
    if (head === "restore" && rest[1]) tail = `/restore/${encodeURIComponent(rest[1])}`;
    else if (head in THEME_PATHS && rest.length <= 1) tail = THEME_PATHS[head];
    else return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return lvForward(req, `${base}${tail}`);
}
export { go as GET, go as POST, go as PUT, go as DELETE };
