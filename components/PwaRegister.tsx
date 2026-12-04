"use client";
import { useEffect } from "react";

/** Registers the service worker so the dashboard works as an installable app and keeps working offline. */
export default function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
