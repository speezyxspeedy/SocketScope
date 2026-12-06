import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PanelLeft, PanelRight } from 'lucide-react';
import { ConnectionPanel } from './components/ConnectionPanel';
import { LiveMessageStream } from './components/LiveMessageStream';
import { RightInspectorPanel } from './components/RightInspectorPanel';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { useSocketScope } from './hooks/useSocketScope';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { HistoryPage } from './pages/HistoryPage';
import { PerformancePage } from './pages/PerformancePage';
import { SettingsPage } from './pages/SettingsPage';
import { TimelinePage } from './pages/TimelinePage';
import { ActiveView, SocketMessage } from './types/socket';

type MobileWorkspacePane = 'connection' | 'stream' | 'composer';

export default function App() {
  const scope = useSocketScope();

  const [activeView, setActiveView] = useState<ActiveView>('inspector');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Desktop 3-panel resizable & collapsible state
  const [leftWidth, setLeftWidth] = useState(292);
  const [rightWidth, setRightWidth] = useState(410);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobileWorkspacePane>('stream');

  const draggingSideRef = useRef<'left' | 'right' | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerMove = (e: MouseEvent) => {
      if (!draggingSideRef.current || !workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      if (draggingSideRef.current === 'left') {
        const nextWidth = Math.max(240, Math.min(420, e.clientX - rect.left));
        setLeftWidth(nextWidth);
      } else if (draggingSideRef.current === 'right') {
        const nextWidth = Math.max(320, Math.min(580, rect.right - e.clientX));
        setRightWidth(nextWidth);
      }
    };

    const handlePointerUp = () => {
      if (draggingSideRef.current) {
        draggingSideRef.current = null;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);
    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
    };
  }, []);

  const startResize = (side: 'left' | 'right') => {
    draggingSideRef.current = side;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const handleLoadIntoComposer = useCallback(
    (msg: SocketMessage) => {
      scope.setComposerFormat(msg.format === 'json' ? 'json' : 'text');
      scope.setComposerDraft(msg.payload);
      setActiveView('inspector');
      if (rightCollapsed) setRightCollapsed(false);
      setMobilePane('composer');
    },
    [scope, rightCollapsed]
  );

  const handleQuickConnectSample = useCallback(() => {
    const sample =
      scope.connections.find((c) => c.id === 'sample_echo_public') ?? scope.connections[0];
    if (sample) {
      scope.selectProfile(sample, true);
    } else {
      scope.connect({ url: scope.settings.sampleEchoUrl, name: 'Public Echo Server' });
    }
  }, [scope]);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#F8F9FB] dark:bg-[#0B0D11] text-[#11141B] dark:text-[#E6EAF2]">
      {/* Primary Sidebar */}
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        counts={{
          connections: scope.connections.length,
          messages: scope.liveMessages.length,
          events: scope.activeEvents.length,
          history: scope.realHistory.length,
        }}
      />

      {/* Right Main Shell */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <TopBar
          activeView={activeView}
          connectionName={scope.currentConnectionLabel}
          connectionUrl={scope.isDemoMode ? 'demo://socketscope.sandbox/live' : scope.urlInput}
          status={scope.connectionStatus}
          uptimeSeconds={scope.metrics.uptimeSeconds}
          isDemoMode={scope.isDemoMode}
          theme={scope.settings.theme}
          onToggleTheme={scope.toggleTheme}
          onToggleDemoMode={scope.toggleDemoMode}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        {/* Workspace Viewport */}
        <main className="flex-1 min-h-0 overflow-hidden relative">
          {activeView === 'inspector' && (
            <div className="h-full flex flex-col">
              {/* Mobile / Tablet Pane Switcher (< lg) */}
              <div className="lg:hidden flex items-center gap-1 p-2 bg-[#FFFFFF] dark:bg-[#11141B] border-b border-[#E2E6EE] dark:border-[#1E2430] shrink-0">
                {(
                  [
                    ['connection', 'Connection'],
                    ['stream', `Stream (${scope.liveMessages.length})`],
                    ['composer', 'Compose & Inspect'],
                  ] as const
                ).map(([paneId, label]) => (
                  <button
                    key={paneId}
                    type="button"
                    onClick={() => setMobilePane(paneId)}
                    className={`flex-1 py-1.5 px-2 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap ${
                      mobilePane === paneId
                        ? 'bg-[#7C5CFF] text-white'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Desktop Panel Collapse Strip */}
              <div className="hidden lg:flex items-center justify-between px-3 h-8 bg-[#F8F9FB] dark:bg-[#0D1016] border-b border-[#E2E6EE] dark:border-[#1E2430] text-[11.5px] text-[#64748B] shrink-0">
                <button
                  type="button"
                  onClick={() => setLeftCollapsed((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded hover:bg-[#E2E6EE]/60 dark:hover:bg-[#1B202C] hover:text-[#11141B] dark:hover:text-[#F1F5F9] transition-colors"
                >
                  <PanelLeft className="w-3.5 h-3.5" />
                  <span>{leftCollapsed ? 'Show Connections' : 'Hide Connections'}</span>
                </button>

                <div className="font-mono text-[11px] tabular-nums text-[#64748B]">
                  {scope.metrics.receivedCount} in · {scope.metrics.sentCount} out
                  {scope.metrics.lastLatencyMs !== null && ` · RTT ${scope.metrics.lastLatencyMs} ms`}
                </div>

                <button
                  type="button"
                  onClick={() => setRightCollapsed((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded hover:bg-[#E2E6EE]/60 dark:hover:bg-[#1B202C] hover:text-[#11141B] dark:hover:text-[#F1F5F9] transition-colors"
                >
                  <span>{rightCollapsed ? 'Show Composer & Inspector' : 'Hide Right Panel'}</span>
                  <PanelRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Three-Panel Main Workspace */}
              <div ref={workspaceRef} className="flex-1 min-h-0 flex overflow-hidden">
                {/* LEFT PANEL: Connections & Settings */}
                <div
                  style={{ width: leftCollapsed ? 0 : undefined }}
                  className={`${
                    mobilePane === 'connection' ? 'flex w-full' : 'hidden'
                  } lg:flex shrink-0 h-full overflow-hidden border-r border-[#E2E6EE] dark:border-[#1E2430] ${
                    leftCollapsed ? 'lg:hidden' : ''
                  }`}
                >
                  <div
                    className="w-full h-full lg:w-[var(--left-pane-w)]"
                    style={{ '--left-pane-w': `${leftWidth}px` } as React.CSSProperties}
                  >
                    <ConnectionPanel
                      urlInput={scope.urlInput}
                      onChangeUrl={scope.setUrlInput}
                      protocolsInput={scope.protocolsInput}
                      onChangeProtocols={scope.setProtocolsInput}
                      status={scope.connectionStatus}
                      errorMessage={scope.connectionError}
                      isDemoMode={scope.isDemoMode}
                      connections={scope.connections}
                      activeConnectionId={scope.activeConnectionId}
                      reconnectConfig={scope.reconnectConfig}
                      reconnectState={scope.reconnectState}
                      onChangeReconnectConfig={scope.setReconnectConfig}
                      onConnect={() => scope.connect()}
                      onDisconnect={scope.disconnect}
                      onManualReconnect={scope.manualReconnect}
                      onSelectProfile={(profile, autoConnect) => {
                        scope.selectProfile(profile, autoConnect);
                        if (autoConnect) setMobilePane('stream');
                      }}
                      onSaveProfile={scope.saveConnectionProfile}
                      onDeleteProfile={scope.deleteConnectionProfile}
                      onManageAllConnections={() => setActiveView('connections')}
                    />
                  </div>
                </div>

                {/* Left Resize Handle (Desktop) */}
                {!leftCollapsed && (
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize left panel"
                    onMouseDown={() => startResize('left')}
                    className="hidden lg:block w-1 -ml-0.5 cursor-col-resize hover:bg-[#7C5CFF]/60 active:bg-[#7C5CFF] transition-colors z-10 shrink-0"
                  />
                )}

                {/* CENTER PANEL: Live Message Stream & Event Timeline */}
                <div
                  className={`${
                    mobilePane === 'stream' ? 'flex' : 'hidden'
                  } lg:flex flex-1 min-w-0 h-full overflow-hidden`}
                >
                  <div className="w-full h-full">
                    <LiveMessageStream
                      messages={scope.liveMessages}
                      events={scope.activeEvents}
                      selectedMessageId={scope.selectedMessageId}
                      onSelectMessage={(id) => {
                        scope.setSelectedMessageId(id);
                        if (rightCollapsed) setRightCollapsed(false);
                        setMobilePane('composer');
                      }}
                      autoScroll={scope.settings.autoScroll}
                      onToggleAutoScroll={() =>
                        scope.updateSettings({ autoScroll: !scope.settings.autoScroll })
                      }
                      isPaused={scope.isPaused}
                      queuedCount={scope.queuedCount}
                      onTogglePause={scope.togglePause}
                      onClearMessages={scope.clearLiveMessages}
                      onClearEvents={scope.clearEvents}
                      onResendMessage={handleLoadIntoComposer}
                      connectionStatus={scope.connectionStatus}
                      isDemoMode={scope.isDemoMode}
                      onQuickConnectSample={handleQuickConnectSample}
                      onLaunchDemoMode={scope.toggleDemoMode}
                    />
                  </div>
                </div>

                {/* Right Resize Handle (Desktop) */}
                {!rightCollapsed && (
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize right panel"
                    onMouseDown={() => startResize('right')}
                    className="hidden lg:block w-1 -mr-0.5 cursor-col-resize hover:bg-[#7C5CFF]/60 active:bg-[#7C5CFF] transition-colors z-10 shrink-0"
                  />
                )}

                {/* RIGHT PANEL: Message Composer & Payload Inspector */}
                <div
                  style={{ width: rightCollapsed ? 0 : undefined }}
                  className={`${
                    mobilePane === 'composer' ? 'flex w-full' : 'hidden'
                  } lg:flex shrink-0 h-full overflow-hidden border-l border-[#E2E6EE] dark:border-[#1E2430] ${
                    rightCollapsed ? 'lg:hidden' : ''
                  }`}
                >
                  <div
                    className="w-full h-full lg:w-[var(--right-pane-w)]"
                    style={{ '--right-pane-w': `${rightWidth}px` } as React.CSSProperties}
                  >
                    <RightInspectorPanel
                      connectionStatus={scope.connectionStatus}
                      composerDraft={scope.composerDraft}
                      onChangeComposerDraft={scope.setComposerDraft}
                      composerFormat={scope.composerFormat}
                      onChangeComposerFormat={scope.setComposerFormat}
                      templates={scope.templates}
                      onAddTemplate={scope.addTemplate}
                      onDeleteTemplate={scope.deleteTemplate}
                      onSendMessage={scope.sendMessage}
                      onSendAppPing={scope.sendAppPing}
                      selectedMessage={scope.selectedMessage}
                      onLoadIntoComposer={handleLoadIntoComposer}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeView === 'connections' && (
            <ConnectionsPage
              connections={scope.connections}
              activeConnectionId={scope.activeConnectionId}
              onSelectAndConnect={(profile) => {
                scope.selectProfile(profile, true);
                setActiveView('inspector');
              }}
              onLoadIntoWorkspace={(profile) => {
                scope.selectProfile(profile, false);
                setActiveView('inspector');
              }}
              onSaveProfile={scope.saveConnectionProfile}
              onDeleteProfile={scope.deleteConnectionProfile}
            />
          )}

          {activeView === 'timeline' && (
            <TimelinePage
              events={scope.activeEvents}
              isDemoMode={scope.isDemoMode}
              onClearEvents={scope.clearEvents}
            />
          )}

          {activeView === 'performance' && (
            <PerformancePage
              metrics={scope.metrics}
              connectionStatus={scope.connectionStatus}
              connectionName={scope.currentConnectionLabel}
              isDemoMode={scope.isDemoMode}
              onSendAppPing={scope.sendAppPing}
            />
          )}

          {activeView === 'history' && (
            <HistoryPage
              history={scope.realHistory}
              onClearHistory={scope.clearRealHistory}
              onResendMessage={handleLoadIntoComposer}
            />
          )}

          {activeView === 'settings' && (
            <SettingsPage
              settings={scope.settings}
              onUpdateSettings={scope.updateSettings}
              onResetDefaultConnections={scope.resetDefaultConnections}
              onClearHistory={scope.clearRealHistory}
              onClearEvents={scope.clearEvents}
            />
          )}
        </main>
      </div>
    </div>
  );
}
