"use client";

import { useEffect, useState } from "react";
import { localDate } from "@/server/journal/day";

// True once the device's clock has passed midnight at the end of `date`.
export function useDayEnded(date: string, timezone: string) {
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    const check = () => setEnded(localDate(new Date(), timezone) !== date);
    check();
    const timer = setInterval(check, 15_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [date, timezone]);
  return ended;
}
