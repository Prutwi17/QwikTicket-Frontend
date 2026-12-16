/** Currency + time helpers for QwikTicket. */

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Format a numeric string / number as ₹ using the Indian numbering system. */
export function formatINR(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "₹0";
  const n = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(n)) return String(value);
  return inr.format(n);
}

/**
 * Parses a backend timestamp. The API's schedule fields are zone-less
 * LocalDateTime strings in IST wall clock, which `new Date()` would otherwise
 * interpret in the viewer's own zone — so give them an explicit +05:30.
 * Values that already carry an offset (Z or ±hh:mm) are parsed as-is, and a
 * value the offset can't fix (e.g. a bare date) falls back to plain parsing.
 */
export function parseServerLocal(iso: string): Date {
  if (/(?:Z|[+-]\d{2}:?\d{2})$/.test(iso)) return new Date(iso);
  const shifted = new Date(`${iso}+05:30`);
  return Number.isNaN(shifted.getTime()) ? new Date(iso) : shifted;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = parseServerLocal(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata", // everyone reads the same IST wall clock
  });
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = parseServerLocal(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = parseServerLocal(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}

export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes && minutes !== 0) return "—";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** "04:37" style countdown from seconds. */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

/** ISO date (YYYY-MM-DD) for a Date in local time. */
export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Next `count` days as Date objects, starting today. */
export function nextDays(count: number): Date[] {
  const out: Date[] = [];
  const now = new Date();
  for (let i = 0; i < count; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    out.push(d);
  }
  return out;
}

/** Splits a comma-separated API list ("Action, Sci-Fi") into trimmed parts. */
export function splitList(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
