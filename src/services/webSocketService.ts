import {
  ConnectionStatus,
  LatencySample,
  ReconnectConfig,
  ReconnectState,
  SocketEvent,
  SocketMessage,
} from '../types/socket';
import {
  createId,
  describeCloseCode,
  detectPayloadFormat,
  getUtf8ByteSize,
  validateWebSocketUrl,
} from '../utils/formatters';

export interface WebSocketServiceCallbacks {
  onStatusChange: (status: ConnectionStatus, errorMessage: string | null) => void;
  onMessage: (message: SocketMessage) => void;
  onEvent: (event: SocketEvent) => void;
  onLatencyMeasured: (sample: LatencySample) => void;
  onReconnectStateChange: (state: ReconnectState) => void;
}

export interface ConnectOptions {
  url: string;
  connectionId: string | null;
  connectionName: string;
  protocols?: string;
  reconnect: ReconnectConfig;
}

interface PendingPing {
  pingId: string;
  sentAtPerf: number;
}

const DEMO_SAMPLE_FRAMES: Array<() => string> = [
  () =>
    JSON.stringify({
      event: 'telemetry.tick',
      service: 'edge-gateway-02',
      cpuLoad: Number((0.28 + Math.random() * 0.34).toFixed(2)),
      activeSockets: 1420 + Math.floor(Math.random() * 65),
      region: 'us-west-2',
      simulated: true,
      ts: new Date().toISOString(),
    }),
  () =>
    JSON.stringify({
      event: 'queue.job.completed',
      jobId: `job_${Math.random().toString(36).slice(2, 8)}`,
      worker: 'worker-pool-b',
      durationMs: 42 + Math.floor(Math.random() * 140),
      status: 'ok',
      simulated: true,
    }),
  () =>
    JSON.stringify({
      event: 'market.quote',
      symbol: ['ETH-USD', 'BTC-USD', 'SOL-USD'][Math.floor(Math.random() * 3)],
      bid: Number((2410.5 + Math.random() * 18).toFixed(2)),
      ask: Number((2411.2 + Math.random() * 18).toFixed(2)),
      sequence: Math.floor(Date.now() / 1000) % 100000,
      simulated: true,
    }),
  () =>
    JSON.stringify({
      event: 'session.heartbeat',
      status: 'healthy',
      serverTime: new Date().toISOString(),
      simulated: true,
    }),
];

export class WebSocketService {
  private ws: WebSocket | null = null;
  private callbacks: WebSocketServiceCallbacks;
  private currentOptions: ConnectOptions | null = null;
  private reconnectConfig: ReconnectConfig = {
    enabled: false,
    intervalMs: 3000,
    maxAttempts: 5,
  };
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private manualDisconnect = false;
  private hadError = false;
  private pendingPings: Map<string, PendingPing> = new Map();

  // Isolated Demo Mode state
  private isDemoActive = false;
  private demoStreamTimer: ReturnType<typeof setInterval> | null = null;
  private demoReplyTimers: Set<ReturnType<typeof setTimeout>> = new Set();
  private demoFrameCursor = 0;

  constructor(callbacks: WebSocketServiceCallbacks) {
    this.callbacks = callbacks;
  }

  public updateReconnectConfig(config: ReconnectConfig): void {
    this.reconnectConfig = { ...config };
    if (this.currentOptions) {
      this.currentOptions = { ...this.currentOptions, reconnect: { ...config } };
    }
    if (!config.enabled && this.reconnectTimer) {
      this.clearReconnectTimer();
      this.callbacks.onReconnectStateChange({
        attempting: false,
        attempt: 0,
        maxAttempts: config.maxAttempts,
        nextRetryAt: null,
      });
    }
  }

  public getIsDemoActive(): boolean {
    return this.isDemoActive;
  }

  public getReadyState(): number {
    if (this.isDemoActive) return WebSocket.OPEN;
    return this.ws ? this.ws.readyState : WebSocket.CLOSED;
  }

  public connect(options: ConnectOptions): void {
    // Stop demo mode cleanly if running
    if (this.isDemoActive) {
      this.stopDemo(false);
    }

    const validation = validateWebSocketUrl(options.url);
    if (!validation.valid) {
      const msg = validation.error ?? 'Invalid WebSocket URL';
      this.callbacks.onStatusChange('error', msg);
      this.callbacks.onEvent({
        id: createId('evt'),
        type: 'connection_error',
        timestamp: Date.now(),
        summary: 'Invalid WebSocket URL',
        detail: msg,
        connectionUrl: options.url,
        connectionName: options.connectionName,
        isDemo: false,
      });
      return;
    }

    this.clearReconnectTimer();
    this.teardownSocket(true);

    this.manualDisconnect = false;
    this.hadError = false;
    this.reconnectAttempt = 0;
    this.currentOptions = { ...options, url: options.url.trim() };
    this.reconnectConfig = { ...options.reconnect };

    this.callbacks.onReconnectStateChange({
      attempting: false,
      attempt: 0,
      maxAttempts: this.reconnectConfig.maxAttempts,
      nextRetryAt: null,
    });

    this.openSocketInstance(this.currentOptions);
  }

  private openSocketInstance(options: ConnectOptions): void {
    this.callbacks.onStatusChange(
      this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting',
      null
    );

    const parsedProtocols = options.protocols
      ? options.protocols
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean)
      : undefined;

    let socket: WebSocket;
    try {
      socket =
        parsedProtocols && parsedProtocols.length > 0
          ? new WebSocket(options.url, parsedProtocols)
          : new WebSocket(options.url);
    } catch (err) {
      const errText =
        err instanceof Error
          ? err.message
          : 'Failed to construct WebSocket connection.';
      this.callbacks.onStatusChange('error', errText);
      this.callbacks.onEvent({
        id: createId('evt'),
        type: 'connection_error',
        timestamp: Date.now(),
        summary: 'WebSocket initialization failed',
        detail: errText,
        connectionUrl: options.url,
        connectionName: options.connectionName,
        isDemo: false,
      });
      return;
    }

    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket) return;
      this.hadError = false;
      this.reconnectAttempt = 0;
      this.clearReconnectTimer();
      this.callbacks.onReconnectStateChange({
        attempting: false,
        attempt: 0,
        maxAttempts: this.reconnectConfig.maxAttempts,
        nextRetryAt: null,
      });
      this.callbacks.onStatusChange('connected', null);

      const now = Date.now();
      const protocolNote = socket.protocol ? ` (subprotocol: ${socket.protocol})` : '';
      this.callbacks.onEvent({
        id: createId('evt'),
        type: 'connection_established',
        timestamp: now,
        summary: `Connected to ${options.url}`,
        detail: `WebSocket handshake succeeded${protocolNote}.`,
        connectionUrl: options.url,
        connectionName: options.connectionName,
        isDemo: false,
      });

      this.callbacks.onMessage({
        id: createId('msg'),
        direction: 'system',
        format: 'text',
        payload: `Connected to ${options.url}${protocolNote}`,
        sizeBytes: 0,
        timestamp: now,
        connectionId: options.connectionId,
        connectionName: options.connectionName,
        connectionUrl: options.url,
        isDemo: false,
      });
    };

    socket.onmessage = (event: MessageEvent) => {
      if (this.ws !== socket) return;
      const now = Date.now();
      const handlePayload = (payload: string, isBinary: boolean, byteLength?: number) => {
        const format = isBinary ? 'binary' : detectPayloadFormat(payload);
        const sizeBytes = byteLength ?? getUtf8ByteSize(payload);
        const measuredLatency = this.tryMatchPingReply(payload, now);

        this.callbacks.onMessage({
          id: createId('msg'),
          direction: 'received',
          format,
          payload,
          sizeBytes,
          timestamp: now,
          connectionId: options.connectionId,
          connectionName: options.connectionName,
          connectionUrl: options.url,
          isDemo: false,
          latencyMs: measuredLatency,
        });

        this.callbacks.onEvent({
          id: createId('evt'),
          type: 'message_received',
          timestamp: now,
          summary: `Received ${format.toUpperCase()} frame (${sizeBytes} B)`,
          detail: payload.length > 160 ? `${payload.slice(0, 160)}…` : payload,
          connectionUrl: options.url,
          connectionName: options.connectionName,
          isDemo: false,
        });
      };

      if (typeof event.data === 'string') {
        handlePayload(event.data, false);
      } else if (event.data instanceof Blob) {
        const blobSize = event.data.size;
        event.data
          .text()
          .then((text) => handlePayload(text, true, blobSize))
          .catch(() => handlePayload(`[Binary Blob: ${blobSize} bytes]`, true, blobSize));
      } else if (event.data instanceof ArrayBuffer) {
        const decoded = new TextDecoder('utf-8', { fatal: false }).decode(event.data);
        handlePayload(decoded, true, event.data.byteLength);
      } else {
        handlePayload(String(event.data), false);
      }
    };

    socket.onerror = () => {
      if (this.ws !== socket) return;
      this.hadError = true;
      const detail =
        'Connection error occurred. The server may be unreachable, refused the handshake, or blocked by TLS/network policy.';
      this.callbacks.onStatusChange('error', detail);
      this.callbacks.onEvent({
        id: createId('evt'),
        type: 'connection_error',
        timestamp: Date.now(),
        summary: `Connection error on ${options.url}`,
        detail,
        connectionUrl: options.url,
        connectionName: options.connectionName,
        isDemo: false,
      });
    };

    socket.onclose = (event: CloseEvent) => {
      if (this.ws !== socket) return;
      this.ws = null;
      this.pendingPings.clear();

      const now = Date.now();
      const reasonDesc = event.reason ? `${event.reason} — ` : '';
      const codeDesc = `${event.code} ${describeCloseCode(event.code)}`;
      const fullReason = `${reasonDesc}${codeDesc}`;

      this.callbacks.onEvent({
        id: createId('evt'),
        type: 'connection_closed',
        timestamp: now,
        summary: this.manualDisconnect
          ? `Disconnected from ${options.url}`
          : `Connection closed (${event.code})`,
        detail: fullReason,
        code: event.code,
        connectionUrl: options.url,
        connectionName: options.connectionName,
        isDemo: false,
      });

      this.callbacks.onMessage({
        id: createId('msg'),
        direction: 'system',
        format: 'text',
        payload: this.manualDisconnect
          ? `Disconnected (${codeDesc})`
          : `Connection closed: ${fullReason}`,
        sizeBytes: 0,
        timestamp: now,
        connectionId: options.connectionId,
        connectionName: options.connectionName,
        connectionUrl: options.url,
        isDemo: false,
      });

      if (!this.manualDisconnect && this.reconnectConfig.enabled) {
        this.scheduleReconnect(options, fullReason);
      } else {
        const finalStatus: ConnectionStatus =
          !this.manualDisconnect && (this.hadError || !event.wasClean)
            ? 'error'
            : 'disconnected';
        const errMessage =
          finalStatus === 'error'
            ? `Unable to maintain connection (${codeDesc}). Verify the endpoint URL or try an alternative server.`
            : null;
        this.callbacks.onStatusChange(finalStatus, errMessage);
      }
    };
  }

  private scheduleReconnect(options: ConnectOptions, lastReason: string): void {
    const maxAttempts = Math.max(1, this.reconnectConfig.maxAttempts);
    if (this.reconnectAttempt >= maxAttempts) {
      this.callbacks.onReconnectStateChange({
        attempting: false,
        attempt: this.reconnectAttempt,
        maxAttempts,
        nextRetryAt: null,
      });
      this.callbacks.onStatusChange(
        'error',
        `Reconnection failed after ${maxAttempts} attempt${maxAttempts === 1 ? '' : 's'} (${lastReason}).`
      );
      this.callbacks.onEvent({
        id: createId('evt'),
        type: 'reconnect_failed',
        timestamp: Date.now(),
        summary: `Reconnection exhausted (${maxAttempts}/${maxAttempts})`,
        detail: lastReason,
        connectionUrl: options.url,
        connectionName: options.connectionName,
        isDemo: false,
      });
      return;
    }

    this.reconnectAttempt += 1;
    const delayMs = Math.max(500, this.reconnectConfig.intervalMs);
    const nextRetryAt = Date.now() + delayMs;

    this.callbacks.onStatusChange('reconnecting', null);
    this.callbacks.onReconnectStateChange({
      attempting: true,
      attempt: this.reconnectAttempt,
      maxAttempts,
      nextRetryAt,
    });

    this.callbacks.onEvent({
      id: createId('evt'),
      type: 'reconnect_attempt',
      timestamp: Date.now(),
      summary: `Scheduled reconnect ${this.reconnectAttempt}/${maxAttempts} in ${(delayMs / 1000).toFixed(1)}s`,
      detail: options.url,
      connectionUrl: options.url,
      connectionName: options.connectionName,
      isDemo: false,
    });

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.manualDisconnect || !this.currentOptions) return;
      this.openSocketInstance(this.currentOptions);
    }, delayMs);
  }

  public manualReconnect(): boolean {
    if (this.isDemoActive) {
      this.startDemo();
      return true;
    }
    if (!this.currentOptions) return false;
    this.connect({
      ...this.currentOptions,
      reconnect: this.reconnectConfig,
    });
    return true;
  }

  public disconnect(): void {
    if (this.isDemoActive) {
      this.stopDemo(true);
      return;
    }

    this.manualDisconnect = true;
    this.clearReconnectTimer();
    this.callbacks.onReconnectStateChange({
      attempting: false,
      attempt: 0,
      maxAttempts: this.reconnectConfig.maxAttempts,
      nextRetryAt: null,
    });

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      this.ws.close(1000, 'Client disconnected');
    } else {
      this.teardownSocket(true);
      this.callbacks.onStatusChange('disconnected', null);
    }
  }

  public send(payload: string, expectedFormat?: 'json' | 'text'): { ok: boolean; error?: string } {
    if (this.isDemoActive) {
      return this.sendDemoMessage(payload, expectedFormat);
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.currentOptions) {
      return { ok: false, error: 'Cannot send message while disconnected.' };
    }

    try {
      this.ws.send(payload);
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Failed to send frame.';
      return { ok: false, error: errText };
    }

    const now = Date.now();
    const format = expectedFormat ?? detectPayloadFormat(payload);
    const sizeBytes = getUtf8ByteSize(payload);

    this.callbacks.onMessage({
      id: createId('msg'),
      direction: 'sent',
      format,
      payload,
      sizeBytes,
      timestamp: now,
      connectionId: this.currentOptions.connectionId,
      connectionName: this.currentOptions.connectionName,
      connectionUrl: this.currentOptions.url,
      isDemo: false,
    });

    this.callbacks.onEvent({
      id: createId('evt'),
      type: 'message_sent',
      timestamp: now,
      summary: `Sent ${format.toUpperCase()} frame (${sizeBytes} B)`,
      detail: payload.length > 160 ? `${payload.slice(0, 160)}…` : payload,
      connectionUrl: this.currentOptions.url,
      connectionName: this.currentOptions.connectionName,
      isDemo: false,
    });

    return { ok: true };
  }

  public sendAppPing(mode: 'json_ping' | 'plain_ping' = 'json_ping'): { ok: boolean; error?: string } {
    const pingId = createId('ping');
    const payload =
      mode === 'json_ping'
        ? JSON.stringify({
            type: 'ping',
            pingId,
            sentAt: new Date().toISOString(),
            client: 'SocketScope',
          })
        : `PING:${pingId}`;

    // Keep pending pings bounded
    if (this.pendingPings.size > 20) {
      const oldestKey = this.pendingPings.keys().next().value;
      if (oldestKey) this.pendingPings.delete(oldestKey);
    }

    this.pendingPings.set(pingId, {
      pingId,
      sentAtPerf: performance.now(),
    });

    const result = this.send(payload, mode === 'json_ping' ? 'json' : 'text');
    if (!result.ok) {
      this.pendingPings.delete(pingId);
    }
    return result;
  }

  private tryMatchPingReply(payload: string, now: number): number | undefined {
    if (this.pendingPings.size === 0) return undefined;

    let matchedId: string | null = null;
    for (const pingId of this.pendingPings.keys()) {
      if (payload.includes(pingId)) {
        matchedId = pingId;
        break;
      }
    }

    if (!matchedId) {
      try {
        const parsed = JSON.parse(payload) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && parsed.type === 'pong') {
          const oldest = this.pendingPings.keys().next().value;
          if (oldest) matchedId = oldest;
        }
      } catch {
        if (payload.trim().toUpperCase().startsWith('PONG')) {
          const oldest = this.pendingPings.keys().next().value;
          if (oldest) matchedId = oldest;
        }
      }
    }

    if (!matchedId) return undefined;

    const pending = this.pendingPings.get(matchedId);
    this.pendingPings.delete(matchedId);
    if (!pending) return undefined;

    const rttMs = Math.max(1, Math.round(performance.now() - pending.sentAtPerf));
    this.callbacks.onLatencyMeasured({
      timestamp: now,
      rttMs,
      pingId: matchedId,
    });

    this.callbacks.onEvent({
      id: createId('evt'),
      type: 'ping_measured',
      timestamp: now,
      summary: `App-level RTT measured: ${rttMs} ms`,
      detail: `Matched ping frame ${matchedId}`,
      connectionUrl: this.isDemoActive
        ? 'demo://socketscope.sandbox/live'
        : this.currentOptions?.url ?? '',
      connectionName: this.isDemoActive
        ? 'Demo Mode (Simulated)'
        : this.currentOptions?.connectionName ?? '',
      isDemo: this.isDemoActive,
    });

    return rttMs;
  }

  // ==================== ISOLATED DEMO MODE ====================

  public startDemo(): void {
    // Disconnect any active real WebSocket so real and demo never coexist
    this.manualDisconnect = true;
    this.clearReconnectTimer();
    this.teardownSocket(true);
    this.clearDemoTimers();
    this.pendingPings.clear();

    this.isDemoActive = true;
    this.demoFrameCursor = 0;

    const now = Date.now();
    const demoUrl = 'demo://socketscope.sandbox/live';
    const demoName = 'Demo Mode (Simulated)';

    this.callbacks.onReconnectStateChange({
      attempting: false,
      attempt: 0,
      maxAttempts: this.reconnectConfig.maxAttempts,
      nextRetryAt: null,
    });
    this.callbacks.onStatusChange('connected', null);

    this.callbacks.onEvent({
      id: createId('evt'),
      type: 'demo_started',
      timestamp: now,
      summary: 'Simulated Demo Mode started',
      detail: 'Generating local simulated frames. Real connection history is untouched.',
      connectionUrl: demoUrl,
      connectionName: demoName,
      isDemo: true,
    });

    this.callbacks.onMessage({
      id: createId('msg'),
      direction: 'system',
      format: 'text',
      payload:
        'Demo Mode active (simulated local stream). Messages here are isolated and never saved into real connection history.',
      sizeBytes: 0,
      timestamp: now,
      connectionId: 'demo_sandbox',
      connectionName: demoName,
      connectionUrl: demoUrl,
      isDemo: true,
    });

    // Emit initial welcome frame
    const welcomeTimer = setTimeout(() => {
      this.demoReplyTimers.delete(welcomeTimer);
      if (!this.isDemoActive) return;
      this.emitDemoIncoming(
        JSON.stringify({
          event: 'connection.welcome',
          sessionId: createId('sess'),
          message: 'SocketScope simulated sandbox ready. Send any JSON or text message to inspect replies.',
          simulated: true,
        })
      );
    }, 350);
    this.demoReplyTimers.add(welcomeTimer);

    // Emit periodic simulated telemetry frames
    this.demoStreamTimer = setInterval(() => {
      if (!this.isDemoActive) return;
      const generator = DEMO_SAMPLE_FRAMES[this.demoFrameCursor % DEMO_SAMPLE_FRAMES.length];
      this.demoFrameCursor += 1;
      this.emitDemoIncoming(generator());
    }, 4200);
  }

  public stopDemo(emitCloseEvent = true): void {
    if (!this.isDemoActive) return;
    this.isDemoActive = false;
    this.clearDemoTimers();
    this.pendingPings.clear();

    if (emitCloseEvent) {
      const now = Date.now();
      this.callbacks.onEvent({
        id: createId('evt'),
        type: 'demo_stopped',
        timestamp: now,
        summary: 'Simulated Demo Mode stopped',
        detail: 'Returned to real WebSocket inspection mode.',
        connectionUrl: 'demo://socketscope.sandbox/live',
        connectionName: 'Demo Mode (Simulated)',
        isDemo: true,
      });
      this.callbacks.onStatusChange('disconnected', null);
    }
  }

  private sendDemoMessage(
    payload: string,
    expectedFormat?: 'json' | 'text'
  ): { ok: boolean; error?: string } {
    const now = Date.now();
    const demoUrl = 'demo://socketscope.sandbox/live';
    const demoName = 'Demo Mode (Simulated)';
    const format = expectedFormat ?? detectPayloadFormat(payload);
    const sizeBytes = getUtf8ByteSize(payload);

    this.callbacks.onMessage({
      id: createId('msg'),
      direction: 'sent',
      format,
      payload,
      sizeBytes,
      timestamp: now,
      connectionId: 'demo_sandbox',
      connectionName: demoName,
      connectionUrl: demoUrl,
      isDemo: true,
    });

    this.callbacks.onEvent({
      id: createId('evt'),
      type: 'message_sent',
      timestamp: now,
      summary: `Sent simulated ${format.toUpperCase()} frame (${sizeBytes} B)`,
      detail: payload.length > 160 ? `${payload.slice(0, 160)}…` : payload,
      connectionUrl: demoUrl,
      connectionName: demoName,
      isDemo: true,
    });

    // Simulate realistic server echo/ack reply
    const simulatedDelay = 24 + Math.floor(Math.random() * 48);
    const timer = setTimeout(() => {
      this.demoReplyTimers.delete(timer);
      if (!this.isDemoActive) return;

      let replyPayload: string;
      try {
        const parsed = JSON.parse(payload) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && parsed.type === 'ping') {
          replyPayload = JSON.stringify({
            type: 'pong',
            pingId: parsed.pingId ?? null,
            echoedAt: new Date().toISOString(),
            simulated: true,
          });
        } else {
          replyPayload = JSON.stringify({
            type: 'ack',
            status: 'received',
            echo: parsed,
            processedAt: new Date().toISOString(),
            simulated: true,
          });
        }
      } catch {
        if (payload.startsWith('PING:')) {
          replyPayload = `PONG:${payload.slice(5)}`;
        } else {
          replyPayload = `Echo (simulated): ${payload}`;
        }
      }

      this.emitDemoIncoming(replyPayload);
    }, simulatedDelay);

    this.demoReplyTimers.add(timer);
    return { ok: true };
  }

  private emitDemoIncoming(payload: string): void {
    const now = Date.now();
    const demoUrl = 'demo://socketscope.sandbox/live';
    const demoName = 'Demo Mode (Simulated)';
    const format = detectPayloadFormat(payload);
    const sizeBytes = getUtf8ByteSize(payload);
    const measuredLatency = this.tryMatchPingReply(payload, now);

    this.callbacks.onMessage({
      id: createId('msg'),
      direction: 'received',
      format,
      payload,
      sizeBytes,
      timestamp: now,
      connectionId: 'demo_sandbox',
      connectionName: demoName,
      connectionUrl: demoUrl,
      isDemo: true,
      latencyMs: measuredLatency,
    });

    this.callbacks.onEvent({
      id: createId('evt'),
      type: 'message_received',
      timestamp: now,
      summary: `Received simulated ${format.toUpperCase()} frame (${sizeBytes} B)`,
      detail: payload.length > 160 ? `${payload.slice(0, 160)}…` : payload,
      connectionUrl: demoUrl,
      connectionName: demoName,
      isDemo: true,
    });
  }

  // ==================== CLEANUP ====================

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearDemoTimers(): void {
    if (this.demoStreamTimer) {
      clearInterval(this.demoStreamTimer);
      this.demoStreamTimer = null;
    }
    this.demoReplyTimers.forEach((t) => clearTimeout(t));
    this.demoReplyTimers.clear();
  }

  private teardownSocket(silent: boolean): void {
    if (!this.ws) return;
    const oldSocket = this.ws;
    this.ws = null;
    if (silent) {
      oldSocket.onopen = null;
      oldSocket.onmessage = null;
      oldSocket.onerror = null;
      oldSocket.onclose = null;
    }
    try {
      if (oldSocket.readyState === WebSocket.OPEN || oldSocket.readyState === WebSocket.CONNECTING) {
        oldSocket.close(1000, 'Closing previous connection');
      }
    } catch {
      // Ignore close errors during teardown
    }
  }

  public destroy(): void {
    this.manualDisconnect = true;
    this.clearReconnectTimer();
    this.clearDemoTimers();
    this.teardownSocket(true);
    this.pendingPings.clear();
  }
}
