import { Client, type IMessage } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { API_URL } from "./api";
import type { SeatEvent } from "../types/api";

export interface RealtimeHandle {
  close(): void;
}

/**
 * Subscribes to a show's live seat feed over STOMP/SockJS.
 *
 * Returns a handle immediately; `onStatus` reports whether the socket actually
 * connected so the caller can fall back to polling if it never does.
 */
export function subscribeSeats(
  showId: number,
  onEvent: (event: SeatEvent) => void,
  onStatus: (connected: boolean) => void,
): RealtimeHandle {
  let closed = false;
  let client: Client | null = null;

  try {
    client = new Client({
      webSocketFactory: () =>
        // API_URL is "" for same-origin builds → the relative "/ws" path.
        new SockJS(`${API_URL}/ws`) as unknown as WebSocket,
      reconnectDelay: 4000,
      heartbeatIncoming: 25000,
      heartbeatOutgoing: 25000,
      onConnect: () => {
        if (closed || !client) return;
        onStatus(true);
        client.subscribe(
          `/topic/shows/${showId}/seats`,
          (message: IMessage) => {
            try {
              onEvent(JSON.parse(message.body) as SeatEvent);
            } catch {
              /* malformed frame — the next poll will reconcile the map */
            }
          },
        );
      },
      onDisconnect: () => {
        if (!closed) onStatus(false);
      },
      onStompError: () => {
        if (!closed) onStatus(false);
      },
      // An abnormal drop (network blip, server restart) fires these instead of
      // onDisconnect — without them `live` would stay true and the caller would
      // keep trusting a dead socket. onConnect reports `true` again on the
      // automatic reconnect, so the status just dips false → true.
      onWebSocketClose: () => {
        if (!closed) onStatus(false);
      },
      onWebSocketError: () => {
        if (!closed) onStatus(false);
      },
    });
    client.activate();
  } catch {
    onStatus(false);
  }

  return {
    close() {
      closed = true;
      void client?.deactivate();
    },
  };
}
