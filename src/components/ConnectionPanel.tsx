import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Plug,
  RefreshCw,
  Trash2,
  Unplug,
  X,
} from 'lucide-react';
import {
  ConnectionProfile,
  ConnectionStatus,
  ReconnectConfig,
  ReconnectState,
} from '../types/socket';
import { validateWebSocketUrl } from '../utils/formatters';

interface ConnectionPanelProps {
  urlInput: string;
  onChangeUrl: (url: string) => void;
  protocolsInput: string;
  onChangeProtocols: (protocols: string) => void;
  status: ConnectionStatus;
  errorMessage: string | null;
  isDemoMode: boolean;
  connections: ConnectionProfile[];
  activeConnectionId: string | null;
  reconnectConfig: ReconnectConfig;
  reconnectState: ReconnectState;
  onChangeReconnectConfig: (config: ReconnectConfig) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onManualReconnect: () => void;
  onSelectProfile: (profile: ConnectionProfile, autoConnect?: boolean) => void;
  onSaveProfile: (input: {
    name: string;
    url: string;
    description: string;
    protocols?: string;
  }) => void;
  onDeleteProfile: (id: string) => void;
  onManageAllConnections: () => void;
}

export const ConnectionPanel: React.FC<ConnectionPanelProps> = ({
  urlInput,
  onChangeUrl,
  protocolsInput,
  onChangeProtocols,
  status,
  errorMessage,
  isDemoMode,
  connections,
  activeConnectionId,
  reconnectConfig,
  reconnectState,
  onChangeReconnectConfig,
  onConnect,
  onDisconnect,
  onManualReconnect,
  onSelectProfile,
  onSaveProfile,
  onDeleteProfile,
  onManageAllConnections,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveDesc, setSaveDesc] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  const urlValidation = useMemo(() => validateWebSocketUrl(urlInput), [urlInput]);

  const isBusy = status === 'connecting' || status === 'reconnecting';
  const isConnected = status === 'connected';

  const handleSubmitConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (isConnected || isBusy) {
      onDisconnect();
    } else {
      onConnect();
    }
  };

  const handleQuickSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlValidation.valid) return;
    const trimmedName = saveName.trim() || urlInput.trim();
    onSaveProfile({
      name: trimmedName,
      url: urlInput.trim(),
      description: saveDesc.trim(),
      protocols: protocolsInput.trim() || undefined,
    });
    setSaveName('');
    setSaveDesc('');
    setShowSaveForm(false);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1800);
  };

  return (
    <div className="h-full flex flex-col bg-[#FFFFFF] dark:bg-[#11141B] overflow-hidden">
      {/* Section 1: Endpoint Connection Form */}
      <div className="p-4 border-b border-[#E2E6EE] dark:border-[#1E2430] shrink-0">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-[13px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
            Connection
          </h2>
          <button
            type="button"
            onClick={() => {
              setShowSaveForm((prev) => !prev);
              if (!showSaveForm && !saveName) {
                try {
                  const host = new URL(urlInput.trim()).host;
                  setSaveName(host);
                } catch {
                  setSaveName('');
                }
              }
            }}
            className="flex items-center gap-1 text-[12px] text-[#64748B] hover:text-[#7C5CFF] dark:text-[#94A3B8] dark:hover:text-[#A78BFA] transition-colors whitespace-nowrap"
          >
            {justSaved ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#10B981]" />
                <span className="text-[#059669] dark:text-[#34D399]">Saved</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Save profile</span>
              </>
            )}
          </button>
        </div>

        <form onSubmit={handleSubmitConnect} className="space-y-2.5">
          <div>
            <label htmlFor="ws-url-input" className="sr-only">
              WebSocket URL
            </label>
            <input
              id="ws-url-input"
              type="text"
              value={urlInput}
              onChange={(e) => onChangeUrl(e.target.value)}
              placeholder="wss://echo.websocket.org"
              spellCheck={false}
              autoComplete="off"
              className="w-full px-3 py-2 rounded-lg font-mono text-[12.5px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#475569] focus:outline-none focus:border-[#7C5CFF] focus:ring-1 focus:ring-[#7C5CFF] transition-colors"
            />
          </div>

          {!urlValidation.valid && urlInput.trim().length > 0 && (
            <p className="text-[11.5px] text-[#DC2626] dark:text-[#F87171] leading-snug">
              {urlValidation.error}
            </p>
          )}

          {urlValidation.warning && (
            <p className="text-[11.5px] text-[#B45309] dark:text-[#FBBF24] leading-snug">
              {urlValidation.warning}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={!isConnected && !isBusy && !urlValidation.valid}
              className={`flex-1 flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] disabled:opacity-45 disabled:cursor-not-allowed ${
                isConnected || isBusy
                  ? 'bg-[#EF4444]/12 text-[#DC2626] dark:bg-[#EF4444]/18 dark:text-[#FCA5A5] border border-[#EF4444]/30 hover:bg-[#EF4444]/20'
                  : 'bg-[#7C5CFF] hover:bg-[#6A48F5] text-white'
              }`}
            >
              {isConnected || isBusy ? (
                <>
                  <Unplug className="w-3.5 h-3.5 shrink-0" />
                  <span>{isBusy ? 'Cancel' : 'Disconnect'}</span>
                </>
              ) : (
                <>
                  <Plug className="w-3.5 h-3.5 shrink-0" />
                  <span>Connect</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onManualReconnect}
              disabled={!urlValidation.valid && !isDemoMode}
              title="Manual reconnect"
              aria-label="Manual reconnect"
              className="p-2 rounded-lg border border-[#D8DEE9] dark:border-[#232936] text-[#475569] dark:text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors disabled:opacity-40"
            >
              <RefreshCw className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </form>

        {/* Quick Save Profile Form */}
        {showSaveForm && (
          <form
            onSubmit={handleQuickSave}
            className="mt-3 p-3 rounded-lg bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#E2E6EE] dark:border-[#232936] space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#11141B] dark:text-[#E2E8F0]">
                Save current endpoint
              </span>
              <button
                type="button"
                onClick={() => setShowSaveForm(false)}
                aria-label="Close save form"
                className="text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Profile name (e.g. Staging Gateway)"
              required
              className="w-full px-2.5 py-1.5 rounded-md text-[12px] bg-[#FFFFFF] dark:bg-[#11141B] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
            />
            <input
              type="text"
              value={saveDesc}
              onChange={(e) => setSaveDesc(e.target.value)}
              placeholder="Optional description"
              className="w-full px-2.5 py-1.5 rounded-md text-[12px] bg-[#FFFFFF] dark:bg-[#11141B] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
            />
            <button
              type="submit"
              disabled={!urlValidation.valid}
              className="w-full py-1.5 rounded-md text-[12px] font-medium bg-[#7C5CFF] hover:bg-[#6A48F5] text-white disabled:opacity-40 transition-colors"
            >
              Save to Collection
            </button>
          </form>
        )}

        {/* Subprotocols Disclosure */}
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex items-center gap-1.5 text-[12px] text-[#64748B] dark:text-[#94A3B8] hover:text-[#11141B] dark:hover:text-[#E2E8F0] transition-colors"
          >
            {showAdvanced ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
            <span>Subprotocols &amp; reconnect</span>
          </button>

          {showAdvanced && (
            <div className="mt-2.5 space-y-3 pt-2.5 border-t border-[#E2E6EE] dark:border-[#1E2430]">
              <div>
                <label
                  htmlFor="ws-subprotocols"
                  className="block text-[11.5px] text-[#64748B] dark:text-[#94A3B8] mb-1"
                >
                  Subprotocols (comma-separated)
                </label>
                <input
                  id="ws-subprotocols"
                  type="text"
                  value={protocolsInput}
                  onChange={(e) => onChangeProtocols(e.target.value)}
                  placeholder="e.g. graphql-ws, json"
                  className="w-full px-2.5 py-1.5 rounded-md font-mono text-[12px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
                />
              </div>

              {/* Reconnection Controls */}
              <div className="space-y-2">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-[12px] text-[#334155] dark:text-[#CBD5E1]">
                    Auto-reconnect on drop
                  </span>
                  <input
                    type="checkbox"
                    checked={reconnectConfig.enabled}
                    onChange={(e) =>
                      onChangeReconnectConfig({
                        ...reconnectConfig,
                        enabled: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded accent-[#7C5CFF] cursor-pointer"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="retry-interval"
                      className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] mb-1"
                    >
                      Interval (ms)
                    </label>
                    <input
                      id="retry-interval"
                      type="number"
                      min={500}
                      max={60000}
                      step={500}
                      value={reconnectConfig.intervalMs}
                      onChange={(e) =>
                        onChangeReconnectConfig({
                          ...reconnectConfig,
                          intervalMs: Math.max(500, Number(e.target.value) || 1000),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-md font-mono text-[12px] tabular-nums bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="max-retries"
                      className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] mb-1"
                    >
                      Max attempts
                    </label>
                    <input
                      id="max-retries"
                      type="number"
                      min={1}
                      max={50}
                      value={reconnectConfig.maxAttempts}
                      onChange={(e) =>
                        onChangeReconnectConfig({
                          ...reconnectConfig,
                          maxAttempts: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-md font-mono text-[12px] tabular-nums bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live Reconnection Status Notice */}
        {reconnectState.attempting && (
          <div className="mt-3 p-2.5 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-[12px] text-[#B45309] dark:text-[#FCD34D]">
            <div className="font-medium">
              Reconnecting (attempt {reconnectState.attempt} of {reconnectState.maxAttempts})
            </div>
            <div className="text-[11.5px] opacity-85 mt-0.5">
              Retrying every {(reconnectConfig.intervalMs / 1000).toFixed(1)}s. Click Cancel to stop.
            </div>
          </div>
        )}

        {/* Clear Connection Error Display */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-3 p-2.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-start gap-2 text-[12px] text-[#B91C1C] dark:text-[#FCA5A5]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="leading-snug">{errorMessage}</div>
          </div>
        )}

        {/* Demo Mode Isolation Callout */}
        {isDemoMode && (
          <div className="mt-3 p-2.5 rounded-lg bg-[#06B6D4]/10 border border-[#06B6D4]/30 text-[12px] text-[#0E7490] dark:text-[#67E8F9] leading-snug">
            Demo Mode is active. Connect to any real <span className="font-mono">ws://</span> or{' '}
            <span className="font-mono">wss://</span> URL above to switch back to live sockets.
          </div>
        )}
      </div>

      {/* Section 2: Saved Connection Profiles */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-4 py-2.5 flex items-center justify-between border-b border-[#E2E6EE] dark:border-[#1E2430] shrink-0">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-[12.5px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
              Saved Connections
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
              {connections.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onManageAllConnections}
            className="text-[12px] text-[#7C5CFF] dark:text-[#A78BFA] hover:underline whitespace-nowrap"
          >
            Manage
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E2E6EE]/70 dark:divide-[#1E2430]/70">
          {connections.length === 0 ? (
            <div className="p-5 text-center text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
              No saved connection profiles yet. Save an endpoint above or open Connections.
            </div>
          ) : (
            connections.map((profile) => {
              const isSelected = !isDemoMode && activeConnectionId === profile.id;
              return (
                <div
                  key={profile.id}
                  className={`group px-4 py-3 transition-colors ${
                    isSelected
                      ? 'bg-[#7C5CFF]/[0.07] dark:bg-[#7C5CFF]/[0.11]'
                      : 'hover:bg-[#F8F9FB] dark:hover:bg-[#151922]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectProfile(profile, false)}
                      className="text-left min-w-0 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] rounded"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[13px] font-medium truncate ${
                            isSelected
                              ? 'text-[#5B3EE6] dark:text-[#C4B5FD]'
                              : 'text-[#11141B] dark:text-[#E2E8F0]'
                          }`}
                        >
                          {profile.name}
                        </span>
                      </div>
                      <div className="font-mono text-[11.5px] text-[#64748B] dark:text-[#64748B] truncate mt-0.5">
                        {profile.url}
                      </div>
                      {profile.description && (
                        <div className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8] line-clamp-1 mt-1">
                          {profile.description}
                        </div>
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onSelectProfile(profile, true)}
                        title={`Connect to ${profile.name}`}
                        aria-label={`Connect to ${profile.name}`}
                        className="p-1.5 rounded-md text-[#64748B] hover:text-[#7C5CFF] dark:hover:text-[#A78BFA] hover:bg-[#7C5CFF]/10 transition-colors"
                      >
                        <Plug className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(profile.id)}
                        title={`Delete ${profile.name}`}
                        aria-label={`Delete ${profile.name}`}
                        className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#EF4444]/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
