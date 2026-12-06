import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Plug,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConnectionProfile } from '../types/socket';
import { formatDateTime, validateWebSocketUrl } from '../utils/formatters';

interface ConnectionsPageProps {
  connections: ConnectionProfile[];
  activeConnectionId: string | null;
  onSelectAndConnect: (profile: ConnectionProfile) => void;
  onLoadIntoWorkspace: (profile: ConnectionProfile) => void;
  onSaveProfile: (input: {
    id?: string;
    name: string;
    url: string;
    description: string;
    protocols?: string;
  }) => void;
  onDeleteProfile: (id: string) => void;
}

export const ConnectionsPage: React.FC<ConnectionsPageProps> = ({
  connections,
  activeConnectionId,
  onSelectAndConnect,
  onLoadIntoWorkspace,
  onSaveProfile,
  onDeleteProfile,
}) => {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [url, setUrl] = useState('wss://');
  const [description, setDescription] = useState('');
  const [protocols, setProtocols] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const urlCheck = useMemo(() => validateWebSocketUrl(url), [url]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return connections;
    return connections.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.url.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [connections, search]);

  const openCreateForm = () => {
    setEditingId(null);
    setName('');
    setUrl('wss://');
    setDescription('');
    setProtocols('');
    setShowForm(true);
  };

  const openEditForm = (profile: ConnectionProfile) => {
    setEditingId(profile.id);
    setName(profile.name);
    setUrl(profile.url);
    setDescription(profile.description);
    setProtocols(profile.protocols ?? '');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !urlCheck.valid) return;
    onSaveProfile({
      id: editingId ?? undefined,
      name,
      url,
      description,
      protocols,
    });
    setShowForm(false);
    setEditingId(null);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F8F9FB] dark:bg-[#0B0D11]">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[#11141B] dark:text-[#F1F5F9]">
              Connection Collections
            </h1>
            <p className="mt-1 text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
              Store WebSocket endpoints, subprotocols, and environment notes for quick switching.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium bg-[#7C5CFF] hover:bg-[#6A48F5] text-white transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Profile</span>
          </button>
        </div>

        {/* Create / Edit Profile Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
                {editingId ? 'Edit Connection Profile' : 'Create Connection Profile'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close form"
                className="p-1 text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                  Profile Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Production Realtime Gateway"
                  className="w-full px-3 py-2 rounded-lg text-[13px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                  WebSocket URL
                </label>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                  spellCheck={false}
                  placeholder="wss://api.example.com/ws"
                  className="w-full px-3 py-2 rounded-lg font-mono text-[12.5px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
                />
                {!urlCheck.valid && url.length > 0 && (
                  <p className="mt-1 text-[11.5px] text-[#DC2626] dark:text-[#F87171]">
                    {urlCheck.error}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes about authentication, expected message schema, or region"
                  className="w-full px-3 py-2 rounded-lg text-[13px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                  Subprotocols (optional)
                </label>
                <input
                  type="text"
                  value={protocols}
                  onChange={(e) => setProtocols(e.target.value)}
                  placeholder="e.g. graphql-ws, json"
                  className="w-full px-3 py-2 rounded-lg font-mono text-[12.5px] bg-[#F8F9FB] dark:bg-[#0B0D11] border border-[#D8DEE9] dark:border-[#232936] text-[#11141B] dark:text-[#F1F5F9] focus:outline-none focus:border-[#7C5CFF]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3.5 py-2 rounded-lg text-[13px] font-medium text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!name.trim() || !urlCheck.valid}
                className="px-4 py-2 rounded-lg text-[13px] font-medium bg-[#7C5CFF] hover:bg-[#6A48F5] text-white disabled:opacity-40 transition-colors"
              >
                {editingId ? 'Save Changes' : 'Create Profile'}
              </button>
            </div>
          </form>
        )}

        {/* Search Bar */}
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved connections by name or URL..."
            className="w-full pl-9 pr-3 py-2 rounded-lg text-[13px] bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] text-[#11141B] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#475569] focus:outline-none focus:border-[#7C5CFF]"
          />
        </div>

        {/* Connections Table / List */}
        <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#11141B] border border-[#E2E6EE] dark:border-[#1E2430] divide-y divide-[#E2E6EE] dark:divide-[#1E2430]">
          {filtered.length === 0 ? (
            <div className="p-10 text-center">
              <div className="text-[14px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                {connections.length === 0
                  ? 'No connection profiles saved'
                  : 'No profiles match your search'}
              </div>
              <p className="mt-1 text-[13px] text-[#64748B]">
                Create a profile to save frequently inspected WebSocket endpoints.
              </p>
            </div>
          ) : (
            filtered.map((profile) => {
              const isActive = profile.id === activeConnectionId;
              const isConfirmingDelete = confirmDeleteId === profile.id;

              return (
                <div
                  key={profile.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8F9FB]/70 dark:hover:bg-[#151922]/80 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-[14.5px] font-semibold text-[#11141B] dark:text-[#F1F5F9]">
                        {profile.name}
                      </span>
                      {profile.isSample && (
                        <>
                          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
                            ·
                          </span>
                          <span className="text-[12px] text-[#0891B2] dark:text-[#22D3EE]">
                            Sample endpoint
                          </span>
                        </>
                      )}
                      {isActive && (
                        <>
                          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
                            ·
                          </span>
                          <span className="text-[12px] font-medium text-[#7C5CFF] dark:text-[#A78BFA]">
                            Loaded in workspace
                          </span>
                        </>
                      )}
                    </div>

                    <div className="font-mono text-[12.5px] text-[#475569] dark:text-[#94A3B8] break-all">
                      {profile.url}
                    </div>

                    {profile.description && (
                      <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                        {profile.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#64748B] pt-0.5">
                      {profile.protocols && (
                        <>
                          <span className="font-mono">Protocols: {profile.protocols}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="font-mono tabular-nums">
                        {profile.lastConnectedAt
                          ? `Last connected ${formatDateTime(profile.lastConnectedAt)}`
                          : `Updated ${formatDateTime(profile.updatedAt)}`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectAndConnect(profile)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium bg-[#7C5CFF] hover:bg-[#6A48F5] text-white transition-colors whitespace-nowrap"
                    >
                      <Plug className="w-3.5 h-3.5" />
                      <span>Connect</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onLoadIntoWorkspace(profile)}
                      className="px-3 py-1.5 rounded-lg text-[12.5px] font-medium border border-[#D8DEE9] dark:border-[#232936] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors whitespace-nowrap"
                    >
                      Load
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditForm(profile)}
                      title="Edit profile"
                      aria-label={`Edit ${profile.name}`}
                      className="p-2 rounded-lg text-[#64748B] hover:text-[#11141B] dark:hover:text-[#F1F5F9] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24] transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProfile(profile.id);
                            setConfirmDeleteId(null);
                          }}
                          title="Confirm delete"
                          className="px-2 py-1 rounded text-[11.5px] font-medium bg-[#EF4444] text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          title="Cancel delete"
                          className="p-1 rounded text-[#64748B] hover:bg-[#F1F3F7] dark:hover:bg-[#171B24]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(profile.id)}
                        title="Delete profile"
                        aria-label={`Delete ${profile.name}`}
                        className="p-2 rounded-lg text-[#64748B] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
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
