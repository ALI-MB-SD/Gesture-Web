export type Gesture = {
  id: number;
  gesture_name?: string | null;
  pose: string;
  motion: string;
  pose_key: string;
  motion_key: string;
  enabled: boolean;
};

export type Action = {
  id: number;
  action_code: string;
  description?: string | null;
  enabled: boolean;
};

export type Device = {
  id: number;
  device_id: string;
  name?: string | null;
  device_type?: string | null;
  enabled: boolean;
  api_key: string;

  status?: string | null;                 // "online" | "offline" | null
  status_changed_at?: string | null;
  online_since?: string | null;
  offline_at?: string | null;

  current_wifi_rssi?: number | null;
  current_wifi_quality?: string | null;
  current_uptime_seconds?: number | null;
};

export type GestureActionMap = {
  id: number;
  gesture_id: number;
  action_id: number;
  enabled: boolean;
};

export type ActionDeviceMap = {
  id: number;
  action_id: number;
  device_id: number;
  enabled: boolean;
};

/** Derived (client-side) view combining Device + telemetry for status screens. */
export type DeviceStatus = {
  device_id: string;
  online: boolean;
  rssi: number;
  uptime_s: number;
  last_seen: string;
};

export type DeviceStatusEvent = {
  id: number;
  device_id: number;
  status: "online" | "offline";
  source: string;
  created_at: string;
};

export type DeviceTelemetryEvent = {
  id: number;
  device_id: number;
  wifi_rssi: number;
  wifi_quality: string;
  uptime_seconds: number;
  created_at: string;
};

/** Command log row returned by GET /commands. */
export type CommandLog = {
  id: number;
  event_id: string;
  session_id?: string | null;
  user_id?: number | null;
  gesture_id?: number | null;
  action_id?: number | null;
  target_device_id?: number | null;
  pose: string;
  motion: string;
  status: "pending" | "sent" | "acked" | "failed" | "timeout" | string;
  timestamp_ms?: number | null;
  sent_at?: string | null;
  acked_at?: string | null;
  created_at?: string | null;
};

export type BrokerStatus = {
  connected: boolean;
  port: number;
  tls_enabled?: boolean;
  last_connected_at?: string | null;
  last_disconnected_at?: string | null;
  client_connected?: boolean;
  subscriptions?: string[];
};

export type BrokerStatusEvent = {
  id: number;
  connected: boolean;
  source: string;
  reason?: string | null;
  host: string;
  port: number;
  created_at: string;
};

export type Heartbeat = {
  id: string;
  device_id: string;
  timestamp: string;
  rssi: number;
};

export type DeviceHistoryEvent = {
  timestamp: string;
  type: "online" | "offline";
};

export type User = {
  id: number;
  username: string;
  is_active: boolean;
};

export type LoginResponse = { access_token: string; token_type: string };

/** Backend has no WebSocket; kept for the shared client shape. */
export type WsMessage =
  | { type: "device_status"; payload: DeviceStatus }
  | { type: "command_log"; payload: CommandLog }
  | { type: "broker_event"; payload: BrokerStatusEvent }
  | { type: "heartbeat"; payload: Heartbeat };
