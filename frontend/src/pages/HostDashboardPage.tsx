import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Plus,
  X,
} from 'lucide-react';
import { AvatarChip } from '../components/AvatarChip';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import {
  WorkspaceSidebarLayout,
  type SidebarNavItem,
} from '../layouts/WorkspaceSidebarLayout';
import type {
  BracketType,
  EventType,
  MatchFormat,
  RallyPointSystem,
  SkillLevel,
} from '../types/redigo';
import { formatDateWithDayId, formatRupiah } from '../utils/format';

type HostTab = 'overview' | 'events' | 'payments' | 'create' | 'recap';

const MATCH_FORMATS: MatchFormat[] = [
  'Tunggal Putra',
  'Tunggal Putri',
  'Ganda Putra',
  'Ganda Putri',
  'Ganda Campuran',
];

const SKILL_LEVELS: SkillLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'All Level',
];

const RALLY_POINTS: RallyPointSystem[] = [15, 21, 30];

const BRACKET_TYPES: { value: BracketType; label: string }[] = [
  { value: 'single_elimination', label: 'Single Elimination (Sistem Gugur)' },
  { value: 'round_robin', label: 'Round Robin (Setengah Kompetisi)' },
  { value: 'double_elimination', label: 'Double Elimination' },
];

export function HostDashboardPage() {
  const { session } = useAuth();
  const {
    events,
    gors,
    courts,
    courtSchedules,
    registrations,
    payments,
    loading,
    errors,
    getEventQuota,
    getPaymentStatus,
    getEventCostRecap,
    verifyPayment,
    createEvent,
    updateEventStatus,
  } = useRedigo();

  const currentUserId = session?.user_id ?? 0;
  const firstName = session?.name.trim().split(/\s+/)[0] || 'Host';
  const isAdmin = session?.roles.includes('admin') ?? false;

  const [activeTab, setActiveTab] = useState<HostTab>('overview');
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [toastFeedback, setToastFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Create Event Form State
  const [eventType, setEventType] = useState<EventType>('sparring');
  const [title, setTitle] = useState('');
  const [selectedCourtId, setSelectedCourtId] = useState<number>(0);
  const [creatingEvent, setCreatingEvent] = useState(false);

  useEffect(() => {
    if (
      courts.length > 0 &&
      !courts.some((c) => c.court_id === selectedCourtId)
    ) {
      setSelectedCourtId(courts[0].court_id);
    }
  }, [courts, selectedCourtId]);
  const [date, setDate] = useState('2026-12-27');
  const [startTime, setStartTime] = useState('19:00');
  const [endTime, setEndTime] = useState('21:00');
  const [maxParticipants, setMaxParticipants] = useState('8');
  const [courtFee, setCourtFee] = useState('100000');
  const [shuttlecockFee, setShuttlecockFee] = useState('60000');
  const [otherFee, setOtherFee] = useState('0');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  // Sparring-specific
  const [targetLevel, setTargetLevel] = useState<SkillLevel>('Intermediate');
  const [matchFormat, setMatchFormat] = useState<MatchFormat>('Ganda Campuran');
  const [rallyPoints, setRallyPoints] = useState<RallyPointSystem>(21);
  // Tournament-specific
  const [category, setCategory] = useState('Ganda Putra Terbuka');
  const [bracketType, setBracketType] =
    useState<BracketType>('single_elimination');
  const [registrationFee, setRegistrationFee] = useState('300000');
  const [prizePool, setPrizePool] = useState('1000000');
  const [createFeedback, setCreateFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Host's own events (Admin sees all)
  const hostEvents = useMemo(() => {
    return events.filter((ev) => isAdmin || ev.host_id === currentUserId);
  }, [currentUserId, events, isAdmin]);

  const hostEventIds = useMemo(
    () => new Set(hostEvents.map((e) => e.event_id)),
    [hostEvents],
  );

  const allQuotas = getEventQuota();
  const allPaymentStatuses = getPaymentStatus();
  const allCostRecaps = getEventCostRecap();

  const hostQuotas = useMemo(
    () => allQuotas.filter((q) => hostEventIds.has(q.event_id)),
    [allQuotas, hostEventIds],
  );

  const hostPaymentStatuses = useMemo(
    () => allPaymentStatuses.filter((ps) => hostEventIds.has(ps.event_id)),
    [allPaymentStatuses, hostEventIds],
  );

  const hostCostRecaps = useMemo(
    () => allCostRecaps.filter((cr) => hostEventIds.has(cr.event_id)),
    [allCostRecaps, hostEventIds],
  );

  // Pending payments belonging to host's events
  const hostPendingPayments = useMemo(() => {
    const hostRegIds = new Set(
      registrations
        .filter(
          (r) =>
            hostEventIds.has(r.event_id) &&
            r.registration_status !== 'cancelled',
        )
        .map((r) => r.registration_id),
    );
    return payments.filter(
      (p) => hostRegIds.has(p.registration_id) && p.payment_status === 'pending',
    );
  }, [hostEventIds, payments, registrations]);

  // Default selected event for Peserta & Pembayaran: pick first event with pending payment
  useEffect(() => {
    if (
      selectedEventId !== null &&
      hostEvents.some((e) => e.event_id === selectedEventId)
    ) {
      return;
    }
    const eventWithPending = hostEvents.find((ev) =>
      hostPaymentStatuses.some(
        (ps) => ps.event_id === ev.event_id && ps.pending_amount > 0,
      ),
    );
    setSelectedEventId(
      eventWithPending?.event_id ?? hostEvents[0]?.event_id ?? null,
    );
  }, [hostEvents, hostPaymentStatuses, selectedEventId]);

  // Overview KPIs
  const activeEventCount = hostEvents.filter(
    (e) => e.status === 'open' || e.status === 'full',
  ).length;
  const pendingVerificationCount = hostPendingPayments.length;
  const totalVerifiedFunds = hostCostRecaps.reduce(
    (sum, r) => sum + r.total_collected,
    0,
  );

  const getEventScheduleMeta = (eventId: number) => {
    const ev = events.find((e) => e.event_id === eventId);
    const gor = ev ? gors.find((g) => g.gor_id === ev.gor_id) : undefined;
    const slots = courtSchedules
      .filter((cs) => cs.event_id === eventId)
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.start_time.localeCompare(b.start_time),
      );
    const courtNumbers = Array.from(
      new Set(
        slots
          .map(
            (s) =>
              courts.find((c) => c.court_id === s.court_id)?.court_number ?? '',
          )
          .filter(Boolean),
      ),
    );
    return {
      gorName: gor ? gor.gor_name : 'GOR Platinum',
      courtsLabel:
        courtNumbers.length > 0 ? `Lapangan ${courtNumbers.join(', ')}` : '',
      date: slots[0]?.date ?? ev?.created_at ?? '',
      timeRange:
        slots.length > 0
          ? `${slots[0].start_time}–${slots[slots.length - 1].end_time}`
          : '',
    };
  };

  // Participants & Payments for selected event
  const selectedEventParticipants = useMemo(() => {
    if (!selectedEventId) return [];
    return hostPaymentStatuses
      .filter((ps) => ps.event_id === selectedEventId)
      .map((ps) => {
        const reg = registrations.find(
          (r) => r.registration_id === ps.registration_id,
        );
        const pendingRows = payments.filter(
          (p) =>
            p.registration_id === ps.registration_id &&
            p.payment_status === 'pending',
        );
        const latestPayment = [...payments]
          .filter((p) => p.registration_id === ps.registration_id)
          .sort((a, b) => b.payment_date.localeCompare(a.payment_date))[0];
        return {
          ...ps,
          registration_status: reg?.registration_status ?? 'registered',
          pendingRows,
          latestMethod: latestPayment?.payment_method ?? '-',
        };
      });
  }, [hostPaymentStatuses, payments, registrations, selectedEventId]);

  const handleVerifyAction = async (
    paymentId: number,
    playerName: string,
    amount: number,
    status: 'verified' | 'rejected',
  ) => {
    const res = await verifyPayment(paymentId, status);
    if (!res.ok) {
      setToastFeedback({
        type: 'error',
        message: res.error ?? 'Gagal memproses verifikasi pembayaran.',
      });
      return;
    }
    setToastFeedback({
      type: 'success',
      message:
        status === 'verified'
          ? `Pembayaran ${formatRupiah(amount)} dari ${playerName} berhasil diverifikasi.`
          : `Pembayaran ${formatRupiah(amount)} dari ${playerName} ditolak.`,
    });
  };

  const handleOpenParticipants = (eventId: number) => {
    setSelectedEventId(eventId);
    setToastFeedback(null);
    setActiveTab('payments');
  };

  // Live estimation for Buat Event (Split-bill for Sparring, Flat fee for Tournament)
  const numMax = Number(maxParticipants);
  const numCourtFee = Number(courtFee) || 0;
  const numShuttleFee = Number(shuttlecockFee) || 0;
  const numOtherFee = Number(otherFee) || 0;
  const numRegFee = Number(registrationFee) || 0;
  const numPrizePool = Number(prizePool) || 0;
  const estimatedTotalCost =
    eventType === 'tournament'
      ? numMax > 0
        ? numRegFee * numMax
        : 0
      : numCourtFee + numShuttleFee + numOtherFee;
  const estimatedFeePerPlayer =
    eventType === 'tournament'
      ? numRegFee
      : numMax > 0
        ? Math.round((estimatedTotalCost / numMax) * 100) / 100
        : 0;

  const handleCreateEventSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!session) return;

    const chosenCourt = courts.find((c) => c.court_id === selectedCourtId);
    if (!chosenCourt) {
      setCreateFeedback({ type: 'error', message: 'Pilih lapangan terlebih dahulu.' });
      return;
    }

    if (eventType === 'tournament' && numRegFee <= 0) {
      setCreateFeedback({
        type: 'error',
        message: 'Biaya pendaftaran per peserta harus lebih dari Rp 0.',
      });
      return;
    }

    setCreatingEvent(true);
    setCreateFeedback(null);
    const res = await createEvent({
      host_id: session.user_id,
      gor_id: chosenCourt.gor_id,
      court_id: chosenCourt.court_id,
      date,
      start_time: startTime,
      end_time: endTime,
      title,
      event_type: eventType,
      description,
      rules,
      max_participants: Number(maxParticipants),
      court_fee: eventType === 'tournament' ? 0 : numCourtFee,
      shuttlecock_fee: eventType === 'tournament' ? 0 : numShuttleFee,
      other_fee: eventType === 'tournament' ? 0 : numOtherFee,
      registration_fee: eventType === 'tournament' ? numRegFee : undefined,
      match_format: eventType === 'sparring' ? matchFormat : undefined,
      target_skill_level: eventType === 'sparring' ? targetLevel : undefined,
      rally_point_system: eventType === 'sparring' ? rallyPoints : undefined,
      category: eventType === 'tournament' ? category : undefined,
      bracket_type: eventType === 'tournament' ? bracketType : undefined,
      prize_pool:
        eventType === 'tournament' ? numPrizePool || null : undefined,
    });
    setCreatingEvent(false);

    if (!res.ok || !res.data) {
      setCreateFeedback({
        type: 'error',
        message: res.error ?? 'Gagal membuat event baru.',
      });
      return;
    }

    setCreateFeedback({
      type: 'success',
      message: `Event "${res.data.title}" berhasil dipublikasikan dan langsung tampil di Find Events.`,
    });
    setTitle('');
    setDescription('');
    setRules('');
  };

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'events', label: 'Kelola Event' },
    {
      id: 'payments',
      label: 'Peserta & Pembayaran',
      badgeCount: pendingVerificationCount,
    },
    { id: 'create', label: 'Buat Event' },
    { id: 'recap', label: 'Rekap Biaya' },
  ];

  return (
    <WorkspaceSidebarLayout
      workspaceTitle="Host Dashboard"
      contextSubtitle="Event Host • Malang"
      navItems={navItems}
      activeTabId={activeTab}
      onSelectTab={(id) => {
        setActiveTab(id as HostTab);
        setToastFeedback(null);
        setCreateFeedback(null);
      }}
    >
      {/* SECTION 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl lg:text-4xl font-bold text-zinc-900 tracking-tight">
                  Halo, {firstName}.
                </h1>
                <p className="text-sm lg:text-base text-zinc-500 mt-1">
                  Kelola jadwal event, kuota peserta, dan verifikasi pembayaran
                  di satu tempat.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreateFeedback(null);
                  setActiveTab('create');
                }}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Buat Event</span>
              </button>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-10">
            {(errors.manageEvents ?? errors.courts ?? errors.gors) && (
              <div
                role="alert"
                className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-rose-50 text-rose-700 text-xs sm:text-sm font-medium"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errors.manageEvents ?? errors.courts ?? errors.gors}</span>
              </div>
            )}
            {loading && hostEvents.length === 0 && (
              <p className="text-sm text-zinc-500">
                Memuat data event Host dari server...
              </p>
            )}
            {/* Borderless 3-Metric KPI Strip */}
            <section
              aria-label="Ringkasan Host"
              className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 border-b border-zinc-200/80 pb-6 gap-5 sm:gap-0"
            >
              <div className="sm:pr-8">
                <span className="text-xs font-medium text-zinc-500 block">
                  Event Aktif
                </span>
                <p className="font-display text-3xl font-bold text-zinc-900 tabular-nums mt-1">
                  {activeEventCount}
                </p>
              </div>
              <div className="pt-4 sm:pt-0 sm:px-8">
                <span className="text-xs font-medium text-zinc-500 block">
                  Menunggu Verifikasi
                </span>
                <p
                  className={`font-display text-3xl font-bold tabular-nums mt-1 ${
                    pendingVerificationCount > 0
                      ? 'text-amber-700'
                      : 'text-zinc-900'
                  }`}
                >
                  {pendingVerificationCount}{' '}
                  <span className="text-sm font-normal text-zinc-400">
                    pembayaran
                  </span>
                </p>
              </div>
              <div className="pt-4 sm:pt-0 sm:pl-8">
                <span className="text-xs font-medium text-zinc-500 block">
                  Dana Terverifikasi
                </span>
                <p className="font-display text-3xl font-bold text-emerald-brand tabular-nums mt-1">
                  {formatRupiah(totalVerifiedFunds)}
                </p>
              </div>
            </section>

            {/* Compact Host Events Table */}
            <section className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-lg font-bold text-zinc-900">
                  Event Kamu
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('events')}
                  className="text-xs font-semibold text-emerald-brand hover:underline cursor-pointer"
                >
                  Kelola semua
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200/80">
                      <th className="py-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Event
                      </th>
                      <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Tipe
                      </th>
                      <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Tanggal
                      </th>
                      <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Kuota
                      </th>
                      <th className="py-3 pl-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80">
                    {hostQuotas.map((q) => {
                      const ev = hostEvents.find(
                        (item) => item.event_id === q.event_id,
                      );
                      const meta = getEventScheduleMeta(q.event_id);
                      const pendingCount = hostPaymentStatuses.filter(
                        (ps) =>
                          ps.event_id === q.event_id && ps.pending_amount > 0,
                      ).length;

                      return (
                        <tr
                          key={q.event_id}
                          className="hover:bg-white/60 transition-colors"
                        >
                          <td className="py-4 pr-4">
                            <p className="text-sm font-semibold text-zinc-900">
                              {q.title}
                            </p>
                            <div className="mt-1 flex items-center gap-2">
                              {ev && <StatusBadge status={ev.status} size="sm" />}
                              {pendingCount > 0 && (
                                <span className="text-[11px] font-medium text-amber-700">
                                  • {pendingCount} pending
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <StatusBadge status={q.event_type} size="sm" />
                          </td>
                          <td className="py-4 px-4 text-xs sm:text-sm text-zinc-500 whitespace-nowrap">
                            {formatDateWithDayId(meta.date)}
                          </td>
                          <td className="py-4 px-4 text-sm font-semibold text-zinc-900 tabular-nums whitespace-nowrap">
                            {q.total_registered} / {q.max_participants}
                          </td>
                          <td className="py-4 pl-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleOpenParticipants(q.event_id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-brand hover:underline cursor-pointer"
                            >
                              <span>Peserta &amp; Bayar</span>
                              <ArrowRight
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}

      {/* SECTION 2: KELOLA EVENT */}
      {activeTab === 'events' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl font-bold text-zinc-900 tracking-tight">
                  Kelola Event
                </h1>
                <p className="text-sm text-zinc-500 mt-1">
                  Pantau status kegiatan, sisa kuota, dan jadwal lapangan kamu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreateFeedback(null);
                  setActiveTab('create');
                }}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Buat Event</span>
              </button>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-4">
            {toastFeedback && (
              <div
                role="status"
                className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium ${
                  toastFeedback.type === 'success'
                    ? 'bg-[#EEF6F1] text-[#006633]'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {toastFeedback.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{toastFeedback.message}</span>
              </div>
            )}

            <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80">
              {hostEvents.map((ev) => {
                const quota = hostQuotas.find((q) => q.event_id === ev.event_id);
                const meta = getEventScheduleMeta(ev.event_id);
                const totalCost =
                  ev.court_fee + ev.shuttlecock_fee + ev.other_fee;
                const feePerPlayer =
                  ev.event_type === 'tournament' &&
                  typeof ev.registration_fee === 'number' &&
                  ev.registration_fee > 0
                    ? ev.registration_fee
                    : Math.round((totalCost / ev.max_participants) * 100) / 100;
                const filled = quota?.total_registered ?? 0;

                return (
                  <div
                    key={ev.event_id}
                    className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={ev.event_type} size="sm" />
                        <StatusBadge status={ev.status} size="sm" />
                        <span className="text-xs text-zinc-500 tabular-nums">
                          {filled} / {ev.max_participants} peserta
                        </span>
                      </div>
                      <h2 className="font-display text-base font-bold text-zinc-900">
                        {ev.title}
                      </h2>
                      <p className="text-xs text-zinc-500">
                        {meta.gorName}
                        {meta.courtsLabel ? ` • ${meta.courtsLabel}` : ''} •{' '}
                        {formatDateWithDayId(meta.date)}
                        {meta.timeRange ? ` (${meta.timeRange} WIB)` : ''} •{' '}
                        <span className="font-semibold text-zinc-700 tabular-nums">
                          {formatRupiah(feePerPlayer)}/org
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenParticipants(ev.event_id)}
                        className="px-3.5 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:border-zinc-400 transition-colors cursor-pointer"
                      >
                        Peserta
                      </button>
                      {(ev.status === 'open' || ev.status === 'full') && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              setToastFeedback(null);
                              const res = await updateEventStatus(
                                ev.event_id,
                                'completed',
                              );
                              if (!res.ok) {
                                setToastFeedback({
                                  type: 'error',
                                  message:
                                    res.error ??
                                    'Gagal menyelesaikan event.',
                                });
                                return;
                              }
                              setToastFeedback({
                                type: 'success',
                                message: `"${ev.title}" ditandai selesai. Peserta kini bisa saling memberi rating.`,
                              });
                            }}
                            className="px-3.5 py-2 rounded-lg bg-[#EEF4F0] border border-[#C7DBCF] text-xs font-semibold text-emerald-brand hover:bg-emerald-brand hover:text-white transition-colors cursor-pointer"
                          >
                            Selesaikan
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              setToastFeedback(null);
                              const res = await updateEventStatus(
                                ev.event_id,
                                'cancelled',
                              );
                              if (!res.ok) {
                                setToastFeedback({
                                  type: 'error',
                                  message:
                                    res.error ?? 'Gagal membatalkan event.',
                                });
                                return;
                              }
                              setToastFeedback({
                                type: 'success',
                                message: `"${ev.title}" dibatalkan.`,
                              });
                            }}
                            className="px-3.5 py-2 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            Batalkan
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* SECTION 3: PESERTA & PEMBAYARAN */}
      {activeTab === 'payments' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col gap-1.5">
              <h1 className="font-display text-3xl font-bold text-zinc-900 tracking-tight">
                Peserta &amp; Pembayaran
              </h1>
              <p className="text-sm text-zinc-500">
                Verifikasi bukti bayar peserta. Status registrasi otomatis
                terkonfirmasi saat tagihan lunas.
              </p>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
            {/* Event Selector */}
            <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200/80 pb-4">
              {hostEvents.map((ev) => {
                const isSelected = ev.event_id === selectedEventId;
                const hasPending = hostPaymentStatuses.some(
                  (ps) => ps.event_id === ev.event_id && ps.pending_amount > 0,
                );
                return (
                  <button
                    key={ev.event_id}
                    type="button"
                    onClick={() => {
                      setSelectedEventId(ev.event_id);
                      setToastFeedback(null);
                    }}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 border ${
                      isSelected
                        ? 'bg-emerald-brand text-white border-emerald-brand'
                        : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    <span>{ev.title}</span>
                    {hasPending && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected ? 'bg-amber-300' : 'bg-amber-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {toastFeedback && (
              <div
                role="status"
                className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium ${
                  toastFeedback.type === 'success'
                    ? 'bg-[#EEF6F1] text-[#006633]'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {toastFeedback.type === 'success' ? (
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
                <span>{toastFeedback.message}</span>
              </div>
            )}

            {selectedEventParticipants.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 border-y border-zinc-200/80">
                Belum ada peserta aktif yang mendaftar pada event ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200/80">
                      <th className="py-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Peserta
                      </th>
                      <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Registrasi
                      </th>
                      <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                        Tagihan
                      </th>
                      <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                        Terverifikasi
                      </th>
                      <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                        Pending
                      </th>
                      <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                        Sisa
                      </th>
                      <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Status
                      </th>
                      <th className="py-3 pl-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80">
                    {selectedEventParticipants.map((row) => (
                      <tr
                        key={row.registration_id}
                        className="hover:bg-white/60 transition-colors align-middle"
                      >
                        <td className="py-4 pr-4">
                          <div className="flex items-center gap-2.5">
                            <AvatarChip name={row.player_name} size="sm" />
                            <div>
                              <p className="text-sm font-semibold text-zinc-900 whitespace-nowrap">
                                {row.player_name}
                              </p>
                              <p className="text-[11px] text-zinc-500">
                                Metode: {row.latestMethod}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-3">
                          <StatusBadge status={row.registration_status} size="sm" />
                        </td>
                        <td className="py-4 px-3 text-right text-sm font-medium text-zinc-800 tabular-nums whitespace-nowrap">
                          {formatRupiah(row.amount_due)}
                        </td>
                        <td className="py-4 px-3 text-right text-sm font-semibold text-emerald-brand tabular-nums whitespace-nowrap">
                          {formatRupiah(row.total_verified)}
                        </td>
                        <td className="py-4 px-3 text-right text-sm font-medium text-amber-700 tabular-nums whitespace-nowrap">
                          {row.pending_amount > 0
                            ? formatRupiah(row.pending_amount)
                            : '-'}
                        </td>
                        <td
                          className={`py-4 px-3 text-right text-sm font-semibold tabular-nums whitespace-nowrap ${
                            row.remaining_due > 0
                              ? 'text-rose-700'
                              : 'text-zinc-500'
                          }`}
                        >
                          {formatRupiah(row.remaining_due)}
                        </td>
                        <td className="py-4 px-3">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={row.payment_state} size="sm" />
                            {row.pendingRows.length > 0 && (
                              <StatusBadge
                                status="pending_verification"
                                size="sm"
                              />
                            )}
                          </div>
                        </td>
                        <td className="py-4 pl-3 text-right whitespace-nowrap">
                          {row.pendingRows.length > 0 ? (
                            <div className="flex flex-col items-end gap-1.5">
                              {row.pendingRows.map((pendingPay) => (
                                <div
                                  key={pendingPay.payment_id}
                                  className="inline-flex items-center gap-1.5"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleVerifyAction(
                                        pendingPay.payment_id,
                                        row.player_name,
                                        pendingPay.amount_paid,
                                        'verified',
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-brand text-white text-xs font-semibold hover:bg-primary-green transition-colors cursor-pointer"
                                  >
                                    <Check
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Verifikasi</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleVerifyAction(
                                        pendingPay.payment_id,
                                        row.player_name,
                                        pendingPay.amount_paid,
                                        'rejected',
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50 transition-colors cursor-pointer"
                                  >
                                    <X
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Tolak</span>
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-400">
                              {row.payment_state === 'Lunas'
                                ? 'Selesai'
                                : 'Menunggu bayar'}
                            </span>
                          )}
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

      {/* SECTION 4: BUAT EVENT */}
      {activeTab === 'create' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col gap-1.5">
              <h1 className="font-display text-3xl font-bold text-zinc-900 tracking-tight">
                Buat Event Baru
              </h1>
              <p className="text-sm text-zinc-500">
                Jadwal lapangan divalidasi otomatis agar tidak bentrok dengan
                slot aktif.
              </p>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8">
            <form
              onSubmit={handleCreateEventSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start"
            >
              {/* Left Form Columns */}
              <div className="lg:col-span-8 flex flex-col gap-6">
                {createFeedback && (
                  <div
                    role="status"
                    className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium ${
                      createFeedback.type === 'success'
                        ? 'bg-[#EEF6F1] text-[#006633]'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {createFeedback.type === 'success' ? (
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
                    <span>{createFeedback.message}</span>
                  </div>
                )}

                {/* Event Type Tabs */}
                <div className="flex items-center gap-6 border-b border-zinc-200/80">
                  {(
                    [
                      { id: 'sparring', label: 'Sparring' },
                      { id: 'tournament', label: 'Tournament' },
                    ] as const
                  ).map((t) => {
                    const isActive = eventType === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setEventType(t.id);
                          setCreateFeedback(null);
                        }}
                        className={`relative pb-3 text-sm font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? 'text-emerald-brand'
                            : 'text-zinc-500 hover:text-zinc-900'
                        }`}
                      >
                        {t.label}
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-emerald-brand"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Common Fields (2-column grid on desktop) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <label
                      htmlFor="ev-title"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      Judul Event
                    </label>
                    <input
                      id="ev-title"
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={
                        eventType === 'sparring'
                          ? 'Contoh: Sparring Minggu Sore'
                          : 'Contoh: Platinum Open Cup 2026'
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                    />
                  </div>

                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <label
                      htmlFor="ev-court"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      GOR &amp; Lapangan
                    </label>
                    <select
                      id="ev-court"
                      value={selectedCourtId}
                      onChange={(e) =>
                        setSelectedCourtId(Number(e.target.value))
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                    >
                      {courts.map((c) => {
                        const gor = gors.find((g) => g.gor_id === c.gor_id);
                        return (
                          <option key={c.court_id} value={c.court_id}>
                            {gor?.gor_name ?? 'GOR'} — Lapangan {c.court_number}{' '}
                            ({c.floor_type} • {formatRupiah(c.hourly_price)}/jam)
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="ev-date"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      Tanggal
                    </label>
                    <input
                      id="ev-date"
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="ev-start"
                        className="text-xs font-semibold text-zinc-700"
                      >
                        Jam Mulai
                      </label>
                      <input
                        id="ev-start"
                        type="time"
                        required
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 tabular-nums"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="ev-end"
                        className="text-xs font-semibold text-zinc-700"
                      >
                        Jam Selesai
                      </label>
                      <input
                        id="ev-end"
                        type="time"
                        required
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Dynamic Fields: Sparring vs Tournament */}
                  {eventType === 'sparring' ? (
                    <>
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="ev-level"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Target Level
                        </label>
                        <select
                          id="ev-level"
                          value={targetLevel}
                          onChange={(e) =>
                            setTargetLevel(e.target.value as SkillLevel)
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                        >
                          {SKILL_LEVELS.map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {lvl}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="ev-format"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Format Main
                        </label>
                        <select
                          id="ev-format"
                          value={matchFormat}
                          onChange={(e) =>
                            setMatchFormat(e.target.value as MatchFormat)
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                        >
                          {MATCH_FORMATS.map((fmt) => (
                            <option key={fmt} value={fmt}>
                              {fmt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="ev-rally"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Sistem Poin
                        </label>
                        <select
                          id="ev-rally"
                          value={rallyPoints}
                          onChange={(e) =>
                            setRallyPoints(
                              Number(e.target.value) as RallyPointSystem,
                            )
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                        >
                          {RALLY_POINTS.map((pt) => (
                            <option key={pt} value={pt}>
                              {pt} Rally Point
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="ev-category"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Kategori Turnamen
                        </label>
                        <input
                          id="ev-category"
                          type="text"
                          required
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          placeholder="Contoh: Ganda Putra Pemula"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="ev-bracket"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Format Turnamen
                        </label>
                        <select
                          id="ev-bracket"
                          value={bracketType}
                          onChange={(e) =>
                            setBracketType(e.target.value as BracketType)
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                        >
                          {BRACKET_TYPES.map((bt) => (
                            <option key={bt.value} value={bt.value}>
                              {bt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="ev-max"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      Maksimal Peserta
                    </label>
                    <input
                      id="ev-max"
                      type="number"
                      min={2}
                      required
                      value={maxParticipants}
                      onChange={(e) => setMaxParticipants(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 tabular-nums"
                    />
                  </div>

                  {/* Cost Components: Flat Fee for Tournament vs Split-Bill for Sparring */}
                  {eventType === 'tournament' ? (
                    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-200/80">
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="ev-reg-fee"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Biaya Pendaftaran per Peserta (Rp)
                        </label>
                        <input
                          id="ev-reg-fee"
                          type="number"
                          min={1}
                          required
                          value={registrationFee}
                          onChange={(e) => setRegistrationFee(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 tabular-nums"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="ev-prize"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Prize Pool (Rp)
                        </label>
                        <input
                          id="ev-prize"
                          type="number"
                          min={0}
                          value={prizePool}
                          onChange={(e) => setPrizePool(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 tabular-nums"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-zinc-200/80">
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="ev-court-fee"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Biaya Lapangan (Rp)
                        </label>
                        <input
                          id="ev-court-fee"
                          type="number"
                          min={0}
                          required
                          value={courtFee}
                          onChange={(e) => setCourtFee(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 tabular-nums"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="ev-shuttle-fee"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Biaya Kok (Rp)
                        </label>
                        <input
                          id="ev-shuttle-fee"
                          type="number"
                          min={0}
                          required
                          value={shuttlecockFee}
                          onChange={(e) => setShuttlecockFee(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 tabular-nums"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="ev-other-fee"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Biaya Lainnya (Rp)
                        </label>
                        <input
                          id="ev-other-fee"
                          type="number"
                          min={0}
                          required
                          value={otherFee}
                          onChange={(e) => setOtherFee(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 tabular-nums"
                        />
                      </div>
                    </div>
                  )}

                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <label
                      htmlFor="ev-desc"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      Deskripsi Singkat
                    </label>
                    <input
                      id="ev-desc"
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Contoh: Sparring santai level menengah dengan rotasi pasangan."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                    />
                  </div>

                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <label
                      htmlFor="ev-rules"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      Aturan Tambahan (Opsional)
                    </label>
                    <input
                      id="ev-rules"
                      type="text"
                      value={rules}
                      onChange={(e) => setRules(e.target.value)}
                      placeholder="Contoh: Bawa raket sendiri, kok disediakan."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Live Cost Preview (Muted Sage) */}
              <aside className="lg:col-span-4 rounded-xl bg-[#EEF4F0] border border-[#C7DBCF] p-6 flex flex-col gap-5 lg:sticky lg:top-24">
                <h2 className="font-display text-base font-bold text-zinc-900">
                  {eventType === 'tournament'
                    ? 'Ringkasan Pendaftaran'
                    : 'Estimasi Patungan'}
                </h2>

                {eventType === 'tournament' ? (
                  <>
                    <div className="flex flex-col gap-2.5 text-sm border-y border-[#C7DBCF]/80 py-4">
                      <div className="flex justify-between text-zinc-600">
                        <span>Kuota Maksimal</span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {numMax > 0 ? `${numMax} peserta` : '-'}
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-600">
                        <span>Target Pemasukan</span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {formatRupiah(estimatedTotalCost)}
                        </span>
                      </div>
                      {numPrizePool > 0 && (
                        <div className="flex justify-between text-zinc-600">
                          <span>Prize Pool</span>
                          <span className="font-semibold text-emerald-brand tabular-nums">
                            {formatRupiah(numPrizePool)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div>
                      <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 block">
                        Biaya Pendaftaran (Flat)
                      </span>
                      <p className="font-display text-3xl font-bold text-emerald-brand tabular-nums mt-1">
                        {formatRupiah(numRegFee)}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-col gap-2.5 text-sm border-y border-[#C7DBCF]/80 py-4">
                      <div className="flex justify-between text-zinc-600">
                        <span>Total Biaya Event</span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {formatRupiah(estimatedTotalCost)}
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-600">
                        <span>Dibagi Kuota</span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {numMax > 0 ? `${numMax} pemain` : '-'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 block">
                        Patungan per Pemain
                      </span>
                      <p className="font-display text-3xl font-bold text-emerald-brand tabular-nums mt-1">
                        {formatRupiah(estimatedFeePerPlayer)}
                      </p>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={creatingEvent}
                  className="w-full inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {creatingEvent ? 'Mempublikasikan...' : 'Publikasikan Event'}
                </button>
              </aside>
            </form>
          </div>
        </>
      )}

      {/* SECTION 5: REKAP BIAYA */}
      {activeTab === 'recap' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col gap-1.5">
              <h1 className="font-display text-3xl font-bold text-zinc-900 tracking-tight">
                Rekap Biaya
              </h1>
              <p className="text-sm text-zinc-500">
                Ringkasan estimasi biaya, dana terverifikasi, dan sisa
                kekurangan untuk setiap event.
              </p>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
            <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80">
              {hostCostRecaps.map((recap) => {
                const ev = hostEvents.find((e) => e.event_id === recap.event_id);
                const isTournament = ev?.event_type === 'tournament';
                const maxP = ev?.max_participants ?? 0;
                const pendingSum = hostPaymentStatuses
                  .filter((ps) => ps.event_id === recap.event_id)
                  .reduce((sum, ps) => sum + ps.pending_amount, 0);
                const progressPct =
                  recap.total_cost > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (recap.total_collected / recap.total_cost) * 100,
                        ),
                      )
                    : 0;

                return (
                  <article
                    key={recap.event_id}
                    className="py-6 flex flex-col gap-4"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="font-display text-base font-bold text-zinc-900">
                            {recap.title}
                          </h2>
                          {ev && <StatusBadge status={ev.event_type} size="sm" />}
                        </div>
                        <p className="text-xs text-zinc-500 mt-1 tabular-nums">
                          {isTournament
                            ? `${recap.total_participants} / ${maxP} peserta terdaftar • Pemasukan terverifikasi ${progressPct}%`
                            : `${recap.total_participants} peserta terdaftar • Pencapaian dana ${progressPct}%`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenParticipants(recap.event_id)}
                        className="text-xs font-semibold text-emerald-brand hover:underline cursor-pointer"
                      >
                        Lihat peserta
                      </button>
                    </div>

                    {isTournament ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-[11px] text-zinc-500 block">
                            Target Pemasukan
                          </span>
                          <span className="font-semibold text-zinc-900 tabular-nums">
                            {formatRupiah(recap.total_cost)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-zinc-500 block">
                            Pemasukan Terverifikasi
                          </span>
                          <span className="font-semibold text-emerald-brand tabular-nums">
                            {formatRupiah(recap.total_collected)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-zinc-500 block">
                            Pending
                          </span>
                          <span
                            className={`font-semibold tabular-nums ${
                              pendingSum > 0 ? 'text-amber-700' : 'text-zinc-500'
                            }`}
                          >
                            {formatRupiah(pendingSum)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-zinc-500 block">
                            Peserta Terdaftar
                          </span>
                          <span className="font-semibold text-zinc-900 tabular-nums">
                            {recap.total_participants} / {maxP}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-[11px] text-zinc-500 block">
                            Total Estimasi Biaya
                          </span>
                          <span className="font-semibold text-zinc-900 tabular-nums">
                            {formatRupiah(recap.total_cost)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-zinc-500 block">
                            Dana Terverifikasi
                          </span>
                          <span className="font-semibold text-emerald-brand tabular-nums">
                            {formatRupiah(recap.total_collected)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-zinc-500 block">
                            Pending
                          </span>
                          <span
                            className={`font-semibold tabular-nums ${
                              pendingSum > 0 ? 'text-amber-700' : 'text-zinc-500'
                            }`}
                          >
                            {formatRupiah(pendingSum)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-zinc-500 block">
                            Sisa Kekurangan
                          </span>
                          <span
                            className={`font-semibold tabular-nums ${
                              recap.total_outstanding > 0
                                ? 'text-rose-700'
                                : 'text-zinc-500'
                            }`}
                          >
                            {formatRupiah(recap.total_outstanding)}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Thin Collection Progress Bar */}
                    <div className="h-1.5 w-full rounded-full bg-zinc-200/70 overflow-hidden">
                      <div
                        className="h-full bg-emerald-brand transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </>
      )}
    </WorkspaceSidebarLayout>
  );
}
