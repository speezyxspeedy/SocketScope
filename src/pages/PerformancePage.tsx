import React, { useState } from 'react';
import { Activity, Info } from 'lucide-react';
import { ConnectionStatus, PerformanceMetrics } from '../types/socket';
import { formatBytes, formatDuration, formatTime } from '../utils/formatters';

interface PerformancePageProps {
  metrics: PerformanceMetrics;
  connectionStatus: ConnectionStatus;
  connectionName: string;
  isDemoMode: boolean;
  onSendAppPing: () => { ok: boolean; error?: string };
}

export const PerformancePage: React.FC<PerformancePageProps> = ({
  metrics,
  connectionStatus,
  connectionName,
  isDemoMode,
  onSendAppPing,
}) => {
  const [pingNote, setPingNote] = useState<string | null>(null);
  const isConnected = connectionStatus === 'connected';
  const totalMessages = metrics.sentCount + metrics.receivedCount;

  const handlePingNow = () => {
    const res = onSendAppPing();
    if (!res.ok) {
      setPingNote(res.error ?? 'Connect before measuring RTT.');
    } else {
      setPingNote('Application-level ping sent. Latency updates when echo/pong arrives.');
      setTimeout(() => setPingNote(null), 3000);
    }
  };

  // Latency chart geometry
  const latencySamples = metrics.latencySamples;
  const maxRtt = Math.max(10, ...latencySamples.map((s) => s.rttMs));

  // Throughput chart geometry
  const throughput = metrics.throughputHistory;
  const maxBucket = Math.max(1, ...throughput.map((p) => p.sent + p.received));

  return (
    <div className="h-full overflow-y-auto bg-[#F8F9FB] dark:bg-[#0B0D11]">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[#11141B] dark:text-[#F1F5F9]">
              Performance Monitor
            </h1>
            <p className="mt-1 text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
              Session telemetry for <span className="font-medium text-[#11141B] dark:text-[#E2E8F0]">{connectionName}</span>.
              All values reflect observed frames and measured pings — never fabricated.
            </p>
          </div>

          <button
            type="button"
            onClick={handlePingNow}
            disabled={!isConnected}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium bg-[#7C5CFF] hover:bg-[#6A48F5] text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Activity className="w-4 h-4" />
            <span>Measure Ping RTT</span>
          </button>
        </div>

        {pingNote && (
          <div className="px-4 py-2.5 rounded-lg bg-[#06B6D4]/10 border border-[#06B6D4]/30 text-[12.5px] text-[#0E7490] dark:text-[#67E8F9]">
            {pingNote}
          </div>
        )}

        {isDemoMode && (
          <div className="px-4 py-2.5 rounded-lg bg-[#06B6D4]/10 border border-[#06B6D4]/30 text-[12.5px] text-[#0E7490] dark:text-[#67E8F9]">
            Metrics below reflect the active Demo Mode sandbox session only. Exit Demo Mode to
            monitor real WebSocket connections.
          </div>
        )}

        {/* Primary Metrics Grid — Single-Elevation Flat Surface */}
        <div className="grid grid-cols-2 lg:grid-cols-4 rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EE] dark:divide-[#1E2430]">
          <div className="p-5">
            <div className="text-[12px] text-[#64748B]">Connection Uptime</div>
            <div className="mt-2 font-mono text-[24px] font-semibold tabular-nums text-[#11141B] dark:text-[#F1F5F9]">
              {isConnected ? formatDuration(metrics.uptimeSeconds) : '--:--:--'}
            </div>
            <div className="mt-1.5 text-[11.5px] text-[#64748B]">
              Measured · {isConnected ? 'Active session' : 'Disconnected'}
            </div>
          </div>

          <div className="p-5">
            <div className="text-[12px] text-[#64748B]">Messages (In / Out)</div>
            <div className="mt-2 font-mono text-[24px] font-semibold tabular-nums text-[#11141B] dark:text-[#F1F5F9]">
              <span className="text-[#0891B2] dark:text-[#22D3EE]">{metrics.receivedCount}</span>
              <span className="mx-1.5 text-[#94A3B8] text-[18px]">/</span>
              <span className="text-[#7C5CFF] dark:text-[#A78BFA]">{metrics.sentCount}</span>
            </div>
            <div className="mt-1.5 text-[11.5px] text-[#64748B] font-mono tabular-nums">
              Observed · {totalMessages} total frames
            </div>
          </div>

          <div className="p-5">
            <div className="text-[12px] text-[#64748B]">Total Data Transferred</div>
            <div className="mt-2 font-mono text-[24px] font-semibold tabular-nums text-[#11141B] dark:text-[#F1F5F9]">
              {formatBytes(metrics.totalBytes)}
            </div>
            <div className="mt-1.5 text-[11.5px] text-[#64748B] font-mono tabular-nums">
              UTF-8 payload · ↓{formatBytes(metrics.totalBytesReceived)} ↑
              {formatBytes(metrics.totalBytesSent)}
            </div>
          </div>

          <div className="p-5">
            <div className="text-[12px] text-[#64748B]">Average Message Size</div>
            <div className="mt-2 font-mono text-[24px] font-semibold tabular-nums text-[#11141B] dark:text-[#F1F5F9]">
              {metrics.avgMessageSizeBytes !== null ? formatBytes(metrics.avgMessageSizeBytes) : '—'}
            </div>
            <div className="mt-1.5 text-[11.5px] text-[#64748B]">
              Calculated · {totalMessages > 0 ? `Across ${totalMessages} frames` : 'Awaiting frames'}
            </div>
          </div>
        </div>

        {/* Two-Column Analytics Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Application-Level Round-Trip Latency */}
          <div className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] flex flex-col">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-[15px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
                  Round-Trip Latency (App Ping/Pong)
                </h2>
                <p className="text-[12px] text-[#64748B] mt-0.5">
                  Measured strictly from application-level ping frames matched by echo or pong.
                </p>
              </div>
              <span className="font-mono text-[11.5px] text-[#0891B2] dark:text-[#22D3EE] whitespace-nowrap">
                {latencySamples.length} sample{latencySamples.length === 1 ? '' : 's'}
              </span>
            </div>

            {/* RTT Summary Row */}
            <div className="mt-4 grid grid-cols-4 gap-3 py-3 border-y border-[#E2E6EE] dark:border-[#1E2430]">
              {[
                ['Latest', metrics.lastLatencyMs],
                ['Average', metrics.avgLatencyMs],
                ['Min', metrics.minLatencyMs],
                ['Max', metrics.maxLatencyMs],
              ].map(([label, val]) => (
                <div key={String(label)}>
                  <div className="text-[11px] text-[#64748B]">{label}</div>
                  <div className="mt-0.5 font-mono text-[15px] font-semibold tabular-nums text-[#11141B] dark:text-[#F1F5F9]">
                    {val !== null ? `${val} ms` : '—'}
                  </div>
                </div>
              ))}
            </div>

            {/* SVG Latency Chart */}
            <div className="mt-4 flex-1 min-h-[160px] flex items-center justify-center">
              {latencySamples.length === 0 ? (
                <div className="text-center max-w-xs space-y-1.5">
                  <div className="text-[13px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                    No measured RTT samples yet
                  </div>
                  <p className="text-[12px] text-[#64748B] leading-relaxed">
                    Browser WebSockets do not expose protocol-level ping frames. Click{' '}
                    <span className="font-medium text-[#11141B] dark:text-[#E2E8F0]">
                      Measure Ping RTT
                    </span>{' '}
                    while connected to an echo or ping-aware server to record actual round-trip time.
                  </p>
                </div>
              ) : (
                <div className="w-full">
                  <svg
                    viewBox="0 0 420 140"
                    className="w-full h-[150px] overflow-visible"
                    role="img"
                    aria-label="Measured ping latency chart"
                  >
                    {[0.25, 0.5, 0.75, 1].map((frac) => {
                      const y = 120 - frac * 100;
                      return (
                        <line
                          key={frac}
                          x1={0}
                          x2={420}
                          y1={y}
                          y2={y}
                          className="stroke-[#E2E6EE] dark:stroke-[#1E2430]"
                          strokeWidth="1"
                        />
                      );
                    })}

                    {latencySamples.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="#06B6D4"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={latencySamples
                          .map((s, idx) => {
                            const x = (idx / (latencySamples.length - 1)) * 400 + 10;
                            const y = 120 - (s.rttMs / maxRtt) * 100;
                            return `${x},${y}`;
                          })
                          .join(' ')}
                      />
                    )}

                    {latencySamples.map((s, idx) => {
                      const x =
                        latencySamples.length === 1
                          ? 210
                          : (idx / (latencySamples.length - 1)) * 400 + 10;
                      const y = 120 - (s.rttMs / maxRtt) * 100;
                      return (
                        <g key={s.pingId}>
                          <circle cx={x} cy={y} r="3.5" className="fill-[#06B6D4]" />
                          <title>{`${s.rttMs} ms at ${formatTime(s.timestamp)}`}</title>
                        </g>
                      );
                    })}
                  </svg>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B] tabular-nums">
                    <span>{formatTime(latencySamples[0].timestamp)}</span>
                    <span>Peak: {maxRtt} ms</span>
                    <span>{formatTime(latencySamples[latencySamples.length - 1].timestamp)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Observed Frame Throughput */}
          <div className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] flex flex-col">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-[15px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
                  Observed Frame Activity
                </h2>
                <p className="text-[12px] text-[#64748B] mt-0.5">
                  Per-second counts of sent (violet) and received (cyan) frames in this session.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11.5px] text-[#64748B] shrink-0">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-xs bg-[#7C5CFF]" />
                  Sent
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-xs bg-[#06B6D4]" />
                  Received
                </span>
              </div>
            </div>

            <div className="mt-6 flex-1 min-h-[180px] flex items-center justify-center">
              {throughput.length === 0 ? (
                <div className="text-center max-w-xs space-y-1.5">
                  <div className="text-[13px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                    No frame traffic recorded yet
                  </div>
                  <p className="text-[12px] text-[#64748B]">
                    Send or receive WebSocket frames to plot live per-second activity.
                  </p>
                </div>
              ) : (
                <div className="w-full">
                  <svg
                    viewBox="0 0 420 150"
                    className="w-full h-[160px]"
                    role="img"
                    aria-label="Observed frame throughput per second"
                  >
                    <line
                      x1={0}
                      x2={420}
                      y1={130}
                      y2={130}
                      className="stroke-[#E2E6EE] dark:stroke-[#1E2430]"
                      strokeWidth="1"
                    />
                    {throughput.map((pt, idx) => {
                      const barSlot = 400 / Math.max(throughput.length, 12);
                      const barWidth = Math.max(4, Math.min(18, barSlot - 3));
                      const x = 10 + idx * barSlot;
                      const recvHeight = (pt.received / maxBucket) * 110;
                      const sentHeight = (pt.sent / maxBucket) * 110;
                      return (
                        <g key={pt.timestamp}>
                          <rect
                            x={x}
                            y={130 - recvHeight}
                            width={barWidth}
                            height={recvHeight}
                            rx="2"
                            className="fill-[#06B6D4]"
                          />
                          <rect
                            x={x}
                            y={130 - recvHeight - sentHeight}
                            width={barWidth}
                            height={sentHeight}
                            rx="2"
                            className="fill-[#7C5CFF]"
                          />
                          <title>{`${formatTime(pt.timestamp)} — Received: ${pt.received}, Sent: ${pt.sent}`}</title>
                        </g>
                      );
                    })}
                  </svg>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B] tabular-nums">
                    <span>{formatTime(throughput[0].timestamp)}</span>
                    <span>Max {maxBucket} frames/sec</span>
                    <span>{formatTime(throughput[throughput.length - 1].timestamp)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Measurement Methodology Note */}
        <div className="px-4 py-3 rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] flex items-start gap-2.5 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#7C5CFF] dark:text-[#A78BFA]" />
          <div className="leading-relaxed">
            <span className="font-medium text-[#11141B] dark:text-[#E2E8F0]">
              Measurement transparency:
            </span>{' '}
            Byte counts measure UTF-8 payload sizes via <span className="font-mono">TextEncoder</span>{' '}
            (excluding WebSocket framing/TLS overhead, which browsers do not expose). Latency reflects
            exact application-level round-trip time measured with{' '}
            <span className="font-mono">performance.now()</span> when a server echoes or answers a
            SocketScope ping frame.
          </div>
        </div>
      </div>
    </div>
  );
};
