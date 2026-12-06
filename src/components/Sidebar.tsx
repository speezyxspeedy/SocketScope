import React from 'react';
import {
  Activity,
  Clock,
  FolderKanban,
  Gauge,
  History,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react';
import { ActiveView } from '../types/socket';

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  counts: {
    connections: number;
    messages: number;
    events: number;
    history: number;
  };
}

interface NavItem {
  id: ActiveView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
}

export const SocketScopeMark: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="2" width="24" height="24" rx="6" className="fill-[#7C5CFF]/15 stroke-[#7C5CFF]" strokeWidth="1.5" />
    <path
      d="M7.5 14H10.5L12.5 9.5L15.5 18.5L17.5 14H20.5"
      className="stroke-[#06B6D4] dark:stroke-[#22D3EE]"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="7.5" cy="14" r="1.5" className="fill-[#7C5CFF]" />
    <circle cx="20.5" cy="14" r="1.5" className="fill-[#06B6D4] dark:fill-[#22D3EE]" />
  </svg>
);

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  counts,
}) => {
  const navItems: NavItem[] = [
    { id: 'inspector', label: 'Message Inspector', icon: Activity, count: counts.messages },
    { id: 'connections', label: 'Connections', icon: FolderKanban, count: counts.connections },
    { id: 'timeline', label: 'Event Timeline', icon: Clock, count: counts.events },
    { id: 'performance', label: 'Performance', icon: Gauge },
    { id: 'history', label: 'History', icon: History, count: counts.history },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderContent = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex flex-col h-full bg-[#FFFFFF] dark:bg-[#0E1117] border-r border-[#E2E6EE] dark:border-[#1E2430] select-none">
        {/* Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-[#E2E6EE] dark:border-[#1E2430] shrink-0 ${
            isCompact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onSelectView('inspector');
              if (isMobileDrawer) onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] rounded-md"
          >
            <SocketScopeMark className="w-7 h-7 shrink-0" />
            {!isCompact && (
              <span className="font-display font-bold text-[15px] tracking-tight text-[#11141B] dark:text-[#F1F5F9] whitespace-nowrap">
                SocketScope
              </span>
            )}
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-2 rounded-md text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="p-1.5 rounded-md text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 py-3 px-2.5 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={isCompact ? item.label : undefined}
                onClick={() => {
                  onSelectView(item.id);
                  if (isMobileDrawer) onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] ${
                  isCompact ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5'
                } ${
                  isActive
                    ? 'bg-[#7C5CFF]/12 text-[#5B3EE6] dark:bg-[#7C5CFF]/16 dark:text-[#C4B5FD] font-medium'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F3F7] dark:hover:bg-[#161B24] hover:text-[#11141B] dark:hover:text-[#E2E8F0]'
                }`}
              >
                <Icon
                  className={`w-[17px] h-[17px] shrink-0 ${
                    isActive
                      ? 'text-[#7C5CFF] dark:text-[#A78BFA]'
                      : 'text-[#64748B] dark:text-[#64748B]'
                  }`}
                />
                {!isCompact && (
                  <>
                    <span className="text-[13.5px] truncate flex-1 text-left whitespace-nowrap">
                      {item.label}
                    </span>
                    {item.count !== undefined && item.count > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#64748B]">
                        {item.count > 999 ? '999+' : item.count}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Expand Action when Collapsed */}
        {!isMobileDrawer && isCompact && (
          <div className="p-2.5 border-t border-[#E2E6EE] dark:border-[#1E2430] flex justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="p-2 rounded-md text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block shrink-0 transition-[width] duration-150 ${
          collapsed ? 'w-[60px]' : 'w-[228px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[260px] max-w-[82vw] h-full shadow-2xl">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
