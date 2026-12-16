import axios, { AxiosError } from "axios";
import type { ApiErrorBody, AuthResponse } from "../types/api";
import { clearSession, loadSession, notifyAuthExpired, saveSession } from "./session";
import { toastBus } from "./toastBus";

/** Base URL comes from VITE_API_URL (see .env.example). Empty = same-origin:
 *  relative paths (/api/...) then go straight through, served either by the
 *  dev proxy or by whatever proxies /api + /ws in production. */
export const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

declare module "axios" {
  export interface AxiosRequestConfig {
    /** Skip the automatic error toast (callers that render their own message). */
    skipErrorToast?: boolean;
    /** Internal: marks a request that has already been retried after a token refresh. */
    _retried?: boolean;
  }
}

export const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

/* ------------------------------------------------------------------ */
/* Request: attach bearer token                                        */
/* ------------------------------------------------------------------ */
api.interceptors.request.use((config) => {
  const session = loadSession();
  if (session?.accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${session.accessToken}`;
  }
  return config;
});

/* ------------------------------------------------------------------ */
/* Response: silent refresh on 401, then error → toast                  */
/* ------------------------------------------------------------------ */
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const session = loadSession();
  if (!session?.refreshToken) return null;
  try {
    // Plain axios: deliberately bypasses these interceptors.
    const res = await axios.post<AuthResponse>(
      `${API_URL}/api/auth/refresh`,
      { refreshToken: session.refreshToken },
      { headers: { "Content-Type": "application/json" } },
    );
    saveSession(res.data);
    return res.data.accessToken;
  } catch (err) {
    // Only a definitive rejection from the auth server invalidates the session;
    // a transient network failure / 5xx must not destroy a valid refresh token.
    if (
      axios.isAxiosError(err) &&
      err.response &&
      err.response.status >= 400 &&
      err.response.status < 500
    ) {
      clearSession();
      return null;
    }
    throw err; // caller fails this one request, session intact
  }
}

function messageFrom(error: AxiosError<ApiErrorBody>): string {
  const data = error.response?.data;
  if (data?.message) return data.message;
  if (error.response?.status) return `Something went wrong (${error.response.status}).`;
  if (error.code === "ERR_NETWORK") return "Cannot reach the server. Is the backend running?";
  return "Request failed. Please try again.";
}

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError<ApiErrorBody>(error)) return Promise.reject(error);

    const config = error.config;
    const status = error.response?.status;
    const url = config?.url ?? "";
    const isAuthEndpoint = /\/api\/auth\/(login|register|refresh)(\/|$)/.test(url);

    if (status === 401 && config && !config._retried && !isAuthEndpoint) {
      config._retried = true;
      if (!refreshInFlight) {
        refreshInFlight = refreshAccessToken().finally(() => {
          refreshInFlight = null;
        });
      }
      let token: string | null = null;
      let refreshErrored = false;
      try {
        token = await refreshInFlight;
      } catch {
        // Transient refresh failure (network/5xx): the session survives —
        // only a definitive 4xx clears it inside refreshAccessToken.
        refreshErrored = true;
      }
      if (token) {
        // The retry still carries the Authorization header that was attached when
        // the request was first built, and the request interceptor deliberately
        // does not overwrite an existing one — so the refreshed token has to be
        // applied here, or the retry sends the expired token again.
        config.headers.Authorization = `Bearer ${token}`;
        return api.request(config);
      }

      if (refreshErrored) {
        // Couldn't confirm anything about the session — fail this one request
        // without logging the user out.
        if (!config.skipErrorToast) {
          toastBus.push({ message: "Could not refresh your session. Please try again.", type: "error" });
        }
        return Promise.reject(error);
      }

      // Refresh failed: drop the session and let the app prompt for login.
      // Seat holds live in their own context + localStorage, so nothing is lost.
      notifyAuthExpired();
      if (!config.skipErrorToast) {
        toastBus.push({ message: "Your session expired. Please sign in again.", type: "info" });
      }
      return Promise.reject(error);
    }

    if (!config?.skipErrorToast) {
      toastBus.push({ message: messageFrom(error), type: "error" });
    }
    return Promise.reject(error);
  },
);

/** Extract the HTTP status of an axios error (undefined when the network is down). */
export function statusOf(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

/** Extract the server's `message` from an axios error. */
export function messageOf(error: unknown): string | undefined {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return undefined;
  return error.response?.data?.message;
}
