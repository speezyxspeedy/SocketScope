import React, { useMemo, useState } from 'react';
import { Download, Search, Trash2, X } from 'lucide-react';
import { EventType, SocketEvent } from '../types/socket';
import { exportEventsAsJson, formatDateTime } from '../utils/formatters';

interface TimelinePageProps {
  events: SocketEvent[];
  isDemoMode: boolean;
  onClearEvents: () => void;
}

const EVENT_CATEGORIES: Array<{ id: 'all' | EventType; label: string }> = [
  { id: 'all', label: 'All Events' },
  { id: 'connection_established', label: 'Connected' },
  { id: 'connection_closed', label: 'Closed' },
  { id: 'message_sent', label: 'Sent' },
  { id: 'message_received', label: 'Received' },
  { id: 'connection_error', label: 'Errors' },
  { id: 'reconnect_attempt', label: 'Reconnects' },
  { id: 'ping_measured', label: 'Ping RTT' },
];

const EVENT_COLORS: Record<EventType, string> = {
  connection_established: 'text-[#059669] dark:text-[#34D399]',
  connection_closed: 'text-[#64748B] dark:text-[#94A3B8]',
  message_sent: 'text-[#7C5CFF] dark:text-[#A78BFA]',
  message_received: 'text-[#0891B2] dark:text-[#22D3EE]',
  connection_error: 'text-[#DC2626] dark:text-[#F87171]',
  reconnect_attempt: 'text-[#D97706] dark:text-[#FBBF24]',
  reconnect_failed: 'text-[#DC2626] dark:text-[#F87171]',
  ping_measured: 'text-[#0891B2] dark:text-[#22D3EE]',
  demo_started: 'text-[#0891B2] dark:text-[#22D3EE]',
  demo_stopped: 'text-[#64748B] dark:text-[#94A3B8]',
};

const EVENT_NAMES: Record<EventType, string> = {
  connection_established: 'Connection Established',
  connection_closed: 'Connection Closed',
  message_sent: 'Message Sent',
  message_received: 'Message Received',
  connection_error: 'Connection Error',
  reconnect_attempt: 'Reconnection Attempt',
  reconnect_failed: 'Reconnection Failed',
  ping_measured: 'Ping Measured',
  demo_started: 'Demo Started',
  demo_stopped: 'Demo Stopped',
};

export const TimelinePage: React.FC<TimelinePageProps> = ({
  events,
  isDemoMode,
  onClearEvents,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | EventType>('all');
  const [newestFirst, setNewestFirst] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = events.filter((evt) => {
      if (typeFilter !== 'all' && evt.type !== typeFilter) return false;
      if (
        q &&
        !evt.summary.toLowerCase().includes(q) &&
        !(evt.detail?.toLowerCase().includes(q) ?? false) &&
        !evt.connectionUrl.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return newestFirst ? [...list].reverse() : list;
  }, [events, search, typeFilter, newestFirst]);

  return (
    <div className="h-full overflow-y-auto bg-[#F8F9FB] dark:bg-[#0B0D11]">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[#11141B] dark:text-[#F1F5F9]">
              Event Timeline
            </h1>
            <p className="mt-1 text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
              {isDemoMode
                ? 'Showing isolated Demo Mode lifecycle events (not mixed with real socket logs).'
                : 'Chronological trace of WebSocket handshakes, frames, close codes, errors, and reconnect attempts.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNewestFirst((v) => !v)}
              className="px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D8DEE9] dark:border-[#232936] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors whitespace-nowrap"
            >
              {newestFirst ? 'Newest first' : 'Oldest first'}
            </button>
            <button
              type="button"
              onClick={() => exportEventsAsJson(filtered)}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D8DEE9] dark:border-[#232936] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={onClearEvents}
              disabled={events.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#EF4444]/30 text-[#DC2626] dark:text-[#F87171] hover:bg-[#EF4444]/10 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event summary, detail, or endpoint..."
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

          <div className="flex items-center gap-1 overflow-x-auto p-1 rounded-lg bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430]">
            {EVENT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setTypeFilter(cat.id)}
                className={`px-2.5 py-1 rounded-md text-[12px] transition-colors whitespace-nowrap ${
                  typeFilter === cat.id
                    ? 'bg-[#7C5CFF] text-white font-medium'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Timeline Table */}
        <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-12 text-center text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
              {events.length === 0
                ? 'No socket lifecycle events captured yet. Connect to a WebSocket endpoint from the Inspector.'
                : 'No events match your current search and filter.'}
            </div>
          ) : (
            <div className="divide-y divide-[#E2E6EE] dark:divide-[#1E2430]">
              {filtered.map((evt) => (
                <div
                  key={evt.id}
                  className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-[175px_155px_1fr] gap-2 md:gap-4 items-start hover:bg-[#F8F9FB] dark:hover:bg-[#151922] transition-colors"
                >
                  <div className="font-mono text-[12px] tabular-nums text-[#64748B]">
                    {formatDateTime(evt.timestamp)}
                  </div>
                  <div className={`text-[12.5px] font-medium ${EVENT_COLORS[evt.type]}`}>
                    {EVENT_NAMES[evt.type]}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[#11141B] dark:text-[#E2E8F0]">
                      {evt.summary}
                    </div>
                    {evt.detail && (
                      <div className="mt-0.5 font-mono text-[12px] text-[#64748B] dark:text-[#94A3B8] break-all">
                        {evt.detail}
                      </div>
                    )}
                    <div className="mt-1 font-mono text-[11px] text-[#94A3B8] dark:text-[#64748B] truncate">
                      {evt.connectionName} · {evt.connectionUrl}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
