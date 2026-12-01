export type ToastType = "success" | "error" | "info";

export interface ToastPayload {
  message: string;
  type?: ToastType;
  title?: string;
}

export interface ToastItem extends ToastPayload {
  id: number;
  type: ToastType;
}

type Listener = (toast: ToastItem) => void;

const listeners = new Set<Listener>();
let seq = 0;

/**
 * Tiny event bus so the axios layer can raise toasts without importing React.
 * ToastContext subscribes and renders them.
 */
export const toastBus = {
  push(payload: ToastPayload): void {
    seq += 1;
    const item: ToastItem = {
      id: seq,
      type: payload.type ?? "info",
      message: payload.message,
      title: payload.title,
    };
    listeners.forEach((fn) => fn(item));
  },
  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

export const toast = {
  info: (message: string, title?: string) => toastBus.push({ message, type: "info", title }),
  success: (message: string, title?: string) => toastBus.push({ message, type: "success", title }),
  error: (message: string, title?: string) => toastBus.push({ message, type: "error", title }),
};
