import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowDownToLine,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FlaskConical,
  Info,
  Pause,
  Play,
  Plug,
  RotateCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ConnectionStatus,
  MessageDirection,
  MessageFormat,
  SocketEvent,
  SocketMessage,
} from '../types/socket';
import {
  exportEventsAsJson,
  exportMessagesAsCsv,
  exportMessagesAsJson,
  formatBytes,
  formatTime,
} from '../utils/formatters';

interface LiveMessageStreamProps {
  messages: SocketMessage[];
  events: SocketEvent[];
  selectedMessageId: string | null;
  onSelectMessage: (id: string) => void;
  autoScroll: boolean;
  onToggleAutoScroll: () => void;
  isPaused: boolean;
  queuedCount: number;
  onTogglePause: () => void;
  onClearMessages: () => void;
  onClearEvents: () => void;
  onResendMessage: (message: SocketMessage) => void;
  connectionStatus: ConnectionStatus;
  isDemoMode: boolean;
  onQuickConnectSample: () => void;
  onLaunchDemoMode: () => void;
}

type CenterTab = 'stream' | 'timeline';

const EVENT_TYPE_LABEL: Record<SocketEvent['type'], { label: string; colorClass: string }> = {
  connection_established: {
    label: 'Connected',
    colorClass: 'text-[#059669] dark:text-[#34D399]',
  },
  connection_closed: {
    label: 'Closed',
    colorClass: 'text-[#64748B] dark:text-[#94A3B8]',
  },
  message_sent: {
    label: 'Sent',
    colorClass: 'text-[#7C5CFF] dark:text-[#A78BFA]',
  },
  message_received: {
    label: 'Received',
    colorClass: 'text-[#0891B2] dark:text-[#22D3EE]',
  },
  connection_error: {
    label: 'Error',
    colorClass: 'text-[#DC2626] dark:text-[#F87171]',
  },
  reconnect_attempt: {
    label: 'Reconnect',
    colorClass: 'text-[#D97706] dark:text-[#FBBF24]',
  },
  reconnect_failed: {
    label: 'Reconnect Failed',
    colorClass: 'text-[#DC2626] dark:text-[#F87171]',
  },
  ping_measured: {
    label: 'RTT Ping',
    colorClass: 'text-[#0891B2] dark:text-[#22D3EE]',
  },
  demo_started: {
    label: 'Demo Start',
    colorClass: 'text-[#0891B2] dark:text-[#22D3EE]',
  },
  demo_stopped: {
    label: 'Demo Stop',
    colorClass: 'text-[#64748B] dark:text-[#94A3B8]',
  },
};

export const LiveMessageStream: React.FC<LiveMessageStreamProps> = ({
  messages,
  events,
  selectedMessageId,
  onSelectMessage,
  autoScroll,
  onToggleAutoScroll,
  isPaused,
  queuedCount,
  onTogglePause,
  onClearMessages,
  onClearEvents,
  onResendMessage,
  connectionStatus,
  isDemoMode,
  onQuickConnectSample,
  onLaunchDemoMode,
}) => {
  const [centerTab, setCenterTab] = useState<CenterTab>('stream');
  const [search, setSearch] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'all' | MessageDirection>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | MessageFormat>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);

  const filteredMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((msg) => {
      if (directionFilter !== 'all' && msg.direction !== directionFilter) return false;
      if (formatFilter !== 'all' && msg.format !== formatFilter) return false;
      if (q && !msg.payload.toLowerCase().includes(q) && !msg.connectionUrl.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [messages, search, directionFilter, formatFilter]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((evt) => {
      if (!q) return true;
      return (
        evt.summary.toLowerCase().includes(q) ||
        (evt.detail?.toLowerCase().includes(q) ?? false) ||
        evt.type.toLowerCase().includes(q)
      );
    });
  }, [events, search]);

  useEffect(() => {
    if (autoScroll && !isPaused && centerTab === 'stream') {
      listEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    }
  }, [filteredMessages.length, autoScroll, isPaused, centerTab]);

  const handleCopy = (e: React.MouseEvent, msg: SocketMessage) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(msg.payload).catch(() => {});
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1400);
  };

  return (
    <div className="h-full flex flex-col bg-[#F8F9FB] dark:bg-[#0B0D11] overflow-hidden">
      {/* Header Tabs & Primary Stream Controls */}
      <div className="px-4 h-11 flex items-center justify-between gap-2 bg-[#FFFFFF] dark:bg-[#11141B] border-b border-[#E2E6EE] dark:border-[#1E2430] shrink-0">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#F1F3F7] dark:bg-[#0B0D11]">
          <button
            type="button"
            onClick={() => setCenterTab('stream')}
            className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap ${
              centerTab === 'stream'
                ? 'bg-[#FFFFFF] dark:bg-[#1B202C] text-[#11141B] dark:text-[#F1F5F9] shadow-xs'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#E2E8F0]'
            }`}
          >
            Live Stream
            <span className="ml-1.5 font-mono text-[11px] tabular-nums opacity-75">
              {messages.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCenterTab('timeline')}
            className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap ${
              centerTab === 'timeline'
                ? 'bg-[#FFFFFF] dark:bg-[#1B202C] text-[#11141B] dark:text-[#F1F5F9] shadow-xs'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#E2E8F0]'
            }`}
          >
            Event Timeline
            <span className="ml-1.5 font-mono text-[11px] tabular-nums opacity-75">
              {events.length}
            </span>
          </button>
        </div>

        {/* Stream Utility Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {centerTab === 'stream' && (
            <>
              <button
                type="button"
                onClick={onTogglePause}
                title={isPaused ? 'Resume live display' : 'Pause live display'}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium border transition-colors whitespace-nowrap ${
                  isPaused
                    ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#B45309] dark:text-[#FCD34D]'
                    : 'border-transparent text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24]'
                }`}
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isPaused ? 'Resume' : 'Pause'}</span>
                {isPaused && queuedCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums">+{queuedCount}</span>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleAutoScroll}
                title={autoScroll ? 'Auto-scroll enabled' : 'Auto-scroll disabled'}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[12px] border transition-colors whitespace-nowrap ${
                  autoScroll
                    ? 'bg-[#7C5CFF]/10 border-[#7C5CFF]/30 text-[#5B3EE6] dark:text-[#C4B5FD]'
                    : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24]'
                }`}
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Auto-scroll</span>
              </button>
            </>
          )}

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu((v) => !v)}
              disabled={centerTab === 'stream' ? filteredMessages.length === 0 : filteredEvents.length === 0}
              title="Export current view"
              className="p-1.5 rounded-md text-[#64748B] dark:text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] disabled:opacity-35 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            {showExportMenu && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setShowExportMenu(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 mt-1 w-40 z-30 rounded-lg bg-[#FFFFFF] dark:bg-[#171B24] border border-[#E2E6EE] dark:border-[#232936] shadow-lg py-1 text-[12.5px]">
                  {centerTab === 'stream' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          exportMessagesAsJson(
                            filteredMessages,
                            isDemoMode ? 'socketscope-demo-stream' : 'socketscope-stream'
                          );
                          setShowExportMenu(false);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-[#F1F3F7] dark:hover:bg-[#232936] text-[#11141B] dark:text-[#E2E8F0]"
                      >
                        Export as JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          exportMessagesAsCsv(
                            filteredMessages,
                            isDemoMode ? 'socketscope-demo-stream' : 'socketscope-stream'
                          );
                          setShowExportMenu(false);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-[#F1F3F7] dark:hover:bg-[#232936] text-[#11141B] dark:text-[#E2E8F0]"
                      >
                        Export as CSV
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        exportEventsAsJson(filteredEvents);
                        setShowExportMenu(false);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-[#F1F3F7] dark:hover:bg-[#232936] text-[#11141B] dark:text-[#E2E8F0]"
                    >
                      Export Events JSON
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={centerTab === 'stream' ? onClearMessages : onClearEvents}
            disabled={centerTab === 'stream' ? messages.length === 0 : events.length === 0}
            title={centerTab === 'stream' ? 'Clear stream' : 'Clear timeline'}
            aria-label={centerTab === 'stream' ? 'Clear stream' : 'Clear timeline'}
            className="p-1.5 rounded-md text-[#64748B] dark:text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#EF4444]/10 disabled:opacity-35 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="px-4 py-2 flex flex-wrap items-center gap-2 bg-[#FFFFFF] dark:bg-[#11141B] border-b border-[#E2E6EE] dark:border-[#1E2430] shrink-0">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={centerTab === 'stream' ? 'Filter payload text or JSON keys...' : 'Filter timeline events...'}
            className="w-full pl-8 pr-7 py-1.5 rounded-md text-[12px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#E2E6EE] dark:border-[#232936] text-[#11141B] dark:text-[#E2E8F0] placeholder:text-[#94A3B8] dark:placeholder:text-[#475569] focus:outline-none focus:border-[#7C5CFF]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#F1F5F9]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {centerTab === 'stream' && (
          <>
            <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#F1F3F7] dark:bg-[#0B0D11] text-[11.5px]">
              {(['all', 'sent', 'received', 'system'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setDirectionFilter(dir)}
                  className={`px-2 py-1 rounded capitalize transition-colors whitespace-nowrap ${
                    directionFilter === dir
                      ? 'bg-[#FFFFFF] dark:bg-[#1B202C] text-[#11141B] dark:text-[#F1F5F9] font-medium shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#E2E8F0]'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by message format"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as 'all' | MessageFormat)}
              className="px-2 py-1 rounded-md text-[11.5px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#E2E6EE] dark:border-[#232936] text-[#334155] dark:text-[#CBD5E1] focus:outline-none focus:border-[#7C5CFF]"
            >
              <option value="all">All formats</option>
              <option value="json">JSON</option>
              <option value="text">Text</option>
              <option value="binary">Binary</option>
            </select>
          </>
        )}
      </div>

      {/* Main Content Area */}
      {centerTab === 'stream' ? (
        <div className="flex-1 overflow-y-auto">
          {filteredMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center">
              {messages.length === 0 ? (
                <div className="max-w-sm space-y-3">
                  <div className="font-display text-[15px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
                    {connectionStatus === 'connected'
                      ? 'Connected — waiting for frames'
                      : 'No live WebSocket traffic yet'}
                  </div>
                  <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                    {connectionStatus === 'connected'
                      ? 'Send a JSON or plain text message from the composer on the right, or wait for incoming server frames.'
                      : 'Connect to any ws:// or wss:// server, try the public echo endpoint, or launch the isolated Demo Mode sandbox.'}
                  </p>
                  {connectionStatus !== 'connected' && (
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={onQuickConnectSample}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-medium bg-[#7C5CFF] hover:bg-[#6A48F5] text-white transition-colors whitespace-nowrap"
                      >
                        <Plug className="w-3.5 h-3.5" />
                        <span>Connect Public Echo</span>
                      </button>
                      <button
                        type="button"
                        onClick={onLaunchDemoMode}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-medium border border-[#D8DEE9] dark:border-[#232936] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors whitespace-nowrap"
                      >
                        <FlaskConical className="w-3.5 h-3.5 text-[#06B6D4]" />
                        <span>Start Demo Mode</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-[13.5px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                    No messages match current filters
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setDirectionFilter('all');
                      setFormatFilter('all');
                    }}
                    className="text-[12.5px] text-[#7C5CFF] dark:text-[#A78BFA] hover:underline"
                  >
                    Reset filters
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[#E2E6EE]/70 dark:divide-[#1A202C]">
              {filteredMessages.map((msg) => {
                const isSelected = msg.id === selectedMessageId;
                const isSent = msg.direction === 'sent';
                const isReceived = msg.direction === 'received';
                const compactPreview = msg.payload.replace(/\s+/g, ' ').trim();

                return (
                  <div
                    key={msg.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectMessage(msg.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectMessage(msg.id);
                      }
                    }}
                    className={`group px-4 py-2.5 flex items-center gap-3 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#7C5CFF] ${
                      isSelected
                        ? 'bg-[#7C5CFF]/[0.11] dark:bg-[#7C5CFF]/[0.16]'
                        : 'hover:bg-[#FFFFFF] dark:hover:bg-[#131720]'
                    }`}
                  >
                    {/* Direction Icon */}
                    <div className="shrink-0 w-5 flex justify-center">
                      {isSent ? (
                        <ArrowUpRight className="w-4 h-4 text-[#7C5CFF] dark:text-[#A78BFA]" />
                      ) : isReceived ? (
                        <ArrowDownLeft className="w-4 h-4 text-[#0891B2] dark:text-[#22D3EE]" />
                      ) : (
                        <Info className="w-3.5 h-3.5 text-[#94A3B8] dark:text-[#64748B]" />
                      )}
                    </div>

                    {/* Payload & Metadata */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-[11.5px] text-[#64748B] dark:text-[#64748B]">
                        <span
                          className={`font-medium ${
                            isSent
                              ? 'text-[#7C5CFF] dark:text-[#A78BFA]'
                              : isReceived
                              ? 'text-[#0891B2] dark:text-[#22D3EE]'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {isSent ? 'Sent' : isReceived ? 'Received' : 'System'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatTime(msg.timestamp)}</span>
                        {msg.direction !== 'system' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono uppercase">{msg.format}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatBytes(msg.sizeBytes)}
                            </span>
                          </>
                        )}
                        {msg.latencyMs !== undefined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-[#059669] dark:text-[#34D399]">
                              RTT {msg.latencyMs} ms
                            </span>
                          </>
                        )}
                      </div>

                      <div
                        className={`mt-0.5 font-mono text-[12.5px] truncate ${
                          msg.direction === 'system'
                            ? 'text-[#64748B] dark:text-[#94A3B8] italic'
                            : 'text-[#1E293B] dark:text-[#E2E8F0]'
                        }`}
                      >
                        {compactPreview}
                      </div>
                    </div>

                    {/* Row Hover Actions */}
                    {msg.direction !== 'system' && (
                      <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, msg)}
                          title="Copy payload"
                          aria-label="Copy payload"
                          className="p-1.5 rounded-md text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#E2E6EE]/60 dark:hover:bg-[#232936]"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-[#10B981]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onResendMessage(msg);
                          }}
                          title="Load & resend"
                          aria-label="Load and resend message"
                          className="p-1.5 rounded-md text-[#64748B] hover:text-[#7C5CFF] dark:hover:text-[#A78BFA] hover:bg-[#7C5CFF]/10"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={listEndRef} />
            </div>
          )}
        </div>
      ) : (
        /* Embedded Event Timeline View */
        <div className="flex-1 overflow-y-auto p-4">
          {filteredEvents.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              No lifecycle events recorded yet. Connect to a server to trace socket events.
            </div>
          ) : (
            <ol className="space-y-1.5">
              {[...filteredEvents].reverse().map((evt) => {
                const meta = EVENT_TYPE_LABEL[evt.type];
                return (
                  <li
                    key={evt.id}
                    className="px-3.5 py-2.5 rounded-lg bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430]"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`font-medium whitespace-nowrap ${meta.colorClass}`}>
                          {meta.label}
                        </span>
                        <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
                          ·
                        </span>
                        <span className="font-mono text-[#64748B] truncate">
                          {evt.connectionName}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-[#64748B] shrink-0">
                        {formatTime(evt.timestamp)}
                      </span>
                    </div>
                    <div className="mt-1 text-[12.5px] font-medium text-[#11141B] dark:text-[#E2E8F0]">
                      {evt.summary}
                    </div>
                    {evt.detail && (
                      <div className="mt-0.5 font-mono text-[11.5px] text-[#64748B] dark:text-[#94A3B8] break-all line-clamp-2">
                        {evt.detail}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </div>
  );
};
