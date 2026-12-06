import React, { useState } from 'react';
import { Check, RotateCcw, Trash2 } from 'lucide-react';
import { DEFAULT_SAMPLE_ECHO_URL } from '../storage/localStore';
import { AppSettings } from '../types/socket';
import { validateWebSocketUrl } from '../utils/formatters';

interface SettingsPageProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetDefaultConnections: () => void;
  onClearHistory: () => void;
  onClearEvents: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  onUpdateSettings,
  onResetDefaultConnections,
  onClearHistory,
  onClearEvents,
}) => {
  const [sampleUrlDraft, setSampleUrlDraft] = useState(settings.sampleEchoUrl);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const sampleValidation = validateWebSocketUrl(sampleUrlDraft);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleSaveSampleUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sampleValidation.valid) return;
    onUpdateSettings({ sampleEchoUrl: sampleUrlDraft.trim() });
    flashNotice('Sample echo endpoint updated.');
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F8F9FB] dark:bg-[#0B0D11]">
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <div>
          <h1 className="font-display text-[22px] font-bold tracking-tight text-[#11141B] dark:text-[#F1F5F9]">
            Settings
          </h1>
          <p className="mt-1 text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
            Configure workspace defaults, reconnection behavior, sample echo endpoint, and local storage.
          </p>
        </div>

        {savedNotice && (
          <div className="px-4 py-2.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 flex items-center gap-2 text-[12.5px] text-[#059669] dark:text-[#34D399]">
            <Check className="w-4 h-4" />
            <span>{savedNotice}</span>
          </div>
        )}

        {/* Interface Preferences */}
        <section className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] space-y-4">
          <h2 className="font-display text-[15px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
            Interface
          </h2>

          <div className="flex items-center justify-between gap-4 py-2 border-b border-[#E2E6EE] dark:border-[#1E2430]">
            <div>
              <div className="text-[13.5px] font-medium text-[#11141B] dark:text-[#E2E8F0]">
                Color Theme
              </div>
              <div className="text-[12px] text-[#64748B]">
                Choose dark charcoal developer mode or light mode.
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F1F3F7] dark:bg-[#0B0D11] text-[12.5px]">
              {(['dark', 'light'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: mode })}
                  className={`px-3 py-1 rounded-md capitalize transition-colors ${
                    settings.theme === mode
                      ? 'bg-[#FFFFFF] dark:bg-[#1B202C] text-[#11141B] dark:text-[#F1F5F9] font-medium shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
            <div>
              <div className="text-[13.5px] font-medium text-[#11141B] dark:text-[#E2E8F0]">
                Auto-scroll Live Stream
              </div>
              <div className="text-[12px] text-[#64748B]">
                Automatically scroll to the newest incoming or outgoing message.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoScroll}
              onChange={(e) => onUpdateSettings({ autoScroll: e.target.checked })}
              className="h-4 w-4 rounded accent-[#7C5CFF] cursor-pointer"
            />
          </label>
        </section>

        {/* Sample Public Echo Endpoint */}
        <section className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] space-y-3">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
              Sample Public Echo Endpoint
            </h2>
            <p className="text-[12.5px] text-[#64748B] mt-0.5">
              Customize the URL used by the built-in Public Echo Server sample profile.
            </p>
          </div>

          <form onSubmit={handleSaveSampleUrl} className="space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={sampleUrlDraft}
                onChange={(e) => setSampleUrlDraft(e.target.value)}
                spellCheck={false}
                className="flex-1 px-3 py-2 rounded-lg font-mono text-[12.5px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
              />
              <button
                type="submit"
                disabled={!sampleValidation.valid}
                className="px-4 py-2 rounded-lg text-[12.5px] font-medium bg-[#7C5CFF] hover:bg-[#6A48F5] text-white disabled:opacity-40 whitespace-nowrap"
              >
                Save URL
              </button>
              <button
                type="button"
                onClick={() => {
                  setSampleUrlDraft(DEFAULT_SAMPLE_ECHO_URL);
                  onUpdateSettings({ sampleEchoUrl: DEFAULT_SAMPLE_ECHO_URL });
                  flashNotice('Restored default sample echo URL.');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-medium border border-[#D8DEE9] dark:border-[#232936] text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Default</span>
              </button>
            </div>
            {!sampleValidation.valid && (
              <p className="text-[11.5px] text-[#DC2626] dark:text-[#F87171]">
                {sampleValidation.error}
              </p>
            )}
          </form>
        </section>

        {/* Default Reconnection & Ping Settings */}
        <section className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] space-y-4">
          <h2 className="font-display text-[15px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
            Connection &amp; Diagnostics Defaults
          </h2>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-[13.5px] font-medium text-[#11141B] dark:text-[#E2E8F0]">
                Enable Auto-Reconnect by Default
              </div>
              <div className="text-[12px] text-[#64748B]">
                Automatically attempt reconnection when an active socket drops unexpectedly.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.defaultReconnect.enabled}
              onChange={(e) =>
                onUpdateSettings({
                  defaultReconnect: {
                    ...settings.defaultReconnect,
                    enabled: e.target.checked,
                  },
                })
              }
              className="h-4 w-4 rounded accent-[#7C5CFF] cursor-pointer"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#E2E6EE] dark:border-[#1E2430]">
            <div>
              <label className="block text-[12px] text-[#64748B] mb-1">
                Default Retry Interval (ms)
              </label>
              <input
                type="number"
                min={500}
                max={60000}
                step={500}
                value={settings.defaultReconnect.intervalMs}
                onChange={(e) =>
                  onUpdateSettings({
                    defaultReconnect: {
                      ...settings.defaultReconnect,
                      intervalMs: Math.max(500, Number(e.target.value) || 3000),
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-lg font-mono text-[12.5px] tabular-nums bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
              />
            </div>

            <div>
              <label className="block text-[12px] text-[#64748B] mb-1">
                Default Max Retries
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={settings.defaultReconnect.maxAttempts}
                onChange={(e) =>
                  onUpdateSettings({
                    defaultReconnect: {
                      ...settings.defaultReconnect,
                      maxAttempts: Math.max(1, Number(e.target.value) || 5),
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-lg font-mono text-[12.5px] tabular-nums bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
              />
            </div>

            <div>
              <label className="block text-[12px] text-[#64748B] mb-1">
                App Ping Frame Format
              </label>
              <select
                value={settings.pingPayloadType}
                onChange={(e) =>
                  onUpdateSettings({
                    pingPayloadType: e.target.value as 'json_ping' | 'plain_ping',
                  })
                }
                className="w-full px-3 py-2 rounded-lg text-[12.5px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
              >
                <option value="json_ping">JSON ping object</option>
                <option value="plain_ping">Plain text (PING:id)</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E2E6EE] dark:border-[#1E2430]">
            <label className="block text-[12px] text-[#64748B] mb-1">
              Local Message History Cap (stored in localStorage)
            </label>
            <select
              value={settings.maxHistoryItems}
              onChange={(e) =>
                onUpdateSettings({ maxHistoryItems: Number(e.target.value) || 1000 })
              }
              className="w-48 px-3 py-2 rounded-lg font-mono text-[12.5px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
            >
              <option value={250}>250 messages</option>
              <option value={500}>500 messages</option>
              <option value={1000}>1,000 messages</option>
              <option value={2500}>2,500 messages</option>
            </select>
          </div>
        </section>

        {/* Local Storage Management */}
        <section className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] space-y-3">
          <h2 className="font-display text-[15px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
            Local Storage Data
          </h2>
          <p className="text-[12.5px] text-[#64748B]">
            SocketScope stores saved connections, settings, and real message history locally in your
            browser.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                onClearHistory();
                flashNotice('Cleared persisted message history.');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-medium border border-[#EF4444]/30 text-[#DC2626] dark:text-[#F87171] hover:bg-[#EF4444]/10 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Message History</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClearEvents();
                flashNotice('Cleared event timeline.');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-medium border border-[#EF4444]/30 text-[#DC2626] dark:text-[#F87171] hover:bg-[#EF4444]/10 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Event Timeline</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onResetDefaultConnections();
                flashNotice('Restored default connection profiles.');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-medium border border-[#D8DEE9] dark:border-[#232936] text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Sample Profiles</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
