// Timezone helpers (client + server safe, Intl only — no dependencies).
// Rule: instants are stored/compared in UTC; a user's IANA timezone is only
// used to interpret what they type and to render what we show them.

export const DEFAULT_TIMEZONE = "UTC";

export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function getBrowserTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidTimeZone(tz) ? tz : DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function listTimeZones(): string[] {
  const fn = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
  const zones = fn ? fn("timeZone") : [];
  return zones.includes("UTC") ? zones : ["UTC", ...zones];
}

interface Parts { year: number; month: number; day: number; hour: number; minute: number; second: number }

function getParts(ms: number, tz: string): Parts {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric",
  });
  const p: Record<string, number> = {};
  for (const { type, value } of dtf.formatToParts(new Date(ms))) {
    if (type !== "literal") p[type] = Number(value);
  }
  return { year: p.year, month: p.month, day: p.day, hour: p.hour % 24, minute: p.minute, second: p.second };
}

/** Offset (ms) of `tz` from UTC at the given instant. */
function offsetMs(ms: number, tz: string): number {
  const p = getParts(ms, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

/** "2026-09-20T18:20" typed in `tz` → the real UTC instant. Returns null if malformed. */
export function zonedLocalToUtc(local: string, tz: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(local);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  const asUtc = Date.UTC(+y, +mo - 1, +d, +h, +mi, s ? +s : 0);
  let result = asUtc - offsetMs(asUtc, tz);
  // Re-check across DST transitions.
  const second = asUtc - offsetMs(result, tz);
  if (second !== result) result = second;
  const date = new Date(result);
  return isNaN(date.getTime()) ? null : date;
}

/**
 * Parses a client/API-supplied schedule time. ISO strings with an explicit
 * offset ("Z", "+05:00") are taken as-is; bare local times ("2026-09-20T18:20")
 * are interpreted in the user's timezone (NOT the server's).
 */
export function parseScheduledAt(input: unknown, tz: string): Date | null {
  if (typeof input !== "string" || !input) return null;
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(input.trim())) {
    const d = new Date(input);
    return isNaN(d.getTime()) ? null : d;
  }
  return zonedLocalToUtc(input, tz);
}

/** UTC instant → "YYYY-MM-DDTHH:mm" wall clock in `tz` (for datetime-local inputs). */
export function utcToLocalInput(date: Date | string, tz: string): string {
  const p = getParts(new Date(date).getTime(), tz);
  const z = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${z(p.month)}-${z(p.day)}T${z(p.hour)}:${z(p.minute)}`;
}

/** "YYYY-MM-DD" of the instant as seen in `tz`. */
export function dateKeyInTz(date: Date | string, tz: string): string {
  return utcToLocalInput(date, tz).slice(0, 10);
}

/** "HH:mm" of the instant as seen in `tz`. */
export function timeOfDayInTz(date: Date | string, tz: string): string {
  return utcToLocalInput(date, tz).slice(11, 16);
}

export function formatInTz(date: Date | string, tz: string, opts: Intl.DateTimeFormatOptions): string {
  return new Date(date).toLocaleString("en-US", { ...opts, timeZone: tz });
}
