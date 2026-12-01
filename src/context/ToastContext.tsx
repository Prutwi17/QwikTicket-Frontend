import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toastBus, type ToastItem } from "../lib/toastBus";

interface ToastContextValue {
  dismiss(id: number): void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const LIFETIME_MS = 4500;

/** Renders the toast queue raised by the axios layer and by pages directly. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const off = toastBus.subscribe((toast) => {
      setItems((prev) => [...prev, toast]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== toast.id));
      }, LIFETIME_MS);
    });
    return () => {
      off();
    };
  }, []);

  const dismiss = (id: number) => setItems((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ dismiss }}>
      {children}
      <div className="toast-host" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <div>
              {t.title ? <strong>{t.title}</strong> : null}
              {t.title ? <br /> : null}
              {t.message}
            </div>
            <button
              type="button"
              className="toast-close"
              aria-label="Dismiss"
              onClick={() => dismiss(t.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
