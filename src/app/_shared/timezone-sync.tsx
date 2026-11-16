"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Tells the server the device's timezone, so "today" is Eddie's local Day.
// Given the timezone the server used, it re-renders the page if that was wrong.
export function TimezoneSync({ serverTimezone }: { serverTimezone?: string }) {
  const router = useRouter();
  useEffect(() => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    document.cookie = `tz=${encodeURIComponent(timezone)}; path=/; max-age=31536000; samesite=lax`;
    if (serverTimezone && serverTimezone !== timezone) router.refresh();
  }, [serverTimezone, router]);
  return null;
}
