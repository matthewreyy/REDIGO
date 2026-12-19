import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import {
  WorkspaceSidebarLayout,
  type SidebarNavItem,
} from '../layouts/WorkspaceSidebarLayout';
import type { Court, CourtScheduleStatus } from '../types/redigo';
import { formatDateWithDayId, formatRupiah } from '../utils/format';

type GorTab = 'overview' | 'courts' | 'schedule' | 'history';

const FLOOR_TYPES = ['Carpet', 'Vinyl', 'Kayu', 'Karpet Sintetis', 'Beton'];

export function GorManagementPage() {
  const { session } = useAuth();
  const {
    gors,
    courts,
    loading,
    errors,
    getCourtUsageHistory,
    addCourt,
    updateCourt,
    addCourtSchedule,
    updateScheduleStatus,
  } = useRedigo();
  const gorDataError = errors.gors ?? errors.courts ?? errors.schedules;

  const managedGor = useMemo(() => {
    if (!session) return gors[0];
    return gors.find((g) => g.manager_id === session.user_id) ?? gors[0];
  }, [gors, session]);

  const gorId = managedGor?.gor_id ?? 0;

  const [activeTab, setActiveTab] = useState<GorTab>('overview');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Court Add/Edit Modal State
  const [courtModalOpen, setCourtModalOpen] = useState(false);
  const [editingCourt, setEditingCourt] = useState<Court | null>(null);
  const [courtNumberInput, setCourtNumberInput] = useState('');
  const [floorTypeInput, setFloorTypeInput] = useState('Carpet');
  const [hourlyPriceInput, setHourlyPriceInput] = useState('60000');
  const [courtSaving, setCourtSaving] = useState(false);
  const [courtFormError, setCourtFormError] = useState<string | null>(null);

  // Schedule Filter & Add Slot Form State
  const [filterCourtId, setFilterCourtId] = useState<number | 'all'>('all');
  const [filterDate, setFilterDate] = useState<string>('');
  const [slotCourtId, setSlotCourtId] = useState<number>(0);
  const [slotDate, setSlotDate] = useState('2026-12-28');
  const [slotStart, setSlotStart] = useState('15:00');
  const [slotEnd, setSlotEnd] = useState('17:00');
  const [slotStatus, setSlotStatus] =
    useState<CourtScheduleStatus>('available');
  const [slotSaving, setSlotSaving] = useState(false);
  const [slotFeedback, setSlotFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const gorCourts = useMemo(
    () => courts.filter((c) => c.gor_id === gorId),
    [courts, gorId],
  );

  useEffect(() => {
    if (
      gorCourts.length > 0 &&
      !gorCourts.some((c) => c.court_id === slotCourtId)
    ) {
      setSlotCourtId(gorCourts[0].court_id);
    }
  }, [gorCourts, slotCourtId]);

  const usageHistory = useMemo(
    () => getCourtUsageHistory(gorId),
    [getCourtUsageHistory, gorId],
  );

  // Filtered slots for Jadwal Slot tab
  const filteredSlots = useMemo(() => {
    return usageHistory.filter((row) => {
      if (filterCourtId !== 'all' && row.court_id !== filterCourtId) {
        return false;
      }
      if (filterDate && row.date !== filterDate) return false;
      return true;
    });
  }, [filterCourtId, filterDate, usageHistory]);

  // Overview KPIs
  const totalCourts = gorCourts.length;
  const bookedSlotsCount = usageHistory.filter(
    (s) => s.status === 'booked',
  ).length;
  const maintenanceSlotsCount = usageHistory.filter(
    (s) => s.status === 'maintenance',
  ).length;

  const openAddCourtModal = () => {
    setEditingCourt(null);
    setCourtNumberInput('');
    setFloorTypeInput('Carpet');
    setHourlyPriceInput('60000');
    setCourtFormError(null);
    setCourtModalOpen(true);
  };

  const openEditCourtModal = (court: Court) => {
    setEditingCourt(court);
    setCourtNumberInput(court.court_number);
    setFloorTypeInput(court.floor_type ?? 'Carpet');
    setHourlyPriceInput(String(court.hourly_price));
    setCourtFormError(null);
    setCourtModalOpen(true);
  };

  const handleSaveCourt = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!gorId) {
      setCourtFormError('Data GOR belum tersedia.');
      return;
    }
    const price = Number(hourlyPriceInput);
    setCourtSaving(true);
    setCourtFormError(null);
    const res = editingCourt
      ? await updateCourt(editingCourt.court_id, {
          court_number: courtNumberInput,
          floor_type: floorTypeInput,
          hourly_price: price,
        })
      : await addCourt({
          gor_id: gorId,
          court_number: courtNumberInput,
          floor_type: floorTypeInput,
          hourly_price: price,
        });
    setCourtSaving(false);

    if (!res.ok) {
      setCourtFormError(res.error ?? 'Gagal menyimpan data lapangan.');
      return;
    }

    setCourtModalOpen(false);
    setFeedback({
      type: 'success',
      message: editingCourt
        ? `Lapangan ${res.data?.court_number} berhasil diperbarui.`
        : `Lapangan ${res.data?.court_number} berhasil ditambahkan.`,
    });
  };

  const handleAddSchedule = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!slotCourtId) {
      setSlotFeedback({
        type: 'error',
        message: 'Pilih lapangan terlebih dahulu.',
      });
      return;
    }
    setSlotSaving(true);
    setSlotFeedback(null);
    const res = await addCourtSchedule({
      court_id: slotCourtId,
      date: slotDate,
      start_time: slotStart,
      end_time: slotEnd,
      status: slotStatus,
    });
    setSlotSaving(false);
    if (!res.ok) {
      setSlotFeedback({
        type: 'error',
        message: res.error ?? 'Gagal menambahkan slot jadwal.',
      });
      return;
    }
    setSlotFeedback({
      type: 'success',
      message: `Slot jadwal ${slotStart}–${slotEnd} (${slotDate}) berhasil ditambahkan.`,
    });
  };

  const handleToggleSlotStatus = async (
    scheduleId: number,
    currentStatus: CourtScheduleStatus,
  ) => {
    const nextStatus: CourtScheduleStatus =
      currentStatus === 'maintenance' ? 'available' : 'maintenance';
    setSlotFeedback(null);
    const res = await updateScheduleStatus(scheduleId, nextStatus);
    if (!res.ok) {
      setSlotFeedback({
        type: 'error',
        message: res.error ?? 'Gagal mengubah status slot.',
      });
      return;
    }
    setSlotFeedback({
      type: 'success',
      message: `Status slot diperbarui menjadi ${nextStatus}.`,
    });
  };

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'courts', label: 'Lapangan' },
    { id: 'schedule', label: 'Jadwal Slot' },
    { id: 'history', label: 'Riwayat Penggunaan' },
  ];

  const gorLabel = managedGor
    ? `${managedGor.gor_name}, ${managedGor.city}`
    : 'GOR Platinum, Malang';

  return (
    <WorkspaceSidebarLayout
      workspaceTitle={`GOR Management — ${managedGor?.gor_name ?? 'GOR Platinum'}`}
      contextSubtitle={gorLabel}
      navItems={navItems}
      activeTabId={activeTab}
      onSelectTab={(id) => {
        setActiveTab(id as GorTab);
        setFeedback(null);
        setSlotFeedback(null);
      }}
    >
      {/* SECTION 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl lg:text-4xl font-bold text-zinc-900 tracking-tight">
                  {gorLabel}
                </h1>
                <p className="text-sm lg:text-base text-zinc-500 mt-1">
                  {managedGor?.address} • Kelola daftar lapangan, slot anti-bentrok,
                  dan riwayat pemakaian.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('schedule')}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green transition-colors cursor-pointer"
              >
                <span>Kelola Jadwal Slot</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-10">
            {gorDataError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-rose-50 text-rose-700 text-xs sm:text-sm font-medium"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{gorDataError}</span>
              </div>
            )}
            {loading && gorCourts.length === 0 && (
              <p className="text-sm text-zinc-500">
                Memuat data GOR dan lapangan dari server...
              </p>
            )}
            {/* 3-Metric Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 border-b border-zinc-200/80 pb-6 gap-5 sm:gap-0">
              <div className="sm:pr-8">
                <span className="text-xs font-medium text-zinc-500 block">
                  Total Lapangan
                </span>
                <p className="font-display text-3xl font-bold text-zinc-900 tabular-nums mt-1">
                  {totalCourts}
                </p>
              </div>
              <div className="pt-4 sm:pt-0 sm:px-8">
                <span className="text-xs font-medium text-zinc-500 block">
                  Slot Terjadwal
                </span>
                <p className="font-display text-3xl font-bold text-emerald-brand tabular-nums mt-1">
                  {bookedSlotsCount}{' '}
                  <span className="text-sm font-normal text-zinc-400">
                    booked
                  </span>
                </p>
              </div>
              <div className="pt-4 sm:pt-0 sm:pl-8">
                <span className="text-xs font-medium text-zinc-500 block">
                  Status Maintenance
                </span>
                <p
                  className={`font-display text-3xl font-bold tabular-nums mt-1 ${
                    maintenanceSlotsCount > 0
                      ? 'text-amber-700'
                      : 'text-zinc-900'
                  }`}
                >
                  {maintenanceSlotsCount}{' '}
                  <span className="text-sm font-normal text-zinc-400">
                    slot
                  </span>
                </p>
              </div>
            </section>

            {/* Summary Courts & Upcoming Slots */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <section className="lg:col-span-5 flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-display text-base font-bold text-zinc-900">
                    Daftar Lapangan
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('courts')}
                    className="text-xs font-semibold text-emerald-brand hover:underline cursor-pointer"
                  >
                    Kelola
                  </button>
                </div>
                <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80">
                  {gorCourts.slice(0, 6).map((c) => (
                    <div
                      key={c.court_id}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-zinc-900">
                          Court {c.court_number}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {c.floor_type ?? 'Vinyl'}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-emerald-brand tabular-nums">
                        {formatRupiah(c.hourly_price)}/jam
                      </span>
                    </div>
                  ))}
                </div>
                {gorCourts.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('courts')}
                    className="self-start text-xs font-medium text-zinc-500 hover:text-emerald-brand cursor-pointer"
                  >
                    +{gorCourts.length - 6} lapangan lainnya →
                  </button>
                )}
              </section>

              <section className="lg:col-span-7 flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-display text-base font-bold text-zinc-900">
                    Preview Jadwal Terdekat
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('schedule')}
                    className="text-xs font-semibold text-emerald-brand hover:underline cursor-pointer"
                  >
                    Lihat semua
                  </button>
                </div>
                <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80">
                  {usageHistory.slice(0, 5).map((slot) => (
                    <div
                      key={slot.schedule_id}
                      className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-zinc-900">
                          Court {slot.court_number} • {slot.start_time}–
                          {slot.end_time}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {formatDateWithDayId(slot.date)}
                          {slot.event_title ? ` • ${slot.event_title}` : ''}
                        </p>
                      </div>
                      <StatusBadge status={slot.status} size="sm" />
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </>
      )}

      {/* SECTION 2: LAPANGAN */}
      {activeTab === 'courts' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl font-bold text-zinc-900 tracking-tight">
                  Lapangan
                </h1>
                <p className="text-sm text-zinc-500 mt-1">
                  Atur daftar lapangan, jenis permukaan, dan tarif sewa per jam
                  di {managedGor?.gor_name}.
                </p>
              </div>
              <button
                type="button"
                onClick={openAddCourtModal}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Lapangan</span>
              </button>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-5">
            {feedback && (
              <div
                role="status"
                className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-[#EEF6F1] text-[#006633] text-xs sm:text-sm font-medium"
              >
                <CheckCircle2
                  className="h-4 w-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{feedback.message}</span>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200/80">
                    <th className="py-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Lapangan
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Permukaan
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                      Tarif per Jam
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
                  {gorCourts.map((court) => (
                      <tr
                        key={court.court_id}
                        className="hover:bg-white/60 transition-colors"
                      >
                        <td className="py-4 pr-4 text-sm font-semibold text-zinc-900">
                          Court {court.court_number}
                        </td>
                        <td className="py-4 px-4 text-sm text-zinc-600">
                          {court.floor_type ?? 'Vinyl'}
                        </td>
                        <td className="py-4 px-4 text-right text-sm font-semibold text-emerald-brand tabular-nums">
                          {formatRupiah(court.hourly_price)}
                        </td>
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#EEF6F1] text-[#006633]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#007A3D]" />
                            Aktif
                          </span>
                        </td>
                        <td className="py-4 pl-4 text-right">
                          <button
                            type="button"
                            onClick={() => openEditCourtModal(court)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-brand hover:underline cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* SECTION 3: JADWAL SLOT */}
      {activeTab === 'schedule' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col gap-1.5">
              <h1 className="font-display text-3xl font-bold text-zinc-900 tracking-tight">
                Jadwal Slot
              </h1>
              <p className="text-sm text-zinc-500">
                Kelola ketersediaan slot harian. Sistem mencegah bentrok jam
                pada lapangan dan tanggal yang sama.
              </p>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Left: Filter + Slot Table */}
            <div className="lg:col-span-8 flex flex-col gap-5">
              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 pb-4">
                <div className="flex items-center gap-2.5">
                  <label
                    htmlFor="filter-court-select"
                    className="text-xs font-medium text-zinc-500"
                  >
                    Lapangan:
                  </label>
                  <select
                    id="filter-court-select"
                    value={filterCourtId === 'all' ? 'all' : String(filterCourtId)}
                    onChange={(e) =>
                      setFilterCourtId(
                        e.target.value === 'all' ? 'all' : Number(e.target.value),
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-semibold text-zinc-800 focus:border-emerald-brand focus:outline-none"
                  >
                    <option value="all">
                      Semua Lapangan ({gorCourts.length})
                    </option>
                    {gorCourts.map((c) => (
                      <option key={c.court_id} value={c.court_id}>
                        Court {c.court_number} ({c.floor_type ?? 'Vinyl'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    aria-label="Filter tanggal"
                    className="px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-700 focus:border-emerald-brand focus:outline-none"
                  />
                  {filterDate && (
                    <button
                      type="button"
                      onClick={() => setFilterDate('')}
                      className="text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {slotFeedback && (
                <div
                  role="status"
                  className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium ${
                    slotFeedback.type === 'success'
                      ? 'bg-[#EEF6F1] text-[#006633]'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {slotFeedback.type === 'success' ? (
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
                  <span>{slotFeedback.message}</span>
                </div>
              )}

              {filteredSlots.length === 0 ? (
                <p className="text-sm text-zinc-500 py-8 border-y border-zinc-200/80">
                  Tidak ada slot jadwal pada filter yang dipilih.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200/80">
                        <th className="py-3 pr-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                          Tanggal
                        </th>
                        <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                          Lapangan
                        </th>
                        <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                          Jam
                        </th>
                        <th className="py-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                          Event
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
                      {filteredSlots.map((slot) => (
                        <tr
                          key={slot.schedule_id}
                          className="hover:bg-white/60 transition-colors"
                        >
                          <td className="py-3.5 pr-3 text-xs sm:text-sm text-zinc-600 whitespace-nowrap">
                            {formatDateWithDayId(slot.date)}
                          </td>
                          <td className="py-3.5 px-3 text-sm font-semibold text-zinc-900 whitespace-nowrap">
                            Court {slot.court_number}
                          </td>
                          <td className="py-3.5 px-3 text-xs sm:text-sm font-medium text-zinc-800 tabular-nums whitespace-nowrap">
                            {slot.start_time}–{slot.end_time}
                          </td>
                          <td className="py-3.5 px-3 text-xs sm:text-sm text-zinc-600">
                            {slot.event_title ?? '-'}
                          </td>
                          <td className="py-3.5 px-3">
                            <StatusBadge status={slot.status} size="sm" />
                          </td>
                          <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                            {slot.event_id === null ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleSlotStatus(
                                    slot.schedule_id,
                                    slot.status,
                                  )
                                }
                                className="text-xs font-semibold text-emerald-brand hover:underline cursor-pointer"
                              >
                                {slot.status === 'maintenance'
                                  ? 'Set Available'
                                  : 'Set Maintenance'}
                              </button>
                            ) : (
                              <span className="text-xs text-zinc-400">
                                Terkunci Event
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

            {/* Right: Tambah Slot Jadwal Form (Muted Sage) */}
            <aside className="lg:col-span-4 rounded-xl bg-[#EEF4F0] border border-[#C7DBCF] p-6 flex flex-col gap-4 lg:sticky lg:top-24">
              <h2 className="font-display text-base font-bold text-zinc-900">
                Tambah Slot Jadwal
              </h2>

              <form onSubmit={handleAddSchedule} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="slot-court"
                    className="text-xs font-semibold text-zinc-700"
                  >
                    Lapangan
                  </label>
                  <select
                    id="slot-court"
                    value={slotCourtId}
                    onChange={(e) => setSlotCourtId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 text-sm text-zinc-900 focus:border-emerald-brand focus:outline-none"
                  >
                    {gorCourts.map((c) => (
                      <option key={c.court_id} value={c.court_id}>
                        Court {c.court_number} ({c.floor_type})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="slot-date"
                    className="text-xs font-semibold text-zinc-700"
                  >
                    Tanggal
                  </label>
                  <input
                    id="slot-date"
                    type="date"
                    required
                    value={slotDate}
                    onChange={(e) => setSlotDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 text-sm text-zinc-900 focus:border-emerald-brand focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="slot-start"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      Jam Mulai
                    </label>
                    <input
                      id="slot-start"
                      type="time"
                      required
                      value={slotStart}
                      onChange={(e) => setSlotStart(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 text-sm text-zinc-900 tabular-nums focus:border-emerald-brand focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="slot-end"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      Jam Selesai
                    </label>
                    <input
                      id="slot-end"
                      type="time"
                      required
                      value={slotEnd}
                      onChange={(e) => setSlotEnd(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 text-sm text-zinc-900 tabular-nums focus:border-emerald-brand focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="slot-status"
                    className="text-xs font-semibold text-zinc-700"
                  >
                    Status Awal
                  </label>
                  <select
                    id="slot-status"
                    value={slotStatus}
                    onChange={(e) =>
                      setSlotStatus(e.target.value as CourtScheduleStatus)
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 text-sm text-zinc-900 focus:border-emerald-brand focus:outline-none"
                  >
                    <option value="available">Available (Tersedia)</option>
                    <option value="maintenance">Maintenance (Perawatan)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={slotSaving}
                  className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {slotSaving ? 'Menyimpan...' : 'Simpan Slot'}
                </button>
              </form>
            </aside>
          </div>
        </>
      )}

      {/* SECTION 4: RIWAYAT PENGGUNAAN */}
      {activeTab === 'history' && (
        <>
          <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
            <header className="max-w-[1040px] px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col gap-1.5">
              <h1 className="font-display text-3xl font-bold text-zinc-900 tracking-tight">
                Riwayat Penggunaan
              </h1>
              <p className="text-sm text-zinc-500">
                Catatan seluruh jadwal pemakaian lapangan di{' '}
                {managedGor?.gor_name}.
              </p>
            </header>
          </div>

          <div className="max-w-[1040px] w-full px-4 sm:px-6 lg:px-8 py-8">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200/80">
                    <th className="py-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Tanggal
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Lapangan
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Jam
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Nama Event
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Tipe Event
                    </th>
                    <th className="py-3 pl-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80">
                  {usageHistory.map((row) => (
                    <tr
                      key={row.schedule_id}
                      className="hover:bg-white/60 transition-colors"
                    >
                      <td className="py-4 pr-4 text-sm text-zinc-600 whitespace-nowrap">
                        {formatDateWithDayId(row.date)}
                      </td>
                      <td className="py-4 px-4 text-sm font-semibold text-zinc-900 whitespace-nowrap">
                        Court {row.court_number}
                      </td>
                      <td className="py-4 px-4 text-sm text-zinc-800 tabular-nums whitespace-nowrap">
                        {row.start_time}–{row.end_time}
                      </td>
                      <td className="py-4 px-4 text-sm font-medium text-zinc-900">
                        {row.event_title ?? '-'}
                      </td>
                      <td className="py-4 px-4">
                        {row.event_type ? (
                          <StatusBadge status={row.event_type} size="sm" />
                        ) : (
                          <span className="text-xs text-zinc-400">-</span>
                        )}
                      </td>
                      <td className="py-4 pl-4 text-right">
                        <StatusBadge status={row.status} size="sm" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Modal Tambah / Edit Lapangan */}
      {courtModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-zinc-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setCourtModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="court-modal-title"
            className="w-full max-w-md rounded-xl bg-white border border-zinc-200 p-6 flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="court-modal-title"
                className="font-display text-lg font-bold text-zinc-900"
              >
                {editingCourt ? 'Edit Lapangan' : 'Tambah Lapangan'}
              </h2>
              <button
                type="button"
                onClick={() => setCourtModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {courtFormError && (
              <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{courtFormError}</span>
              </div>
            )}

            <form onSubmit={handleSaveCourt} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="modal-court-number"
                  className="text-xs font-semibold text-zinc-700"
                >
                  Nomor / Kode Lapangan
                </label>
                <input
                  id="modal-court-number"
                  type="text"
                  required
                  value={courtNumberInput}
                  onChange={(e) => setCourtNumberInput(e.target.value)}
                  placeholder="Contoh: B2"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="modal-floor-type"
                  className="text-xs font-semibold text-zinc-700"
                >
                  Jenis Permukaan
                </label>
                <select
                  id="modal-floor-type"
                  value={floorTypeInput}
                  onChange={(e) => setFloorTypeInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                >
                  {FLOOR_TYPES.map((ft) => (
                    <option key={ft} value={ft}>
                      {ft}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="modal-hourly-price"
                  className="text-xs font-semibold text-zinc-700"
                >
                  Tarif per Jam (Rp)
                </label>
                <input
                  id="modal-hourly-price"
                  type="number"
                  min={0}
                  required
                  value={hourlyPriceInput}
                  onChange={(e) => setHourlyPriceInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 tabular-nums"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCourtModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={courtSaving}
                  className="px-4 py-2 rounded-lg bg-emerald-brand text-white text-xs font-semibold hover:bg-primary-green disabled:opacity-50 cursor-pointer"
                >
                  {courtSaving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </WorkspaceSidebarLayout>
  );
}
