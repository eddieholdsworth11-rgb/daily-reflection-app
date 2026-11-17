"use client";

import { useEffect } from "react";

// Registers public/sw.js. Off in development, where cached code would hide edits.
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}

// The cached Entry screen belongs to whoever was signed in, so forget it when signed out.
export function ForgetCachedPages() {
  useEffect(() => {
    if ("caches" in window) caches.delete("pages-v1").catch(() => {});
  }, []);
  return null;
}
