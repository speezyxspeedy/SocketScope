import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Info,
  RotateCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { JsonHighlighter } from '../components/JsonHighlighter';
import { MessageDirection, MessageFormat, SocketMessage } from '../types/socket';
import {
  exportMessagesAsCsv,
  exportMessagesAsJson,
  formatBytes,
  formatDateTime,
  validateJsonString,
} from '../utils/formatters';

interface HistoryPageProps {
  history: SocketMessage[];
  onClearHistory: () => void;
  onResendMessage: (message: SocketMessage) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  history,
  onClearHistory,
  onResendMessage,
}) => {
  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState<'all' | MessageDirection>('all');
  const [format, setFormat] = useState<'all' | MessageFormat>('all');
  const [endpointFilter, setEndpointFilter] = useState<string>('all');
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const uniqueEndpoints = useMemo(() => {
    const set = new Set<string>();
    history.forEach((m) => {
      if (m.connectionUrl) set.add(m.connectionUrl);
    });
    return Array.from(set);
  }, [history]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...history]
      .reverse()
      .filter((msg) => {
        if (direction !== 'all' && msg.direction !== direction) return false;
        if (format !== 'all' && msg.format !== format) return false;
        if (endpointFilter !== 'all' && msg.connectionUrl !== endpointFilter) return false;
        if (
          q &&
          !msg.payload.toLowerCase().includes(q) &&
          !msg.connectionUrl.toLowerCase().includes(q) &&
          !msg.connectionName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [history, search, direction, format, endpointFilter]);

  const inspectedMessage = useMemo(
    () => filtered.find((m) => m.id === inspectedId) ?? null,
    [filtered, inspectedId]
  );

  const inspectedJson = useMemo(
    () => (inspectedMessage ? validateJsonString(inspectedMessage.payload) : null),
    [inspectedMessage]
  );

  const handleCopy = (msg: SocketMessage) => {
    navigator.clipboard?.writeText(msg.payload).catch(() => {});
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1400);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#F8F9FB] dark:bg-[#0B0D11]">
      <div className="max-w-6xl w-full mx-auto px-6 pt-8 pb-4 space-y-5 shrink-0">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[#11141B] dark:text-[#F1F5F9]">
              Message History
            </h1>
            <p className="mt-1 text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
              Locally persisted archive of real WebSocket messages ({history.length} stored).
              Simulated Demo Mode traffic is never mixed into this archive.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportMessagesAsJson(filtered, 'socketscope-history')}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D8DEE9] dark:border-[#232936] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => exportMessagesAsCsv(filtered, 'socketscope-history')}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D8DEE9] dark:border-[#232936] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>

            {confirmClear ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30">
                <span className="text-[12px] text-[#DC2626] dark:text-[#FCA5A5]">Clear all?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setInspectedId(null);
                    setConfirmClear(false);
                  }}
                  className="px-2 py-0.5 rounded bg-[#EF4444] text-white text-[11.5px] font-medium"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="p-0.5 text-[#64748B]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={history.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#EF4444]/30 text-[#DC2626] dark:text-[#F87171] hover:bg-[#EF4444]/10 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search payload contents, keys, or endpoint URL..."
              className="w-full pl-9 pr-8 py-2 rounded-lg text-[13px] bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-0.5 p-1 rounded-lg bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] text-[12px]">
            {(['all', 'sent', 'received', 'system'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirection(dir)}
                className={`px-2.5 py-1 rounded-md capitalize transition-colors ${
                  direction === dir
                    ? 'bg-[#7C5CFF] text-white font-medium'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {dir}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by format"
            value={format}
            onChange={(e) => setFormat(e.target.value as 'all' | MessageFormat)}
            className="px-3 py-2 rounded-lg text-[12.5px] bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] text-[#334155] dark:text-[#CBD5E1] focus:outline-none focus:border-[#7C5CFF]"
          >
            <option value="all">All formats</option>
            <option value="json">JSON</option>
            <option value="text">Text</option>
            <option value="binary">Binary</option>
          </select>

          {uniqueEndpoints.length > 0 && (
            <select
              aria-label="Filter by endpoint"
              value={endpointFilter}
              onChange={(e) => setEndpointFilter(e.target.value)}
              className="px-3 py-2 rounded-lg text-[12.5px] font-mono max-w-[260px] bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] text-[#334155] dark:text-[#CBD5E1] focus:outline-none focus:border-[#7C5CFF]"
            >
              <option value="all">All endpoints ({uniqueEndpoints.length})</option>
              {uniqueEndpoints.map((url) => (
                <option key={url} value={url}>
                  {url}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Split Results + Payload Detail */}
      <div className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-6 pb-8 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4">
        {/* Table List */}
        <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center p-8 text-center">
              <div className="text-[14px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                {history.length === 0
                  ? 'No real WebSocket history recorded yet'
                  : 'No historical messages match your filters'}
              </div>
              <p className="mt-1 text-[12.5px] text-[#64748B] max-w-sm">
                {history.length === 0
                  ? 'Connect to a WebSocket server in the Inspector and send or receive messages. They are automatically persisted to localStorage.'
                  : 'Try clearing the search query or switching direction/format filters.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E6EE] dark:divide-[#1E2430]">
              {filtered.map((msg) => {
                const isSelected = msg.id === inspectedId;
                const isSent = msg.direction === 'sent';
                const isReceived = msg.direction === 'received';

                return (
                  <div
                    key={msg.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setInspectedId(msg.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectedId(msg.id);
                      }
                    }}
                    className={`px-4 py-3 flex items-center gap-3 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#7C5CFF]/10 dark:bg-[#7C5CFF]/15'
                        : 'hover:bg-[#F8F9FB] dark:hover:bg-[#151922]'
                    }`}
                  >
                    <div className="shrink-0">
                      {isSent ? (
                        <ArrowUpRight className="w-4 h-4 text-[#7C5CFF] dark:text-[#A78BFA]" />
                      ) : isReceived ? (
                        <ArrowDownLeft className="w-4 h-4 text-[#0891B2] dark:text-[#22D3EE]" />
                      ) : (
                        <Info className="w-3.5 h-3.5 text-[#94A3B8]" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#64748B]">
                        <span
                          className={`font-medium capitalize ${
                            isSent
                              ? 'text-[#7C5CFF] dark:text-[#A78BFA]'
                              : isReceived
                              ? 'text-[#0891B2] dark:text-[#22D3EE]'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {msg.direction}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatDateTime(msg.timestamp)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono uppercase">{msg.format}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatBytes(msg.sizeBytes)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono truncate max-w-[180px]">{msg.connectionUrl}</span>
                      </div>
                      <div className="mt-1 font-mono text-[12.5px] text-[#1E293B] dark:text-[#E2E8F0] truncate">
                        {msg.payload.replace(/\s+/g, ' ')}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Side Payload Preview */}
        <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E6EE] dark:border-[#1E2430] flex items-center justify-between">
            <h2 className="font-display text-[13px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
              Selected Payload
            </h2>
            {inspectedMessage && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleCopy(inspectedMessage)}
                  title="Copy payload"
                  className="p-1.5 rounded-md text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24]"
                >
                  {copiedId === inspectedMessage.id ? (
                    <Check className="w-3.5 h-3.5 text-[#10B981]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                {inspectedMessage.direction !== 'system' && (
                  <button
                    type="button"
                    onClick={() => onResendMessage(inspectedMessage)}
                    title="Load into Inspector composer"
                    className="p-1.5 rounded-md text-[#64748B] hover:text-[#7C5CFF] dark:hover:text-[#A78BFA] hover:bg-[#7C5CFF]/10"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-auto p-4 bg-[#F8F9FB] dark:bg-[#0B0D11]">
            {!inspectedMessage ? (
              <div className="h-full flex items-center justify-center text-center text-[12.5px] text-[#64748B]">
                Select any message from the archive to inspect its full payload.
              </div>
            ) : inspectedJson?.valid && inspectedJson.formatted ? (
              <JsonHighlighter code={inspectedJson.formatted} wrapLines />
            ) : (
              <pre className="font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap break-all text-[#1E293B] dark:text-[#E2E8F0]">
                {inspectedMessage.payload}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
