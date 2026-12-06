import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WebSocketService } from '../services/webSocketService';
import { createDefaultConnections, DEFAULT_SETTINGS, localStore } from '../storage/localStore';
import {
  AppSettings,
  ConnectionProfile,
  ConnectionStatus,
  LatencySample,
  MessageTemplate,
  PerformanceMetrics,
  ReconnectConfig,
  ReconnectState,
  SocketEvent,
  SocketMessage,
  ThroughputPoint,
} from '../types/socket';
import { createId } from '../utils/formatters';

interface SessionStats {
  connectedSince: number | null;
  sentCount: number;
  receivedCount: number;
  totalBytesSent: number;
  totalBytesReceived: number;
  latencySamples: LatencySample[];
  throughputHistory: ThroughputPoint[];
}

const EMPTY_STATS: SessionStats = {
  connectedSince: null,
  sentCount: 0,
  receivedCount: 0,
  totalBytesSent: 0,
  totalBytesReceived: 0,
  latencySamples: [],
  throughputHistory: [],
};

export function useSocketScope() {
  const [settings, setSettings] = useState<AppSettings>(() => localStore.loadSettings());
  const [connections, setConnections] = useState<ConnectionProfile[]>(() =>
    localStore.loadConnections(localStore.loadSettings().sampleEchoUrl)
  );
  const [templates, setTemplates] = useState<MessageTemplate[]>(() => localStore.loadTemplates());

  // Persistent real history & events (NEVER contaminated by demo mode)
  const [realHistory, setRealHistory] = useState<SocketMessage[]>(() => localStore.loadHistory());
  const [realEvents, setRealEvents] = useState<SocketEvent[]>(() => localStore.loadEvents());

  // Active session live stream (either real session or demo sandbox)
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [liveMessages, setLiveMessages] = useState<SocketMessage[]>([]);
  const [demoEvents, setDemoEvents] = useState<SocketEvent[]>([]);

  // Pause/resume display buffer so no incoming frames are dropped while paused
  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(false);
  const pausedBufferRef = useRef<SocketMessage[]>([]);
  const [queuedCount, setQueuedCount] = useState(0);

  // Active connection form & status
  const [activeConnectionId, setActiveConnectionId] = useState<string | null>(
    () => localStore.loadConnections()[0]?.id ?? null
  );
  const [urlInput, setUrlInput] = useState<string>(
    () => localStore.loadConnections()[0]?.url ?? DEFAULT_SETTINGS.sampleEchoUrl
  );
  const [protocolsInput, setProtocolsInput] = useState<string>('');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [reconnectConfig, setReconnectConfig] = useState<ReconnectConfig>(
    () => localStore.loadSettings().defaultReconnect
  );
  const [reconnectState, setReconnectState] = useState<ReconnectState>({
    attempting: false,
    attempt: 0,
    maxAttempts: localStore.loadSettings().defaultReconnect.maxAttempts,
    nextRetryAt: null,
  });

  // Selected message for payload inspector & composer prefill
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [composerDraft, setComposerDraft] = useState<string>(
    () => localStore.loadTemplates()[0]?.payload ?? ''
  );
  const [composerFormat, setComposerFormat] = useState<'json' | 'text'>(
    () => localStore.loadTemplates()[0]?.format ?? 'json'
  );

  // Session metrics (strictly measured from active session)
  const [sessionStats, setSessionStats] = useState<SessionStats>(EMPTY_STATS);
  const [uptimeSeconds, setUptimeSeconds] = useState<number>(0);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const isDemoModeRef = useRef(isDemoMode);
  isDemoModeRef.current = isDemoMode;

  const serviceRef = useRef<WebSocketService | null>(null);

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStore.saveSettings(settings);
  }, [settings]);

  // Persist connections & templates
  useEffect(() => {
    localStore.saveConnections(connections);
  }, [connections]);

  useEffect(() => {
    localStore.saveTemplates(templates);
  }, [templates]);

  // Persist real history & events (strictly real only)
  useEffect(() => {
    localStore.saveHistory(realHistory, settings.maxHistoryItems);
  }, [realHistory, settings.maxHistoryItems]);

  useEffect(() => {
    localStore.saveEvents(realEvents, settings.maxHistoryItems);
  }, [realEvents, settings.maxHistoryItems]);

  // Keep reconnect config synced to WebSocketService
  useEffect(() => {
    serviceRef.current?.updateReconnectConfig(reconnectConfig);
  }, [reconnectConfig]);

  // Live uptime ticker (only increments when actually connected)
  useEffect(() => {
    if (connectionStatus !== 'connected' || !sessionStats.connectedSince) {
      setUptimeSeconds(0);
      return;
    }
    const updateTick = () => {
      if (!sessionStats.connectedSince) return;
      setUptimeSeconds(Math.max(0, Math.floor((Date.now() - sessionStats.connectedSince) / 1000)));
    };
    updateTick();
    const timer = setInterval(updateTick, 1000);
    return () => clearInterval(timer);
  }, [connectionStatus, sessionStats.connectedSince]);

  // Initialize WebSocketService once
  useEffect(() => {
    const service = new WebSocketService({
      onStatusChange: (status, errMsg) => {
        setConnectionStatus(status);
        setConnectionError(errMsg);
        if (status === 'connected') {
          setSessionStats((prev) => ({
            ...prev,
            connectedSince: Date.now(),
          }));
        } else if (status === 'disconnected' || status === 'error') {
          setSessionStats((prev) => ({
            ...prev,
            connectedSince: null,
          }));
        }
      },
      onMessage: (message) => {
        // Update live stream (or queue if paused)
        if (isPausedRef.current) {
          pausedBufferRef.current.push(message);
          setQueuedCount(pausedBufferRef.current.length);
        } else {
          setLiveMessages((prev) => [...prev.slice(-1499), message]);
        }

        // Persist ONLY real messages to local history (never demo)
        if (!message.isDemo) {
          setRealHistory((prev) => [
            ...prev.slice(-(settingsRef.current.maxHistoryItems - 1)),
            message,
          ]);
        }

        // Update measured stats for sent/received frames
        if (message.direction === 'sent' || message.direction === 'received') {
          const secBucket = Math.floor(message.timestamp / 1000) * 1000;
          setSessionStats((prev) => {
            const nextHistory = [...prev.throughputHistory];
            const last = nextHistory[nextHistory.length - 1];
            if (last && last.timestamp === secBucket) {
              nextHistory[nextHistory.length - 1] = {
                ...last,
                sent: last.sent + (message.direction === 'sent' ? 1 : 0),
                received: last.received + (message.direction === 'received' ? 1 : 0),
              };
            } else {
              nextHistory.push({
                timestamp: secBucket,
                sent: message.direction === 'sent' ? 1 : 0,
                received: message.direction === 'received' ? 1 : 0,
              });
            }
            return {
              ...prev,
              sentCount: prev.sentCount + (message.direction === 'sent' ? 1 : 0),
              receivedCount: prev.receivedCount + (message.direction === 'received' ? 1 : 0),
              totalBytesSent:
                prev.totalBytesSent + (message.direction === 'sent' ? message.sizeBytes : 0),
              totalBytesReceived:
                prev.totalBytesReceived +
                (message.direction === 'received' ? message.sizeBytes : 0),
              throughputHistory: nextHistory.slice(-40),
            };
          });
        }
      },
      onEvent: (event) => {
        if (event.isDemo) {
          setDemoEvents((prev) => [...prev.slice(-499), event]);
        } else {
          setRealEvents((prev) => [
            ...prev.slice(-(settingsRef.current.maxHistoryItems - 1)),
            event,
          ]);
        }
      },
      onLatencyMeasured: (sample) => {
        setSessionStats((prev) => ({
          ...prev,
          latencySamples: [...prev.latencySamples.slice(-49), sample],
        }));
      },
      onReconnectStateChange: (state) => {
        setReconnectState(state);
      },
    });

    serviceRef.current = service;
    return () => {
      service.destroy();
      serviceRef.current = null;
    };
  }, []);

  const activeConnection = useMemo(
    () => connections.find((c) => c.id === activeConnectionId) ?? null,
    [connections, activeConnectionId]
  );

  const currentConnectionLabel = useMemo(() => {
    if (isDemoMode) return 'Demo Mode (Simulated)';
    if (activeConnection && activeConnection.url === urlInput.trim()) {
      return activeConnection.name;
    }
    const trimmed = urlInput.trim();
    if (!trimmed) return 'No endpoint selected';
    try {
      const parsed = new URL(trimmed);
      return parsed.host || trimmed;
    } catch {
      return trimmed;
    }
  }, [isDemoMode, activeConnection, urlInput]);

  const connect = useCallback(
    (override?: { url?: string; profileId?: string | null; name?: string; protocols?: string }) => {
      const targetUrl = (override?.url ?? urlInput).trim();
      const targetProfileId =
        override?.profileId !== undefined ? override.profileId : activeConnectionId;
      const matchedProfile = targetProfileId
        ? connections.find((c) => c.id === targetProfileId)
        : connections.find((c) => c.url === targetUrl);
      const targetName =
        override?.name ?? matchedProfile?.name ?? (targetUrl || 'Custom Endpoint');
      const targetProtocols =
        override?.protocols !== undefined
          ? override.protocols
          : matchedProfile?.protocols ?? protocolsInput;

      // Leaving demo mode cleanly clears demo stream so demo & real never mix
      if (isDemoModeRef.current) {
        setIsDemoMode(false);
        setLiveMessages([]);
        setDemoEvents([]);
        setSelectedMessageId(null);
        pausedBufferRef.current = [];
        setQueuedCount(0);
      }

      setUrlInput(targetUrl);
      if (matchedProfile) {
        setActiveConnectionId(matchedProfile.id);
        setConnections((prev) =>
          prev.map((c) => (c.id === matchedProfile.id ? { ...c, lastConnectedAt: Date.now() } : c))
        );
      } else {
        setActiveConnectionId(null);
      }

      setSessionStats(EMPTY_STATS);
      setConnectionError(null);

      serviceRef.current?.connect({
        url: targetUrl,
        connectionId: matchedProfile?.id ?? null,
        connectionName: targetName,
        protocols: targetProtocols,
        reconnect: reconnectConfig,
      });
    },
    [urlInput, activeConnectionId, connections, protocolsInput, reconnectConfig]
  );

  const disconnect = useCallback(() => {
    if (isDemoModeRef.current) {
      setIsDemoMode(false);
    }
    serviceRef.current?.disconnect();
  }, []);

  const manualReconnect = useCallback(() => {
    if (isDemoModeRef.current) {
      setLiveMessages([]);
      setDemoEvents([]);
      setSessionStats(EMPTY_STATS);
      serviceRef.current?.startDemo();
      return;
    }
    const ok = serviceRef.current?.manualReconnect();
    if (!ok && urlInput.trim()) {
      connect();
    }
  }, [connect, urlInput]);

  const toggleDemoMode = useCallback(() => {
    if (isDemoModeRef.current) {
      serviceRef.current?.stopDemo(true);
      setIsDemoMode(false);
      setLiveMessages([]);
      setDemoEvents([]);
      setSelectedMessageId(null);
      pausedBufferRef.current = [];
      setQueuedCount(0);
      setSessionStats(EMPTY_STATS);
      setConnectionError(null);
    } else {
      // Strictly clear live view & metrics before starting demo so real data is never mixed in
      setIsDemoMode(true);
      setLiveMessages([]);
      setDemoEvents([]);
      setSelectedMessageId(null);
      pausedBufferRef.current = [];
      setQueuedCount(0);
      setSessionStats(EMPTY_STATS);
      setConnectionError(null);
      serviceRef.current?.startDemo();
    }
  }, []);

  const sendMessage = useCallback(
    (payload: string, format: 'json' | 'text'): { ok: boolean; error?: string } => {
      if (!serviceRef.current) {
        return { ok: false, error: 'WebSocket service not initialized.' };
      }
      return serviceRef.current.send(payload, format);
    },
    []
  );

  const sendAppPing = useCallback((): { ok: boolean; error?: string } => {
    if (!serviceRef.current) {
      return { ok: false, error: 'WebSocket service not initialized.' };
    }
    return serviceRef.current.sendAppPing(settingsRef.current.pingPayloadType);
  }, []);

  const togglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      isPausedRef.current = next;
      if (!next && pausedBufferRef.current.length > 0) {
        const flushed = [...pausedBufferRef.current];
        pausedBufferRef.current = [];
        setQueuedCount(0);
        setLiveMessages((curr) => [...curr, ...flushed].slice(-1500));
      }
      return next;
    });
  }, []);

  const clearLiveMessages = useCallback(() => {
    setLiveMessages([]);
    pausedBufferRef.current = [];
    setQueuedCount(0);
    setSelectedMessageId(null);
  }, []);

  const clearRealHistory = useCallback(() => {
    setRealHistory([]);
    localStore.clearHistory();
  }, []);

  const clearEvents = useCallback(() => {
    if (isDemoModeRef.current) {
      setDemoEvents([]);
    } else {
      setRealEvents([]);
      localStore.clearEvents();
    }
  }, []);

  // Connection profile CRUD
  const selectProfile = useCallback((profile: ConnectionProfile, autoConnect = false) => {
    setActiveConnectionId(profile.id);
    setUrlInput(profile.url);
    setProtocolsInput(profile.protocols ?? '');
    setConnectionError(null);
    if (autoConnect) {
      connect({
        url: profile.url,
        profileId: profile.id,
        name: profile.name,
        protocols: profile.protocols,
      });
    }
  }, [connect]);

  const saveConnectionProfile = useCallback(
    (input: {
      id?: string;
      name: string;
      url: string;
      description: string;
      protocols?: string;
    }): ConnectionProfile => {
      const now = Date.now();
      if (input.id) {
        let updatedProfile: ConnectionProfile | null = null;
        setConnections((prev) =>
          prev.map((c) => {
            if (c.id !== input.id) return c;
            updatedProfile = {
              ...c,
              name: input.name.trim(),
              url: input.url.trim(),
              description: input.description.trim(),
              protocols: input.protocols?.trim() || undefined,
              updatedAt: now,
            };
            return updatedProfile;
          })
        );
        if (activeConnectionId === input.id) {
          setUrlInput(input.url.trim());
          setProtocolsInput(input.protocols?.trim() ?? '');
        }
        return (
          updatedProfile ?? {
            id: input.id,
            name: input.name.trim(),
            url: input.url.trim(),
            description: input.description.trim(),
            protocols: input.protocols?.trim() || undefined,
            createdAt: now,
            updatedAt: now,
          }
        );
      }

      const created: ConnectionProfile = {
        id: createId('conn'),
        name: input.name.trim(),
        url: input.url.trim(),
        description: input.description.trim(),
        protocols: input.protocols?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      setConnections((prev) => [created, ...prev]);
      setActiveConnectionId(created.id);
      setUrlInput(created.url);
      setProtocolsInput(created.protocols ?? '');
      return created;
    },
    [activeConnectionId]
  );

  const deleteConnectionProfile = useCallback(
    (id: string) => {
      setConnections((prev) => prev.filter((c) => c.id !== id));
      if (activeConnectionId === id) {
        setActiveConnectionId(null);
      }
    },
    [activeConnectionId]
  );

  const resetDefaultConnections = useCallback(() => {
    const defaults = createDefaultConnections(settings.sampleEchoUrl);
    setConnections(defaults);
    setActiveConnectionId(defaults[0]?.id ?? null);
    setUrlInput(defaults[0]?.url ?? settings.sampleEchoUrl);
  }, [settings.sampleEchoUrl]);

  // Template CRUD
  const addTemplate = useCallback(
    (name: string, format: 'json' | 'text', payload: string, description?: string) => {
      const created: MessageTemplate = {
        id: createId('tpl'),
        name: name.trim(),
        format,
        payload,
        description: description?.trim(),
      };
      setTemplates((prev) => [...prev, created]);
      return created;
    },
    []
  );

  const deleteTemplate = useCallback((id: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Settings updater (also keeps sample echo profile URL in sync if edited)
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next: AppSettings = {
        ...prev,
        ...patch,
        defaultReconnect: patch.defaultReconnect
          ? { ...prev.defaultReconnect, ...patch.defaultReconnect }
          : prev.defaultReconnect,
      };

      if (patch.sampleEchoUrl && patch.sampleEchoUrl !== prev.sampleEchoUrl) {
        setConnections((conns) =>
          conns.map((c) =>
            c.id === 'sample_echo_public'
              ? { ...c, url: patch.sampleEchoUrl!.trim(), updatedAt: Date.now() }
              : c
          )
        );
      }

      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  // Derived PerformanceMetrics (100% real measured/calculated values)
  const metrics = useMemo<PerformanceMetrics>(() => {
    const totalMessages = sessionStats.sentCount + sessionStats.receivedCount;
    const totalBytes = sessionStats.totalBytesSent + sessionStats.totalBytesReceived;
    const avgMessageSizeBytes = totalMessages > 0 ? totalBytes / totalMessages : null;

    const samples = sessionStats.latencySamples;
    const lastLatencyMs = samples.length > 0 ? samples[samples.length - 1].rttMs : null;
    const avgLatencyMs =
      samples.length > 0
        ? Math.round(samples.reduce((sum, s) => sum + s.rttMs, 0) / samples.length)
        : null;
    const minLatencyMs =
      samples.length > 0 ? Math.min(...samples.map((s) => s.rttMs)) : null;
    const maxLatencyMs =
      samples.length > 0 ? Math.max(...samples.map((s) => s.rttMs)) : null;

    return {
      connectedSince: sessionStats.connectedSince,
      uptimeSeconds,
      sentCount: sessionStats.sentCount,
      receivedCount: sessionStats.receivedCount,
      totalBytesSent: sessionStats.totalBytesSent,
      totalBytesReceived: sessionStats.totalBytesReceived,
      totalBytes,
      avgMessageSizeBytes,
      latencySamples: samples,
      lastLatencyMs,
      avgLatencyMs,
      minLatencyMs,
      maxLatencyMs,
      throughputHistory: sessionStats.throughputHistory,
    };
  }, [sessionStats, uptimeSeconds]);

  const activeEvents = useMemo(
    () => (isDemoMode ? demoEvents : realEvents),
    [isDemoMode, demoEvents, realEvents]
  );

  const selectedMessage = useMemo(() => {
    if (!selectedMessageId) return null;
    return (
      liveMessages.find((m) => m.id === selectedMessageId) ??
      realHistory.find((m) => m.id === selectedMessageId) ??
      null
    );
  }, [selectedMessageId, liveMessages, realHistory]);

  return {
    // State
    settings,
    connections,
    templates,
    realHistory,
    realEvents,
    demoEvents,
    activeEvents,
    liveMessages,
    isDemoMode,
    isPaused,
    queuedCount,
    activeConnectionId,
    activeConnection,
    currentConnectionLabel,
    urlInput,
    setUrlInput,
    protocolsInput,
    setProtocolsInput,
    connectionStatus,
    connectionError,
    reconnectConfig,
    setReconnectConfig,
    reconnectState,
    selectedMessageId,
    setSelectedMessageId,
    selectedMessage,
    composerDraft,
    setComposerDraft,
    composerFormat,
    setComposerFormat,
    metrics,

    // Actions
    connect,
    disconnect,
    manualReconnect,
    toggleDemoMode,
    sendMessage,
    sendAppPing,
    togglePause,
    clearLiveMessages,
    clearRealHistory,
    clearEvents,
    selectProfile,
    saveConnectionProfile,
    deleteConnectionProfile,
    resetDefaultConnections,
    addTemplate,
    deleteTemplate,
    updateSettings,
    toggleTheme,
  };
}
