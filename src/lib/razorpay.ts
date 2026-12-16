import { api } from "./api";
import type { PaymentConfigDto, RazorpayHandlerResponse } from "../types/api";

/**
 * Minimal loader for https://checkout.razorpay.com/v1/checkout.js.
 * The script is cached after the first load; failures resolve to false so the
 * caller can fall back to the built-in gateway instead of hanging checkout.
 */
let scriptPromise: Promise<boolean> | null = null;

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      close: () => void;
    };
  }
}

/** The Checkout modal currently on screen, so a page teardown can dismiss it. */
let openModal: { close: () => void } | null = null;

/**
 * Closes the Razorpay modal opened by {@link openRazorpayCheckout}, if any.
 * Call it from an unmount cleanup: navigating away must not leave the gateway
 * overlay up (its late `resolve(null)` is treated as an app-side close by the
 * caller, which then skips the "your seats are still reserved" toast).
 */
export function closeRazorpayCheckout(): void {
  const modal = openModal;
  openModal = null;
  try {
    modal?.close();
  } catch {
    /* already gone */
  }
}

export function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
}

/** Razorpay capability as the server sees it (cached for the session). */
export async function fetchPaymentConfig(): Promise<PaymentConfigDto> {
  const { data } = await api.get<PaymentConfigDto>("/api/payments/config", {
    skipErrorToast: true,
  });
  return data;
}

export interface OpenCheckoutArgs {
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency: string;
  name: string;
  description: string;
  prefill?: { name?: string; email?: string; contact?: string };
}

/**
 * Opens Razorpay Checkout for a server-created order and resolves with the
 * handler's signature triple (or null if the customer dismissed the modal).
 */
export async function openRazorpayCheckout(
  args: OpenCheckoutArgs,
): Promise<RazorpayHandlerResponse | null> {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error("Could not load Razorpay Checkout. Check your connection.");
  }

  return new Promise<RazorpayHandlerResponse | null>((resolve) => {
    let instance: { open: () => void; close: () => void } | null = null;

    // Single exit point: drops our handle so a later close() is a no-op.
    const settle = (value: RazorpayHandlerResponse | null) => {
      if (openModal === instance) openModal = null;
      resolve(value);
    };

    const options: Record<string, unknown> = {
      key: args.keyId,
      order_id: args.orderId,
      amount: args.amountPaise,
      currency: args.currency,
      name: args.name,
      description: args.description,
      prefill: args.prefill ?? {},
      theme: { color: "#f5b301" },
      handler: (response: RazorpayHandlerResponse) => settle(response),
      modal: {
        ondismiss: () => settle(null),
      },
    };
    instance = new window.Razorpay!(options);
    openModal = instance;
    instance.open();
  });
}
