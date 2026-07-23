/**
 * Backend endpoint paths — mapped to the FastAPI service in main.py.
 */
export const endpoints = {
  auth: {
    login: "/users/login",       // POST { username, password } -> { access_token, token_type }
    register: "/users/register", // POST { username, password } -> UserOut
    me: "/users/me",             // GET  -> UserOut
  },
  gestures: "/gestures",                       // GET, POST
  actions: "/actions",                         // GET, POST
  devices: "/devices",                         // GET, POST  (POST returns { id, device_id, api_key })
  gestureActionMap: "/gesture-action-maps",    // GET, POST
  actionDeviceMap: "/action-device-maps",      // GET, POST

  commands: "/commands",                       // GET -> CommandEvent[]
  commandById: (eventId: string) => `/commands/${eventId}`,
  commandIngest: "/commands/ingest",           // POST (signed)
  commandAck: "/commands/ack",                 // POST (device API key)

  deviceStatusEvents: "/devices/status-events",       // GET history of online/offline events
  deviceTelemetryEvents: "/devices/telemetry-events", // GET history of heartbeats (rssi/uptime)

  brokerStatus: "/broker/status", //GET current broker connection state

  brokerStatusEvents: "/broker/status-events", //GET broker connect/disconnect history

  health: "/health",

  // No WebSocket endpoint on the backend — live UI polls REST instead.
  wsPath: "",
} as const;
