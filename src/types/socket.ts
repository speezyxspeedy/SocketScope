export type ConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export type MessageDirection = 'sent' | 'received' | 'system';

export type MessageFormat = 'json' | 'text' | 'binary';

export type EventType =
  | 'connection_established'
  | 'connection_closed'
  | 'message_sent'
  | 'message_received'
  | 'connection_error'
  | 'reconnect_attempt'
  | 'reconnect_failed'
  | 'ping_measured'
  | 'demo_started'
  | 'demo_stopped';

export type ActiveView =
  | 'inspector'
  | 'connections'
  | 'timeline'
  | 'performance'
  | 'history'
  | 'settings';

export type ThemeMode = 'dark' | 'light';

export interface ConnectionProfile {
  id: string;
  name: string;
  url: string;
  description: string;
  protocols?: string;
  isSample?: boolean;
  createdAt: number;
  updatedAt: number;
  lastConnectedAt?: number;
}

export interface SocketMessage {
  id: string;
  direction: MessageDirection;
  format: MessageFormat;
  payload: string;
  sizeBytes: number;
  timestamp: number;
  connectionId: string | null;
  connectionName: string;
  connectionUrl: string;
  isDemo: boolean;
  latencyMs?: number;
}

export interface SocketEvent {
  id: string;
  type: EventType;
  timestamp: number;
  summary: string;
  detail?: string;
  code?: number;
  connectionUrl: string;
  connectionName: string;
  isDemo: boolean;
}

export interface MessageTemplate {
  id: string;
  name: string;
  format: 'json' | 'text';
  payload: string;
  description?: string;
}

export interface ReconnectConfig {
  enabled: boolean;
  intervalMs: number;
  maxAttempts: number;
}

export interface ReconnectState {
  attempting: boolean;
  attempt: number;
  maxAttempts: number;
  nextRetryAt: number | null;
}

export interface LatencySample {
  timestamp: number;
  rttMs: number;
  pingId: string;
}

export interface ThroughputPoint {
  timestamp: number;
  sent: number;
  received: number;
}

export interface PerformanceMetrics {
  connectedSince: number | null;
  uptimeSeconds: number;
  sentCount: number;
  receivedCount: number;
  totalBytesSent: number;
  totalBytesReceived: number;
  totalBytes: number;
  avgMessageSizeBytes: number | null;
  latencySamples: LatencySample[];
  lastLatencyMs: number | null;
  avgLatencyMs: number | null;
  minLatencyMs: number | null;
  maxLatencyMs: number | null;
  throughputHistory: ThroughputPoint[];
}

export interface AppSettings {
  theme: ThemeMode;
  autoScroll: boolean;
  defaultReconnect: ReconnectConfig;
  sampleEchoUrl: string;
  maxHistoryItems: number;
  pingPayloadType: 'json_ping' | 'plain_ping';
}

export interface MessageFilterState {
  search: string;
  direction: 'all' | MessageDirection;
  format: 'all' | MessageFormat;
  connectionUrl: string;
}
