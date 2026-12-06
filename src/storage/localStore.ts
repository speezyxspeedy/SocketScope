import {
  AppSettings,
  ConnectionProfile,
  MessageTemplate,
  SocketEvent,
  SocketMessage,
} from '../types/socket';

const STORAGE_KEYS = {
  CONNECTIONS: 'socketscope:connections:v1',
  HISTORY: 'socketscope:history:v1',
  EVENTS: 'socketscope:events:v1',
  TEMPLATES: 'socketscope:templates:v1',
  SETTINGS: 'socketscope:settings:v1',
} as const;

export const DEFAULT_SAMPLE_ECHO_URL = 'wss://echo.websocket.org';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  autoScroll: true,
  defaultReconnect: {
    enabled: false,
    intervalMs: 3000,
    maxAttempts: 5,
  },
  sampleEchoUrl: DEFAULT_SAMPLE_ECHO_URL,
  maxHistoryItems: 1000,
  pingPayloadType: 'json_ping',
};

export function createDefaultConnections(sampleUrl = DEFAULT_SAMPLE_ECHO_URL): ConnectionProfile[] {
  const now = Date.now();
  return [
    {
      id: 'sample_echo_public',
      name: 'Public Echo Server (Sample)',
      url: sampleUrl,
      description:
        'Publicly available WebSocket echo endpoint. Echoes sent text and JSON frames back for real connection testing.',
      isSample: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sample_postman_echo',
      name: 'Postman Raw Echo (Alt Sample)',
      url: 'wss://ws.postman-echo.com/raw',
      description:
        'Alternative public raw WebSocket echo server if the primary echo endpoint is unavailable.',
      isSample: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sample_local_dev',
      name: 'Local Dev Server',
      url: 'ws://localhost:8080/ws',
      description: 'Local WebSocket backend template for development environments.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export const DEFAULT_TEMPLATES: MessageTemplate[] = [
  {
    id: 'tpl_ping',
    name: 'App Ping',
    format: 'json',
    description: 'Application-level ping frame for RTT measurement',
    payload: JSON.stringify(
      {
        type: 'ping',
        timestamp: Date.now(),
        client: 'SocketScope',
      },
      null,
      2
    ),
  },
  {
    id: 'tpl_subscribe',
    name: 'Subscribe Channel',
    format: 'json',
    description: 'Standard pub/sub channel subscription frame',
    payload: JSON.stringify(
      {
        action: 'subscribe',
        channel: 'events.live',
        filters: {
          severity: ['warn', 'error'],
        },
      },
      null,
      2
    ),
  },
  {
    id: 'tpl_rpc',
    name: 'JSON-RPC Request',
    format: 'json',
    description: 'JSON-RPC 2.0 method invocation',
    payload: JSON.stringify(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'session.getStatus',
        params: {
          includeMetrics: true,
        },
      },
      null,
      2
    ),
  },
  {
    id: 'tpl_text_hello',
    name: 'Plain Text Probe',
    format: 'text',
    description: 'Simple UTF-8 text message',
    payload: 'Hello from SocketScope',
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export const localStore = {
  loadSettings(): AppSettings {
    const saved = safeRead<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, {});
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      defaultReconnect: {
        ...DEFAULT_SETTINGS.defaultReconnect,
        ...(saved.defaultReconnect ?? {}),
      },
    };
  },

  saveSettings(settings: AppSettings): void {
    safeWrite(STORAGE_KEYS.SETTINGS, settings);
  },

  loadConnections(sampleEchoUrl?: string): ConnectionProfile[] {
    const saved = safeRead<ConnectionProfile[] | null>(STORAGE_KEYS.CONNECTIONS, null);
    if (!saved || !Array.isArray(saved) || saved.length === 0) {
      const defaults = createDefaultConnections(sampleEchoUrl ?? DEFAULT_SAMPLE_ECHO_URL);
      safeWrite(STORAGE_KEYS.CONNECTIONS, defaults);
      return defaults;
    }
    return saved;
  },

  saveConnections(profiles: ConnectionProfile[]): void {
    safeWrite(STORAGE_KEYS.CONNECTIONS, profiles);
  },

  loadHistory(): SocketMessage[] {
    const saved = safeRead<SocketMessage[]>(STORAGE_KEYS.HISTORY, []);
    // Enforce invariant: never load simulated demo messages into persistent real history
    return Array.isArray(saved) ? saved.filter((m) => !m.isDemo) : [];
  },

  saveHistory(messages: SocketMessage[], maxItems: number): void {
    const realOnly = messages.filter((m) => !m.isDemo).slice(-maxItems);
    safeWrite(STORAGE_KEYS.HISTORY, realOnly);
  },

  clearHistory(): void {
    safeWrite(STORAGE_KEYS.HISTORY, []);
  },

  loadEvents(): SocketEvent[] {
    const saved = safeRead<SocketEvent[]>(STORAGE_KEYS.EVENTS, []);
    return Array.isArray(saved) ? saved.filter((e) => !e.isDemo) : [];
  },

  saveEvents(events: SocketEvent[], maxItems: number): void {
    const realOnly = events.filter((e) => !e.isDemo).slice(-maxItems);
    safeWrite(STORAGE_KEYS.EVENTS, realOnly);
  },

  clearEvents(): void {
    safeWrite(STORAGE_KEYS.EVENTS, []);
  },

  loadTemplates(): MessageTemplate[] {
    const saved = safeRead<MessageTemplate[] | null>(STORAGE_KEYS.TEMPLATES, null);
    if (!saved || !Array.isArray(saved) || saved.length === 0) {
      safeWrite(STORAGE_KEYS.TEMPLATES, DEFAULT_TEMPLATES);
      return DEFAULT_TEMPLATES;
    }
    return saved;
  },

  saveTemplates(templates: MessageTemplate[]): void {
    safeWrite(STORAGE_KEYS.TEMPLATES, templates);
  },
};
