import { MessageFormat, SocketEvent, SocketMessage } from '../types/socket';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getUtf8ByteSize(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return text.length;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${h}:${m}:${s}.${ms}`;
}

export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const month = date.toLocaleString('en-US', { month: 'short' });
  const day = String(date.getDate()).padStart(2, '0');
  return `${month} ${day}, ${formatTime(timestamp)}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function validateWebSocketUrl(rawUrl: string): { valid: boolean; error?: string; warning?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Enter a WebSocket URL starting with ws:// or wss://' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Malformed URL. Example: wss://echo.websocket.org' };
  }

  if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') {
    return {
      valid: false,
      error: `Unsupported protocol "${parsed.protocol}". WebSocket URLs must use ws:// or wss://`,
    };
  }

  if (!parsed.hostname) {
    return { valid: false, error: 'WebSocket URL must include a valid hostname.' };
  }

  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    parsed.protocol === 'ws:' &&
    parsed.hostname !== 'localhost' &&
    parsed.hostname !== '127.0.0.1'
  ) {
    return {
      valid: true,
      warning:
        'Browsers often block insecure ws:// connections from HTTPS pages. Use wss:// if the connection fails.',
    };
  }

  return { valid: true };
}

export interface JsonValidationResult {
  valid: boolean;
  parsed?: unknown;
  formatted?: string;
  error?: string;
}

export function validateJsonString(input: string): JsonValidationResult {
  if (!input.trim()) {
    return { valid: false, error: 'Payload is empty.' };
  }
  try {
    const parsed = JSON.parse(input);
    return {
      valid: true,
      parsed,
      formatted: JSON.stringify(parsed, null, 2),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return { valid: false, error: message };
  }
}

export function detectPayloadFormat(payload: string): MessageFormat {
  const trimmed = payload.trim();
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      JSON.parse(trimmed);
      return 'json';
    } catch {
      return 'text';
    }
  }
  return 'text';
}

export function describeCloseCode(code: number): string {
  const map: Record<number, string> = {
    1000: 'Normal Closure',
    1001: 'Going Away',
    1002: 'Protocol Error',
    1003: 'Unsupported Data',
    1005: 'No Status Received',
    1006: 'Abnormal Closure (network drop, refused, or TLS/CORS block)',
    1007: 'Invalid Frame Payload Data',
    1008: 'Policy Violation',
    1009: 'Message Too Big',
    1010: 'Mandatory Extension Missing',
    1011: 'Internal Server Error',
    1012: 'Service Restart',
    1013: 'Try Again Later',
    1015: 'TLS Handshake Failure',
  };
  return map[code] ?? 'Closed';
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportMessagesAsJson(messages: SocketMessage[], filenamePrefix = 'socketscope-messages'): void {
  const payload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      count: messages.length,
      messages: messages.map((m) => ({
        id: m.id,
        timestamp: new Date(m.timestamp).toISOString(),
        direction: m.direction,
        format: m.format,
        sizeBytes: m.sizeBytes,
        connectionName: m.connectionName,
        connectionUrl: m.connectionUrl,
        isDemo: m.isDemo,
        latencyMs: m.latencyMs ?? null,
        payload: m.payload,
      })),
    },
    null,
    2
  );
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  triggerFileDownload(payload, `${filenamePrefix}-${stamp}.json`, 'application/json;charset=utf-8');
}

function escapeCsvCell(value: string): string {
  if (value.includes('"') || value.includes(',') || value.includes('\n') || value.includes('\r')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportMessagesAsCsv(messages: SocketMessage[], filenamePrefix = 'socketscope-messages'): void {
  const headers = [
    'id',
    'timestamp',
    'direction',
    'format',
    'size_bytes',
    'connection_name',
    'connection_url',
    'is_demo',
    'latency_ms',
    'payload',
  ];
  const rows = messages.map((m) =>
    [
      m.id,
      new Date(m.timestamp).toISOString(),
      m.direction,
      m.format,
      String(m.sizeBytes),
      m.connectionName,
      m.connectionUrl,
      String(m.isDemo),
      m.latencyMs !== undefined ? String(m.latencyMs) : '',
      m.payload,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  triggerFileDownload(csv, `${filenamePrefix}-${stamp}.csv`, 'text/csv;charset=utf-8');
}

export function exportEventsAsJson(events: SocketEvent[], filenamePrefix = 'socketscope-timeline'): void {
  const payload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      count: events.length,
      events: events.map((e) => ({
        ...e,
        timestampIso: new Date(e.timestamp).toISOString(),
      })),
    },
    null,
    2
  );
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  triggerFileDownload(payload, `${filenamePrefix}-${stamp}.json`, 'application/json;charset=utf-8');
}
