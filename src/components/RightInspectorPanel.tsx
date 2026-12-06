import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookmarkPlus,
  Check,
  Code2,
  Copy,
  FileJson,
  Minimize2,
  RotateCw,
  Send,
  Trash2,
  WrapText,
  X,
} from 'lucide-react';
import { ConnectionStatus, MessageTemplate, SocketMessage } from '../types/socket';
import {
  formatBytes,
  formatDateTime,
  getUtf8ByteSize,
  validateJsonString,
} from '../utils/formatters';
import { JsonHighlighter } from './JsonHighlighter';

interface RightInspectorPanelProps {
  connectionStatus: ConnectionStatus;
  composerDraft: string;
  onChangeComposerDraft: (val: string) => void;
  composerFormat: 'json' | 'text';
  onChangeComposerFormat: (fmt: 'json' | 'text') => void;
  templates: MessageTemplate[];
  onAddTemplate: (name: string, format: 'json' | 'text', payload: string) => void;
  onDeleteTemplate: (id: string) => void;
  onSendMessage: (payload: string, format: 'json' | 'text') => { ok: boolean; error?: string };
  onSendAppPing: () => { ok: boolean; error?: string };
  selectedMessage: SocketMessage | null;
  onLoadIntoComposer: (msg: SocketMessage) => void;
}

type InspectorViewTab = 'pretty' | 'raw' | 'meta';

export const RightInspectorPanel: React.FC<RightInspectorPanelProps> = ({
  connectionStatus,
  composerDraft,
  onChangeComposerDraft,
  composerFormat,
  onChangeComposerFormat,
  templates,
  onAddTemplate,
  onDeleteTemplate,
  onSendMessage,
  onSendAppPing,
  selectedMessage,
  onLoadIntoComposer,
}) => {
  const [sendFeedback, setSendFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(
    null
  );
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [inspectorTab, setInspectorTab] = useState<InspectorViewTab>('pretty');
  const [wrapLines, setWrapLines] = useState(true);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const isConnected = connectionStatus === 'connected';
  const jsonValidation = useMemo(() => {
    if (composerFormat !== 'json') return { valid: true };
    return validateJsonString(composerDraft);
  }, [composerDraft, composerFormat]);

  const draftByteSize = useMemo(() => getUtf8ByteSize(composerDraft), [composerDraft]);
  const draftLineCount = useMemo(() => Math.max(1, composerDraft.split('\n').length), [composerDraft]);

  const canSend =
    isConnected &&
    composerDraft.trim().length > 0 &&
    (composerFormat === 'text' || jsonValidation.valid);

  const handleSend = () => {
    if (!isConnected) {
      setSendFeedback({ type: 'error', text: 'Connect to a WebSocket endpoint before sending.' });
      return;
    }
    if (!composerDraft.trim()) {
      setSendFeedback({ type: 'error', text: 'Message payload cannot be empty.' });
      return;
    }
    if (composerFormat === 'json' && !jsonValidation.valid) {
      setSendFeedback({
        type: 'error',
        text: `Fix JSON syntax error before sending: ${jsonValidation.error}`,
      });
      return;
    }

    const res = onSendMessage(composerDraft, composerFormat);
    if (!res.ok) {
      setSendFeedback({ type: 'error', text: res.error ?? 'Failed to send message.' });
    } else {
      setSendFeedback({ type: 'ok', text: `Sent (${formatBytes(draftByteSize)})` });
      setTimeout(() => setSendFeedback(null), 1600);
    }
  };

  const handlePing = () => {
    const res = onSendAppPing();
    if (!res.ok) {
      setSendFeedback({ type: 'error', text: res.error ?? 'Connect before sending ping.' });
    } else {
      setSendFeedback({ type: 'ok', text: 'Ping sent — awaiting echo/pong' });
      setTimeout(() => setSendFeedback(null), 1800);
    }
  };

  const handleFormatJson = () => {
    const result = validateJsonString(composerDraft);
    if (result.valid && result.formatted) {
      onChangeComposerDraft(result.formatted);
      setSendFeedback(null);
    } else {
      setSendFeedback({ type: 'error', text: result.error ?? 'Invalid JSON' });
    }
  };

  const handleMinifyJson = () => {
    const result = validateJsonString(composerDraft);
    if (result.valid && result.parsed !== undefined) {
      onChangeComposerDraft(JSON.stringify(result.parsed));
      setSendFeedback(null);
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSend();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = composerDraft.slice(0, start) + '  ' + composerDraft.slice(end);
      onChangeComposerDraft(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const handleSaveTemplateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim() || !composerDraft.trim()) return;
    onAddTemplate(templateName, composerFormat, composerDraft);
    setTemplateName('');
    setShowSaveTemplate(false);
  };

  // Payload Inspector parsing
  const inspectedJson = useMemo(() => {
    if (!selectedMessage) return null;
    return validateJsonString(selectedMessage.payload);
  }, [selectedMessage]);

  const handleCopyInspected = () => {
    if (!selectedMessage) return;
    const textToCopy =
      inspectorTab === 'pretty' && inspectedJson?.valid && inspectedJson.formatted
        ? inspectedJson.formatted
        : selectedMessage.payload;
    navigator.clipboard?.writeText(textToCopy).catch(() => {});
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 1500);
  };

  return (
    <div className="h-full flex flex-col bg-[#FFFFFF] dark:bg-[#11141B] overflow-hidden divide-y divide-[#E2E6EE] dark:divide-[#1E2430]">
      {/* ==================== TOP HALF: MESSAGE COMPOSER ==================== */}
      <section className="flex flex-col min-h-[260px] h-[48%] shrink-0">
        {/* Composer Header */}
        <div className="px-4 h-11 flex items-center justify-between gap-2 border-b border-[#E2E6EE] dark:border-[#1E2430] shrink-0">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-[13px] font-semibold text-[#11141B] dark:text-[#F1F5F9] whitespace-nowrap">
              Composer
            </h2>

            <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#F1F3F7] dark:bg-[#0B0D11] text-[11.5px]">
              <button
                type="button"
                onClick={() => onChangeComposerFormat('json')}
                className={`px-2 py-0.5 rounded transition-colors ${
                  composerFormat === 'json'
                    ? 'bg-[#FFFFFF] dark:bg-[#1B202C] text-[#11141B] dark:text-[#F1F5F9] font-medium shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                JSON
              </button>
              <button
                type="button"
                onClick={() => onChangeComposerFormat('text')}
                className={`px-2 py-0.5 rounded transition-colors ${
                  composerFormat === 'text'
                    ? 'bg-[#FFFFFF] dark:bg-[#1B202C] text-[#11141B] dark:text-[#F1F5F9] font-medium shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                Text
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {composerFormat === 'json' && (
              <>
                <button
                  type="button"
                  onClick={handleFormatJson}
                  title="Format JSON"
                  className="p-1.5 rounded-md text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors"
                >
                  <FileJson className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleMinifyJson}
                  title="Minify JSON"
                  className="p-1.5 rounded-md text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowSaveTemplate((v) => !v)}
              title="Save as message template"
              className="p-1.5 rounded-md text-[#64748B] hover:text-[#7C5CFF] dark:hover:text-[#A78BFA] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Templates Bar */}
        <div className="px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto border-b border-[#E2E6EE]/70 dark:border-[#1E2430]/70 bg-[#F8F9FB] dark:bg-[#0D1016] shrink-0">
          <span className="text-[11px] text-[#64748B] shrink-0 mr-1">Templates:</span>
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="group inline-flex items-center rounded-md bg-[#FFFFFF] dark:bg-[#161B24] border border-[#E2E6EE] dark:border-[#232936] shrink-0"
            >
              <button
                type="button"
                onClick={() => {
                  onChangeComposerFormat(tpl.format);
                  onChangeComposerDraft(tpl.payload);
                  setSendFeedback(null);
                }}
                className="px-2 py-0.5 text-[11.5px] text-[#334155] dark:text-[#CBD5E1] hover:text-[#7C5CFF] dark:hover:text-[#A78BFA] whitespace-nowrap"
              >
                {tpl.name}
              </button>
              {!tpl.id.startsWith('tpl_') && (
                <button
                  type="button"
                  onClick={() => onDeleteTemplate(tpl.id)}
                  aria-label={`Delete template ${tpl.name}`}
                  className="pr-1.5 text-[#94A3B8] hover:text-[#EF4444]"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Save Template Inline Form */}
        {showSaveTemplate && (
          <form
            onSubmit={handleSaveTemplateSubmit}
            className="px-4 py-2 bg-[#F8F9FB] dark:bg-[#0B0D11] border-b border-[#E2E6EE] dark:border-[#1E2430] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Template name..."
              required
              className="flex-1 px-2.5 py-1 rounded-md text-[12px] bg-[#FFFFFF] dark:bg-[#11141B] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-md text-[12px] font-medium bg-[#7C5CFF] text-white hover:bg-[#6A48F5] whitespace-nowrap"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setShowSaveTemplate(false)}
              className="p-1 text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        )}

        {/* Lightweight Code / JSON Editor */}
        <div className="flex-1 min-h-0 flex bg-[#F8F9FB] dark:bg-[#0B0D11] overflow-hidden">
          <div
            aria-hidden="true"
            className="select-none py-3 px-2.5 text-right font-mono text-[11px] leading-[1.6] text-[#94A3B8] dark:text-[#475569] bg-[#F1F3F7]/60 dark:bg-[#0D1016] border-r border-[#E2E6EE] dark:border-[#1A202C] overflow-hidden tabular-nums shrink-0"
          >
            {Array.from({ length: Math.min(draftLineCount, 60) }).map((_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
          <textarea
            value={composerDraft}
            onChange={(e) => {
              onChangeComposerDraft(e.target.value);
              if (sendFeedback?.type === 'error') setSendFeedback(null);
            }}
            onKeyDown={handleEditorKeyDown}
            spellCheck={false}
            placeholder={
              composerFormat === 'json'
                ? '{\n  "action": "ping",\n  "timestamp": 1700000000\n}'
                : 'Type a plain text WebSocket message...'
            }
            aria-label="Message payload editor"
            className="flex-1 w-full h-full resize-none p-3 font-mono text-[12.5px] leading-[1.6] bg-transparent text-[#11141B] dark:text-[#E6EAF2] placeholder:text-[#94A3B8] dark:placeholder:text-[#475569] focus:outline-none overflow-auto"
          />
        </div>

        {/* JSON Validation Bar & Send Footer */}
        <div className="px-4 py-2.5 bg-[#FFFFFF] dark:bg-[#11141B] border-t border-[#E2E6EE] dark:border-[#1E2430] space-y-2 shrink-0">
          {composerFormat === 'json' && !jsonValidation.valid && composerDraft.trim().length > 0 && (
            <div className="flex items-start gap-1.5 text-[11.5px] text-[#DC2626] dark:text-[#F87171]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="font-mono break-all leading-snug">{jsonValidation.error}</span>
            </div>
          )}

          {sendFeedback && (
            <div
              className={`text-[11.5px] ${
                sendFeedback.type === 'error'
                  ? 'text-[#DC2626] dark:text-[#F87171]'
                  : 'text-[#059669] dark:text-[#34D399]'
              }`}
            >
              {sendFeedback.text}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11.5px] text-[#64748B] font-mono tabular-nums">
              <span>{formatBytes(draftByteSize)}</span>
              {composerFormat === 'json' && composerDraft.trim().length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      jsonValidation.valid
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#DC2626] dark:text-[#F87171]'
                    }
                  >
                    {jsonValidation.valid ? 'Valid JSON' : 'Invalid JSON'}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePing}
                disabled={!isConnected}
                title="Send application-level ping to measure real round-trip latency"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-medium border border-[#D8DEE9] dark:border-[#232936] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <Activity className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>Ping</span>
              </button>

              <button
                type="button"
                onClick={handleSend}
                disabled={!canSend}
                title={
                  !isConnected
                    ? 'Connect to a WebSocket server to send messages'
                    : 'Send message (Ctrl/Cmd + Enter)'
                }
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12.5px] font-medium bg-[#7C5CFF] hover:bg-[#6A48F5] text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF]"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
                <kbd className="hidden sm:inline ml-1 text-[10px] font-mono opacity-80">⌘↵</kbd>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== BOTTOM HALF: PAYLOAD INSPECTOR ==================== */}
      <section className="flex-1 flex flex-col min-h-0">
        {/* Inspector Header */}
        <div className="px-4 h-11 flex items-center justify-between gap-2 border-b border-[#E2E6EE] dark:border-[#1E2430] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-display text-[13px] font-semibold text-[#11141B] dark:text-[#F1F5F9] whitespace-nowrap">
              Payload Inspector
            </h2>

            {selectedMessage && (
              <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#F1F3F7] dark:bg-[#0B0D11] text-[11.5px]">
                {(['pretty', 'raw', 'meta'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setInspectorTab(tab)}
                    className={`px-2 py-0.5 rounded capitalize transition-colors ${
                      inspectorTab === tab
                        ? 'bg-[#FFFFFF] dark:bg-[#1B202C] text-[#11141B] dark:text-[#F1F5F9] font-medium shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    {tab === 'meta' ? 'Details' : tab}
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedMessage && (
            <div className="flex items-center gap-1 shrink-0">
              {inspectorTab !== 'meta' && (
                <button
                  type="button"
                  onClick={() => setWrapLines((v) => !v)}
                  title={wrapLines ? 'Disable line wrap' : 'Enable line wrap'}
                  className={`p-1.5 rounded-md transition-colors ${
                    wrapLines
                      ? 'text-[#7C5CFF] dark:text-[#A78BFA] bg-[#7C5CFF]/10'
                      : 'text-[#64748B] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24]'
                  }`}
                >
                  <WrapText className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyInspected}
                title="Copy payload"
                className="p-1.5 rounded-md text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors"
              >
                {copiedPayload ? (
                  <Check className="w-3.5 h-3.5 text-[#10B981]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
              {selectedMessage.direction !== 'system' && (
                <button
                  type="button"
                  onClick={() => onLoadIntoComposer(selectedMessage)}
                  title="Load into composer"
                  className="p-1.5 rounded-md text-[#64748B] hover:text-[#7C5CFF] dark:hover:text-[#A78BFA] hover:bg-[#7C5CFF]/10 transition-colors"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Inspector Body */}
        {!selectedMessage ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#F8F9FB] dark:bg-[#0B0D11]">
            <Code2 className="w-6 h-6 text-[#94A3B8] dark:text-[#475569] mb-2" />
            <div className="text-[13px] font-medium text-[#334155] dark:text-[#CBD5E1]">
              Select a frame to inspect
            </div>
            <p className="text-[12px] text-[#64748B] dark:text-[#64748B] mt-1 max-w-[240px]">
              Click any sent or received message in the live stream to view formatted JSON, raw wire
              data, and byte metrics.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0 bg-[#F8F9FB] dark:bg-[#0B0D11]">
            {/* Unboxed Metadata Bar */}
            <div className="px-4 py-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#64748B] border-b border-[#E2E6EE]/70 dark:border-[#1E2430]/70 bg-[#FFFFFF] dark:bg-[#0E1117] shrink-0">
              <span
                className={`font-medium capitalize ${
                  selectedMessage.direction === 'sent'
                    ? 'text-[#7C5CFF] dark:text-[#A78BFA]'
                    : selectedMessage.direction === 'received'
                    ? 'text-[#0891B2] dark:text-[#22D3EE]'
                    : 'text-[#64748B]'
                }`}
              >
                {selectedMessage.direction}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatBytes(selectedMessage.sizeBytes)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono uppercase">{selectedMessage.format}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatDateTime(selectedMessage.timestamp)}</span>
              {selectedMessage.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0891B2] dark:text-[#22D3EE]">Simulated</span>
                </>
              )}
            </div>

            {/* Inspector Viewport */}
            <div className="flex-1 overflow-auto p-3">
              {inspectorTab === 'pretty' && (
                <>
                  {inspectedJson?.valid && inspectedJson.formatted ? (
                    <JsonHighlighter code={inspectedJson.formatted} wrapLines={wrapLines} />
                  ) : (
                    <div className="space-y-2.5">
                      {selectedMessage.direction !== 'system' && (
                        <div className="px-3 py-2 rounded-md bg-[#F59E0B]/10 border border-[#F59E0B]/25 text-[11.5px] text-[#B45309] dark:text-[#FCD34D]">
                          Payload is not valid JSON — displaying raw text gracefully.
                        </div>
                      )}
                      <pre
                        className={`font-mono text-[12.5px] leading-[1.6] text-[#1E293B] dark:text-[#E2E8F0] ${
                          wrapLines ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'
                        }`}
                      >
                        {selectedMessage.payload}
                      </pre>
                    </div>
                  )}
                </>
              )}

              {inspectorTab === 'raw' && (
                <pre
                  className={`font-mono text-[12.5px] leading-[1.6] text-[#1E293B] dark:text-[#E2E8F0] ${
                    wrapLines ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'
                  }`}
                >
                  {selectedMessage.payload}
                </pre>
              )}

              {inspectorTab === 'meta' && (
                <dl className="grid grid-cols-1 gap-2.5 text-[12.5px]">
                  {[
                    ['Message ID', selectedMessage.id],
                    ['Direction', selectedMessage.direction],
                    ['Detected Format', selectedMessage.format.toUpperCase()],
                    ['Payload Size (UTF-8)', `${selectedMessage.sizeBytes} bytes (${formatBytes(selectedMessage.sizeBytes)})`],
                    ['Timestamp (ISO)', new Date(selectedMessage.timestamp).toISOString()],
                    ['Connection', selectedMessage.connectionName],
                    ['Endpoint URL', selectedMessage.connectionUrl],
                    ['Source', selectedMessage.isDemo ? 'Demo Mode (Simulated)' : 'Native WebSocket'],
                    ...(selectedMessage.latencyMs !== undefined
                      ? [['Measured RTT', `${selectedMessage.latencyMs} ms`]]
                      : []),
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-start justify-between gap-4 pb-2 border-b border-[#E2E6EE]/60 dark:border-[#1E2430]/70"
                    >
                      <dt className="text-[#64748B] shrink-0">{label}</dt>
                      <dd className="font-mono text-right text-[#11141B] dark:text-[#E2E8F0] break-all tabular-nums">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
