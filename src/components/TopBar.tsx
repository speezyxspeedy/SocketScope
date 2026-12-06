import React from 'react';
import { FlaskConical, Menu, Moon, Sun } from 'lucide-react';
import { ActiveView, ConnectionStatus, ThemeMode } from '../types/socket';
import { formatDuration } from '../utils/formatters';

interface TopBarProps {
  activeView: ActiveView;
  connectionName: string;
  connectionUrl: string;
  status: ConnectionStatus;
  uptimeSeconds: number;
  isDemoMode: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onToggleDemoMode: () => void;
  onOpenMobileNav: () => void;
}

const VIEW_TITLES: Record<ActiveView, string> = {
  inspector: 'Inspector',
  connections: 'Connections',
  timeline: 'Event Timeline',
  performance: 'Performance',
  history: 'Message History',
  settings: 'Settings',
};

const STATUS_META: Record<
  ConnectionStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  connected: {
    label: 'Connected',
    dotClass: 'bg-[#10B981]',
    textClass: 'text-[#059669] dark:text-[#34D399]',
  },
  connecting: {
    label: 'Connecting',
    dotClass: 'bg-[#F59E0B]',
    textClass: 'text-[#D97706] dark:text-[#FBBF24]',
  },
  reconnecting: {
    label: 'Reconnecting',
    dotClass: 'bg-[#F59E0B]',
    textClass: 'text-[#D97706] dark:text-[#FBBF24]',
  },
  error: {
    label: 'Error',
    dotClass: 'bg-[#EF4444]',
    textClass: 'text-[#DC2626] dark:text-[#F87171]',
  },
  disconnected: {
    label: 'Disconnected',
    dotClass: 'bg-[#94A3B8] dark:bg-[#475569]',
    textClass: 'text-[#64748B] dark:text-[#94A3B8]',
  },
};

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  connectionName,
  connectionUrl,
  status,
  uptimeSeconds,
  isDemoMode,
  theme,
  onToggleTheme,
  onToggleDemoMode,
  onOpenMobileNav,
}) => {
  const statusInfo = isDemoMode
    ? {
        label: 'Demo Mode (Simulated)',
        dotClass: 'bg-[#06B6D4]',
        textClass: 'text-[#0891B2] dark:text-[#22D3EE]',
      }
    : STATUS_META[status];

  return (
    <header className="h-14 shrink-0 flex items-center justify-between gap-4 px-4 bg-[#FFFFFF] dark:bg-[#0E1117] border-b border-[#E2E6EE] dark:border-[#1E2430]">
      {/* Zone 1: Mobile Menu + Active Connection Context */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="md:hidden p-2 -ml-1 rounded-md text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24]"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="hidden sm:inline text-[13px] text-[#64748B] dark:text-[#64748B] whitespace-nowrap shrink-0">
            {VIEW_TITLES[activeView]}
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-[#CBD5E1] dark:text-[#334155]">
            /
          </span>
          <span
            className="font-display font-semibold text-[13.5px] text-[#11141B] dark:text-[#F1F5F9] truncate max-w-[160px] sm:max-w-[240px]"
            title={connectionName}
          >
            {connectionName}
          </span>
          {!isDemoMode && connectionUrl && (
            <span
              className="hidden xl:inline font-mono text-[12px] text-[#64748B] dark:text-[#64748B] truncate max-w-[280px]"
              title={connectionUrl}
            >
              {connectionUrl}
            </span>
          )}
        </div>
      </div>

      {/* Zone 2: Live Connection Status & Uptime */}
      <div className="hidden md:flex items-center gap-4 text-[12.5px] shrink-0">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className={`w-2 h-2 rounded-full shrink-0 ${statusInfo.dotClass}`} />
          <span className={`font-medium ${statusInfo.textClass}`}>{statusInfo.label}</span>
        </div>

        <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#2A3140]">
          ·
        </span>

        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="text-[#64748B] dark:text-[#64748B]">Duration</span>
          <span className="font-mono tabular-nums font-medium text-[#1E293B] dark:text-[#CBD5E1]">
            {status === 'connected' ? formatDuration(uptimeSeconds) : '--:--:--'}
          </span>
        </div>
      </div>

      {/* Zone 3: Demo Mode Toggle + Theme Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleDemoMode}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] ${
            isDemoMode
              ? 'bg-[#06B6D4]/12 border-[#06B6D4]/40 text-[#0E7490] dark:text-[#22D3EE] hover:bg-[#06B6D4]/20'
              : 'bg-transparent border-[#E2E6EE] dark:border-[#232936] text-[#475569] dark:text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24]'
          }`}
        >
          <FlaskConical className="w-3.5 h-3.5 shrink-0" />
          <span>{isDemoMode ? 'Exit Demo' : 'Demo Mode'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="p-2 rounded-lg border border-[#E2E6EE] dark:border-[#232936] text-[#475569] dark:text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF]"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
