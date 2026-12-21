"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, Keyboard, ScanBarcode, X } from "lucide-react";
import { Input } from "@/components/ui/input";

type Result = { ok: boolean; label: string };
type Props = { onScan: (code: string) => Result; onClose: () => void };
type Problem = "insecure" | "unsupported" | "denied" | "nocamera" | "error" | null;

const PROBLEMS: Record<Exclude<Problem, null>, string> = {
  insecure: "The camera only works on a secure (https) page. Open the app over https, or type the code below.",
  unsupported: "This browser can't open the camera. Type the code below instead.",
  denied: "Camera access was blocked. Allow the camera for this site in your browser settings, then try again.",
  nocamera: "No camera was found on this device. Type the code below instead.",
  error: "The camera couldn't be started. Type the code below instead.",
};
const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf", "qr_code"];

/**
 * Camera barcode scanner. Uses the browser's native BarcodeDetector when it exists (Chrome on Android and desktop),
 * and falls back to ZXing everywhere else (iPhone Safari, Firefox). Stays open so a cashier can scan several items in a row.
 */
export default function BarcodeScanner({ onScan, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  // When each code was last seen. A barcode held in front of the camera is seen on every frame, so it counts once.
  const seen = useRef(new Map<string, number>());
  const onScanRef = useRef(onScan);
  const [problem, setProblem] = useState<Problem>(null);
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<(Result & { n: number }) | null>(null);
  const [count, setCount] = useState(0);
  const [manual, setManual] = useState("");

  useEffect(() => { onScanRef.current = onScan; }, [onScan]);

  const handle = useCallback((raw: string, typed = false) => {
    const code = raw.trim();
    const now = Date.now();
    if (!code) return;
    // Each frame refreshes the timestamp, so a code only counts again after it has been out of view for 2 seconds.
    // Codes the cashier types always count (typing the same code twice means two items).
    const before = seen.current.get(code);
    seen.current.set(code, now);
    if (!typed && before !== undefined && now - before < 2000) return;
    const r = onScanRef.current(code);
    navigator.vibrate?.(r.ok ? 40 : [60, 40, 60]);
    if (r.ok) setCount((c) => c + 1);
    setResult({ ...r, n: now });
  }, []);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let zxingStop: (() => void) | undefined;

    (async () => {
      if (!window.isSecureContext) return setProblem("insecure");
      if (!navigator.mediaDevices?.getUserMedia) return setProblem("unsupported");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (e) {
        const name = e instanceof DOMException ? e.name : "";
        return setProblem(name === "NotAllowedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" || name === "OverconstrainedError" ? "nocamera" : "error");
      }
      if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
      const v = video.current!;
      v.srcObject = stream;
      v.setAttribute("playsinline", "true"); // iOS: stay inline instead of going full screen
      await v.play().catch(() => {});
      setReady(true);

      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> }; }).BarcodeDetector;
      if (BD) {
        const supported = await (BD as unknown as { getSupportedFormats?: () => Promise<string[]> }).getSupportedFormats?.().catch(() => FORMATS) ?? FORMATS;
        const detector = new BD({ formats: FORMATS.filter((f) => supported.includes(f)) });
        const tick = async () => {
          if (stopped) return;
          try { const found = await detector.detect(v); if (found[0]) handle(found[0].rawValue); } catch { /* a frame that can't be read is fine */ }
          timer = setTimeout(tick, 150);
        };
        tick();
      } else {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader(undefined, { delayBetweenScanAttempts: 120 });
        const controls = await reader.decodeFromStream(stream, v, (res) => { if (res) handle(res.getText()); });
        zxingStop = () => controls.stop();
        if (stopped) controls.stop();
      }
    })();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      zxingStop?.();
      stream?.getTracks().forEach((t) => t.stop()); // turn the camera light off
    };
  }, [handle]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/80 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-label="Scan a barcode">
      <div className="pop flex max-h-[96dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[2rem] bg-white sm:rounded-[2rem]">
        <div className="flex items-center gap-2 px-5 pt-4">
          <ScanBarcode size={18} />
          <h2 className="mr-auto text-lg font-extrabold">Scan barcode</h2>
          {count > 0 && <span key={count} className="pop rounded-full bg-forest px-2.5 py-0.5 text-xs font-extrabold text-white">{count} added</span>}
          <button data-sound="off" onClick={onClose} aria-label="Close scanner" className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100"><X size={16} /></button>
        </div>

        <div className="relative mx-5 mt-3 aspect-[4/3] overflow-hidden rounded-2xl border border-ink/15 bg-night">
          <video ref={video} muted playsInline className="h-full w-full object-cover" aria-label="Camera preview" />
          {ready && (
            <>
              <div className="pointer-events-none absolute inset-x-[12%] inset-y-[26%] rounded-xl border-2 border-sun/90 shadow-[0_0_0_999px_rgba(11,19,15,.45)]" />
              <div className="pointer-events-none absolute inset-x-[12%] top-1/2 h-0.5 animate-pulse bg-tangerine" />
            </>
          )}
          {!ready && !problem && <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm font-bold text-white/80"><Camera size={18} /> Starting camera…</p>}
          {problem && <p className="absolute inset-0 flex items-center justify-center p-5 text-center text-sm font-bold text-white" role="alert">{PROBLEMS[problem]}</p>}
        </div>

        <div className="px-5 pt-3">
          <p aria-live="polite" className={`flex min-h-[44px] items-center gap-2 rounded-xl border border-ink/15 px-3 py-2 text-sm font-extrabold ${result ? (result.ok ? "pop bg-mint" : "pop bg-blush") : "bg-cream text-ink/75"}`} key={result?.n ?? "idle"}>
            {result ? <>{result.ok ? <Check size={16} strokeWidth={3} /> : <X size={16} strokeWidth={3} />}{result.label}</> : "Point the camera at a barcode. Each scan is added to the order."}
          </p>
        </div>

        <form className="flex gap-2 px-5 pb-5 pt-3" onSubmit={(e) => { e.preventDefault(); handle(manual, true); setManual(""); }}>
          <div className="relative flex-1">
            <Keyboard size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/70" />
            <Input value={manual} onChange={(e) => setManual(e.target.value)} inputMode="numeric" placeholder="Or type the code" aria-label="Type the barcode" className="!rounded-xl !py-2.5 !pl-10" />
          </div>
          <button data-sound="off" type="submit" disabled={!manual.trim()} className="btn btn-white btn-sm">Add</button>
          <button data-sound="off" type="button" onClick={onClose} className="btn btn-green btn-sm">Done</button>
        </form>
      </div>
    </div>
  );
}
