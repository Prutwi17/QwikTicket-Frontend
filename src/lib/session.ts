import type { UserDto } from "../types/api";

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: UserDto;
}

const KEY = "qwikticket.session";

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Session;
    if (!parsed || typeof parsed.accessToken !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    /* storage unavailable — session just won't persist */
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Listeners fired when the stored session is gone for good (refresh failed / logout). */
type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeAuthExpired(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notifyAuthExpired(): void {
  listeners.forEach((fn) => fn());
}
