/* eslint-disable @typescript-eslint/no-explicit-any -- the response shape differs per endpoint; each screen types what it reads */
/** A small fetch wrapper for the dashboard screens: JSON in, JSON out, one place that turns a failure into a message. */
export type ApiResult<T = any> = { ok: boolean; status: number; data: T; error: string };

export async function api<T = any>(url: string, method = "GET", body?: unknown): Promise<ApiResult<T>> {
  try {
    const r = await fetch(url, { method, headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data, error: r.ok ? "" : String((data as { error?: string }).error ?? "That did not work.") };
  } catch {
    return { ok: false, status: 0, data: {} as T, error: "Could not reach the server. Check your connection and try again." };
  }
}

/** Pesewas to a display amount, and back. */
export const ghs = (minor: number) => `GH₵${(minor / 100).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const toMinor = (v: string) => Math.round(Number(v || 0) * 100);
