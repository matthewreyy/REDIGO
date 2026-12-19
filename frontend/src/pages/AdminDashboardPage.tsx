import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Search,
  Shield,
  X,
} from 'lucide-react';
import { AvatarChip } from '../components/AvatarChip';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import { ROLE_LABELS } from '../constants/roles';
import {
  WorkspaceSidebarLayout,
  type SidebarNavItem,
} from '../layouts/WorkspaceSidebarLayout';
import { ApiError, api, getAuthToken } from '../lib/api';
import type { EventStatus, HostRequest, RoleName, User } from '../types/redigo';
import { formatDateId, formatDateWithDayId } from '../utils/format';

type AdminTab = 'users' | 'host_requests' | 'events';
type RoleFilter = 'all' | RoleName;
type EventStatusFilter = 'all' | EventStatus;

const ALL_ROLES: RoleName[] = ['player', 'host', 'gor_manager', 'admin'];
const EVENT_STATUS_FILTERS: { value: EventStatusFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'open', label: 'Open' },
  { value: 'full', label: 'Full' },
  { value: 'completed', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
];

export function AdminDashboardPage() {
  const { session } = useAuth();
  const {
    users,
    events,
    gors,
    courtSchedules,
    loading,
    errors,
    getEventQuota,
    setUserRoles,
    updateEventStatus,
    refreshUsers,
  } = useRedigo();

  const [activeTab, setActiveTab] = useState<AdminTab>('users');

  // Users & Roles Filters + Modal
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [draftRoles, setDraftRoles] = useState<RoleName[]>([]);
  const [modalError, setModalError] = useState<string | null>(null);
  const [savingRoles, setSavingRoles] = useState(false);
  const [userFeedback, setUserFeedback] = useState<string | null>(null);

  // Events Moderation Filters
  const [eventSearch, setEventSearch] = useState('');
  const [eventStatusFilter, setEventStatusFilter] =
    useState<EventStatusFilter>('all');
  const [eventFeedback, setEventFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Host Role Requests State (from GET /api/host-requests)
  const [hostRequests, setHostRequests] = useState<HostRequest[]>([]);
  const [hostRequestsLoading, setHostRequestsLoading] = useState(false);
  const [hostRequestsError, setHostRequestsError] = useState<string | null>(null);
  const [hostRequestFeedback, setHostRequestFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadHostRequests = useCallback(async () => {
    if (!getAuthToken()) return;
    setHostRequestsLoading(true);
    setHostRequestsError(null);
    try {
      const rows = await api.get<HostRequest[]>('/api/host-requests');
      if (Array.isArray(rows)) {
        setHostRequests(rows);
      }
    } catch (err) {
      setHostRequestsError(
        err instanceof ApiError
          ? err.message
          : 'Gagal memuat daftar pengajuan role Host.',
      );
    } finally {
      setHostRequestsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHostRequests();
  }, [loadHostRequests]);

  const pendingHostRequestsCount = useMemo(
    () => hostRequests.filter((r) => r.status === 'pending').length,
    [hostRequests],
  );

  const handleReviewHostRequest = async (
    requestId: number,
    userName: string,
    action: 'approve' | 'reject',
  ) => {
    setHostRequestFeedback(null);
    try {
      await api.patch(`/api/host-requests/${requestId}/${action}`);
      setHostRequestFeedback({
        type: 'success',
        message:
          action === 'approve'
            ? `Pengajuan role Host untuk ${userName} disetujui.`
            : `Pengajuan role Host untuk ${userName} ditolak.`,
      });
      await loadHostRequests();
      if (action === 'approve') {
        await refreshUsers();
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal memproses pengajuan role Host.';
      setHostRequestFeedback({ type: 'error', message: msg });
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users
      .map((u) => ({ user: u, roles: u.roles ?? [] }))
      .filter((item) => {
        if (roleFilter !== 'all' && !item.roles.includes(roleFilter)) {
          return false;
        }
        if (q) {
          const hay = `${item.user.name} ${item.user.email}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [roleFilter, userSearch, users]);

  const quotas = getEventQuota();
  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return events
      .filter((ev) => {
        if (eventStatusFilter !== 'all' && ev.status !== eventStatusFilter) {
          return false;
        }
        if (q) {
          const hostName =
            ev.host_name ??
            users.find((u) => u.user_id === ev.host_id)?.name ??
            '';
          const gorName =
            ev.gor_name ??
            gors.find((g) => g.gor_id === ev.gor_id)?.gor_name ??
            '';
          const hay = `${ev.title} ${hostName} ${gorName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((ev) => {
        const hostName =
          ev.host_name ??
          users.find((u) => u.user_id === ev.host_id)?.name ??
          '-';
        const gorName =
          ev.gor_name ??
          gors.find((g) => g.gor_id === ev.gor_id)?.gor_name ??
          '-';
        const quota = quotas.find((item) => item.event_id === ev.event_id);
        const slots = courtSchedules
          .filter((cs) => cs.event_id === ev.event_id)
          .sort((a, b) => a.date.localeCompare(b.date));
        return {
          event: ev,
          hostName,
          gorName,
          date: slots[0]?.date ?? ev.created_at,
          totalRegistered: quota?.total_registered ?? 0,
        };
      });
  }, [
    courtSchedules,
    eventSearch,
    eventStatusFilter,
    events,
    gors,
    quotas,
    users,
  ]);

  const openRoleModal = (user: User, currentRoles: RoleName[]) => {
    setEditingUser(user);
    setDraftRoles(currentRoles);
    setModalError(null);
  };

  const toggleDraftRole = (roleName: RoleName) => {
    setModalError(null);
    setDraftRoles((prev) =>
      prev.includes(roleName)
        ? prev.filter((r) => r !== roleName)
        : [...prev, roleName],
    );
  };

  const handleSaveRoles = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingRoles(true);
    setModalError(null);
    const res = await setUserRoles(editingUser.user_id, draftRoles);
    setSavingRoles(false);
    if (!res.ok) {
      setModalError(res.error ?? 'Gagal memperbarui role pengguna.');
      return;
    }
    setUserFeedback(
      `Peran untuk ${editingUser.name} berhasil diperbarui (${draftRoles.map((r) => ROLE_LABELS[r]).join(', ')}).`,
    );
    setEditingUser(null);
  };

  const handleModerateEvent = async (
    eventId: number,
    title: string,
    nextStatus: EventStatus,
  ) => {
    setEventFeedback(null);
    const res = await updateEventStatus(eventId, nextStatus);
    if (!res.ok) {
      setEventFeedback({
        type: 'error',
        message: res.error ?? 'Gagal memperbarui status event.',
      });
      return;
    }
    setEventFeedback({
      type: 'success',
      message: `Status event "${title}" diubah menjadi ${nextStatus}.`,
    });
  };

  const navItems: SidebarNavItem[] = [
    { id: 'users', label: 'Kelola User & Role' },
    {
      id: 'host_requests',
      label: 'Pengajuan Role Host',
      badgeCount: pendingHostRequestsCount,
    },
    { id: 'events', label: 'Manajemen Event' },
  ];

  return (
    <WorkspaceSidebarLayout
      workspaceTitle="Administration"
      contextSubtitle="System Admin • Full Access"
      navItems={navItems}
      activeTabId={activeTab}
      onSelectTab={(id) => {
        setActiveTab(id as AdminTab);
        setUserFeedback(null);
        setEventFeedback(null);
        setHostRequestFeedback(null);
        if (id === 'host_requests') {
          void loadHostRequests();
        }
      }}
    >
      {/* SECTION 1: KELOLA USER & ROLE */}
      {activeTab === 'users' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col gap-1.5">
              <h1 className="font-display text-3xl lg:text-4xl font-bold text-zinc-900 tracking-tight">
                Kelola User &amp; Role
              </h1>
              <p className="text-sm lg:text-base text-zinc-500">
                Atur peran Player, Host, GOR Manager, dan Admin untuk setiap
                akun terdaftar.
              </p>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
            {/* Search + Role Filter */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200/80 pb-4">
              <div className="relative w-full md:max-w-xs">
                <Search
                  className="h-4 w-4 text-zinc-400 absolute left-0 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama atau email..."
                  aria-label="Cari nama atau email"
                  className="w-full pl-6 pr-2 py-2 bg-transparent border-0 border-b border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 placeholder:text-zinc-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
                {(
                  [
                    { value: 'all', label: 'Semua' },
                    { value: 'player', label: 'Player' },
                    { value: 'host', label: 'Host' },
                    { value: 'gor_manager', label: 'GOR Manager' },
                    { value: 'admin', label: 'Admin' },
                  ] as const
                ).map((item) => {
                  const isActive = roleFilter === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setRoleFilter(item.value)}
                      className={`pb-1 font-semibold border-b-2 transition-colors cursor-pointer ${
                        isActive
                          ? 'border-emerald-brand text-emerald-brand'
                          : 'border-transparent text-zinc-500 hover:text-zinc-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {errors.users && (
              <div
                role="alert"
                className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-rose-50 text-rose-700 text-xs sm:text-sm font-medium"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errors.users}</span>
              </div>
            )}

            {userFeedback && (
              <div
                role="status"
                className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-[#EEF6F1] text-[#006633] text-xs sm:text-sm font-medium"
              >
                <CheckCircle2
                  className="h-4 w-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{userFeedback}</span>
              </div>
            )}

            {loading && users.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 border-y border-zinc-200/80">
                Memuat daftar pengguna dari server...
              </p>
            ) : filteredUsers.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 border-y border-zinc-200/80">
                Tidak ada pengguna yang cocok dengan filter saat ini.
              </p>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200/80">
                    <th className="py-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Nama
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Email
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Role Aktif
                    </th>
                    <th className="py-3 pl-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80">
                  {filteredUsers.map(({ user, roles: owned }) => (
                    <tr
                      key={user.user_id}
                      className="hover:bg-white/60 transition-colors"
                    >
                      <td className="py-4 pr-4">
                        <div className="flex items-center gap-3">
                          <AvatarChip name={user.name} size="sm" />
                          <span className="text-sm font-semibold text-zinc-900 whitespace-nowrap">
                            {user.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-sm text-zinc-500">
                        {user.email}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {owned.map((roleName) => (
                            <StatusBadge
                              key={roleName}
                              status={roleName}
                              size="sm"
                            />
                          ))}
                        </div>
                      </td>
                      <td className="py-4 pl-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openRoleModal(user, owned)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:border-emerald-brand hover:text-emerald-brand transition-colors cursor-pointer"
                        >
                          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Kelola Role</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>
        </>
      )}

      {/* SECTION 2: PENGAJUAN ROLE HOST */}
      {activeTab === 'host_requests' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col gap-1.5">
              <h1 className="font-display text-3xl lg:text-4xl font-bold text-zinc-900 tracking-tight">
                Pengajuan Role Host
              </h1>
              <p className="text-sm lg:text-base text-zinc-500">
                Tinjau dan konfirmasi pengajuan pengguna yang ingin menjadi Host
                kegiatan di REDIGO.
              </p>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
            {hostRequestsError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-rose-50 text-rose-700 text-xs sm:text-sm font-medium"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{hostRequestsError}</span>
              </div>
            )}

            {hostRequestFeedback && (
              <div
                role="status"
                className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium ${
                  hostRequestFeedback.type === 'success'
                    ? 'bg-[#EEF6F1] text-[#006633]'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {hostRequestFeedback.type === 'success' ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="h-4 w-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <span>{hostRequestFeedback.message}</span>
              </div>
            )}

            {hostRequestsLoading && hostRequests.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 border-y border-zinc-200/80">
                Memuat daftar pengajuan role Host...
              </p>
            ) : hostRequests.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 border-y border-zinc-200/80">
                Belum ada pengajuan role Host saat ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200/80">
                      <th className="py-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Pengguna
                      </th>
                      <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Alasan / Komunitas
                      </th>
                      <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Tanggal
                      </th>
                      <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Status
                      </th>
                      <th className="py-3 pl-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80">
                    {hostRequests.map((req) => {
                      const displayName = req.user_name ?? `User #${req.user_id}`;
                      return (
                        <tr
                          key={req.request_id}
                          className="hover:bg-white/60 transition-colors align-middle"
                        >
                          <td className="py-4 pr-4">
                            <div className="flex items-center gap-3">
                              <AvatarChip name={displayName} size="sm" />
                              <div>
                                <p className="text-sm font-semibold text-zinc-900 whitespace-nowrap">
                                  {displayName}
                                </p>
                                <p className="text-xs text-zinc-500">
                                  {req.user_email ?? '-'}
                                  {req.user_phone ? ` • ${req.user_phone}` : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4 text-sm text-zinc-600 max-w-xs">
                            {req.reason || (
                              <span className="text-zinc-400 italic">
                                Tanpa catatan
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4 text-xs sm:text-sm text-zinc-500 whitespace-nowrap">
                            {formatDateId(req.created_at)}
                          </td>
                          <td className="py-4 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                req.status === 'pending'
                                  ? 'bg-amber-50 text-amber-800'
                                  : req.status === 'approved'
                                    ? 'bg-[#EEF6F1] text-[#006633]'
                                    : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {req.status === 'pending'
                                ? 'Pending'
                                : req.status === 'approved'
                                  ? 'Disetujui'
                                  : 'Ditolak'}
                            </span>
                          </td>
                          <td className="py-4 pl-4 text-right whitespace-nowrap">
                            {req.status === 'pending' ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleReviewHostRequest(
                                      req.request_id,
                                      displayName,
                                      'approve',
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-brand text-white text-xs font-semibold hover:bg-primary-green transition-colors cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Setujui</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleReviewHostRequest(
                                      req.request_id,
                                      displayName,
                                      'reject',
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 transition-colors cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Tolak</span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-zinc-400">
                                Selesai
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* SECTION 3: MANAJEMEN EVENT */}
      {activeTab === 'events' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col gap-1.5">
              <h1 className="font-display text-3xl lg:text-4xl font-bold text-zinc-900 tracking-tight">
                Manajemen Event
              </h1>
              <p className="text-sm lg:text-base text-zinc-500">
                Moderasi seluruh event sparring dan turnamen lintas GOR.
              </p>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
            {/* Search + Status Filter */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200/80 pb-4">
              <div className="relative w-full md:max-w-xs">
                <Search
                  className="h-4 w-4 text-zinc-400 absolute left-0 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                  placeholder="Cari judul event, host, atau GOR..."
                  aria-label="Cari event"
                  className="w-full pl-6 pr-2 py-2 bg-transparent border-0 border-b border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 placeholder:text-zinc-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
                {EVENT_STATUS_FILTERS.map((item) => {
                  const isActive = eventStatusFilter === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setEventStatusFilter(item.value)}
                      className={`pb-1 font-semibold border-b-2 transition-colors cursor-pointer ${
                        isActive
                          ? 'border-emerald-brand text-emerald-brand'
                          : 'border-transparent text-zinc-500 hover:text-zinc-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {(errors.manageEvents ?? errors.events) && (
              <div
                role="alert"
                className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-rose-50 text-rose-700 text-xs sm:text-sm font-medium"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errors.manageEvents ?? errors.events}</span>
              </div>
            )}

            {eventFeedback && (
              <div
                role="status"
                className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium ${
                  eventFeedback.type === 'success'
                    ? 'bg-[#EEF6F1] text-[#006633]'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {eventFeedback.type === 'success' ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="h-4 w-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <span>{eventFeedback.message}</span>
              </div>
            )}

            {loading && events.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 border-y border-zinc-200/80">
                Memuat daftar event dari server...
              </p>
            ) : filteredEvents.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 border-y border-zinc-200/80">
                Tidak ada event yang cocok dengan filter saat ini.
              </p>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200/80">
                    <th className="py-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Judul Event
                    </th>
                    <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Host
                    </th>
                    <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Tipe
                    </th>
                    <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Tanggal
                    </th>
                    <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Kuota
                    </th>
                    <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Status
                    </th>
                    <th className="py-3 pl-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                      Moderasi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80">
                  {filteredEvents.map(
                    ({ event, hostName, gorName, date, totalRegistered }) => (
                      <tr
                        key={event.event_id}
                        className="hover:bg-white/60 transition-colors"
                      >
                        <td className="py-4 pr-4">
                          <p className="text-sm font-semibold text-zinc-900">
                            {event.title}
                          </p>
                          <p className="text-xs text-zinc-500">{gorName}</p>
                        </td>
                        <td className="py-4 px-3 text-sm text-zinc-600 whitespace-nowrap">
                          {hostName}
                        </td>
                        <td className="py-4 px-3">
                          <StatusBadge status={event.event_type} size="sm" />
                        </td>
                        <td className="py-4 px-3 text-xs sm:text-sm text-zinc-500 whitespace-nowrap">
                          {formatDateWithDayId(date)}
                        </td>
                        <td className="py-4 px-3 text-sm font-medium text-zinc-800 tabular-nums whitespace-nowrap">
                          {totalRegistered} / {event.max_participants}
                        </td>
                        <td className="py-4 px-3">
                          <StatusBadge status={event.status} size="sm" />
                        </td>
                        <td className="py-4 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {(event.status === 'open' ||
                              event.status === 'full') && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleModerateEvent(
                                      event.event_id,
                                      event.title,
                                      'completed',
                                    )
                                  }
                                  className="text-xs font-semibold text-emerald-brand hover:underline cursor-pointer"
                                >
                                  Selesaikan
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleModerateEvent(
                                      event.event_id,
                                      event.title,
                                      'cancelled',
                                    )
                                  }
                                  className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                                >
                                  Batalkan
                                </button>
                              </>
                            )}
                            {event.status === 'cancelled' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleModerateEvent(
                                    event.event_id,
                                    event.title,
                                    'open',
                                  )
                                }
                                className="text-xs font-semibold text-emerald-brand hover:underline cursor-pointer"
                              >
                                Buka Kembali
                              </button>
                            )}
                            {event.status === 'completed' && (
                              <span className="text-xs text-zinc-400">
                                Selesai
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
            )}
          </div>
        </>
      )}

      {/* Modal Kelola Role */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-zinc-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setEditingUser(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-modal-title"
            className="w-full max-w-md rounded-xl bg-white border border-zinc-200 p-6 flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="role-modal-title"
                  className="font-display text-lg font-bold text-zinc-900"
                >
                  Kelola Role — {editingUser.name}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {editingUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveRoles} className="flex flex-col gap-4">
              <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80">
                {ALL_ROLES.map((roleName) => {
                  const checked = draftRoles.includes(roleName);
                  const isSelfAdmin =
                    session?.user_id === editingUser.user_id &&
                    roleName === 'admin';

                  return (
                    <label
                      key={roleName}
                      className={`py-3 flex items-center justify-between gap-3 ${
                        isSelfAdmin ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isSelfAdmin}
                          onChange={() => toggleDraftRole(roleName)}
                          className="h-4 w-4 rounded accent-emerald-brand"
                        />
                        <span className="text-sm font-medium text-zinc-900">
                          {ROLE_LABELS[roleName]}
                        </span>
                      </div>
                      <span className="text-xs text-zinc-400">
                        {isSelfAdmin ? 'Terkunci (akun aktif)' : roleName}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingRoles}
                  className="px-4 py-2 rounded-lg bg-emerald-brand text-white text-xs font-semibold hover:bg-primary-green disabled:opacity-50 cursor-pointer"
                >
                  {savingRoles ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </WorkspaceSidebarLayout>
  );
}
