"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { DEFAULT_TIMEZONE, getBrowserTimeZone } from "@/lib/timezone";

interface TzCtx {
  timeZone: string;
  setTimeZone: (tz: string) => void;
}

const Ctx = createContext<TzCtx>({ timeZone: DEFAULT_TIMEZONE, setTimeZone: () => {} });

/** The signed-in user's IANA timezone — use this for every schedule read/write/display. */
export function useTimeZone(): TzCtx {
  return useContext(Ctx);
}

const SYNCED_KEY = "scheduliz_tz_autosynced";

export default function TimezoneProvider({
  initialTimeZone,
  children,
}: {
  initialTimeZone: string;
  children: React.ReactNode;
}) {
  const [timeZone, setTimeZone] = useState(initialTimeZone);

  // Accounts created before timezones existed sit on the UTC default. Once, adopt
  // the browser-detected zone (never guessed from country) so their times are right.
  useEffect(() => {
    if (initialTimeZone !== DEFAULT_TIMEZONE) return;
    try {
      if (localStorage.getItem(SYNCED_KEY)) return;
      localStorage.setItem(SYNCED_KEY, "1");
    } catch {
      return;
    }
    const detected = getBrowserTimeZone();
    if (detected === DEFAULT_TIMEZONE) return;
    fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timezone: detected }),
    })
      .then((r) => {
        if (r.ok) setTimeZone(detected);
      })
      .catch(() => {});
  }, [initialTimeZone]);

  return <Ctx.Provider value={{ timeZone, setTimeZone }}>{children}</Ctx.Provider>;
}
