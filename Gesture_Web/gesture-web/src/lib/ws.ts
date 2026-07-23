import { useEffect, useSyncExternalStore } from "react";
import { endpoints } from "./api-endpoints";
import { getBackendUrl, getToken } from "./auth";
import type { WsMessage } from "./types";

type Listener = (msg: WsMessage) => void;
type StateListener = (state: WsState) => void;
export type WsState = "connecting" | "open" | "closed";

let socket: WebSocket | null = null;
let listeners = new Set<Listener>();
let stateListeners = new Set<StateListener>();
let state: WsState = "closed";
let reconnectDelay = 1000;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let shouldConnect = false;

function setState(s: WsState) {
  state = s;
  stateListeners.forEach((l) => l(s));
}

function connect() {
  if (typeof window === "undefined") return;
  if (!shouldConnect) return;
  if (!endpoints.wsPath) {
    // Backend has no WebSocket endpoint — nothing to connect to.
    setState("closed");
    return;
  }
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;

  const base = getBackendUrl().replace(/^http/, "ws");
  const token = getToken();
  const url = `${base}${endpoints.wsPath}${token ? `?token=${encodeURIComponent(token)}` : ""}`;

  setState("connecting");
  try {
    socket = new WebSocket(url);
  } catch {
    scheduleReconnect();
    return;
  }

  socket.onopen = () => {
    reconnectDelay = 1000;
    setState("open");
  };
  socket.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data) as WsMessage;
      listeners.forEach((l) => l(msg));
    } catch {
      /* ignore */
    }
  };
  socket.onerror = () => { /* handled by onclose */ };
  socket.onclose = () => {
    setState("closed");
    socket = null;
    scheduleReconnect();
  };
}

function scheduleReconnect() {
  if (!shouldConnect) return;
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    reconnectDelay = Math.min(reconnectDelay * 1.6, 15000);
    connect();
  }, reconnectDelay);
}

export function startLiveChannel() {
  shouldConnect = true;
  connect();
}

export function stopLiveChannel() {
  shouldConnect = false;
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  if (socket) { socket.close(); socket = null; }
  setState("closed");
}

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function useWsState(): WsState {
  return useSyncExternalStore(
    (cb) => { stateListeners.add(cb); return () => { stateListeners.delete(cb); }; },
    () => state,
    () => "closed" as WsState,
  );
}

export function useLiveChannel<T extends WsMessage["type"]>(
  type: T,
  handler: (payload: Extract<WsMessage, { type: T }>["payload"]) => void,
) {
  useEffect(() => {
    return subscribe((msg) => {
      if (msg.type === type) {
        (handler as (p: unknown) => void)(msg.payload);
      }
    });
  }, [type, handler]);
}
