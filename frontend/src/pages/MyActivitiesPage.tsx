import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AvatarChip } from '../components/AvatarChip';
import { DateBlock } from '../components/DateBlock';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import { PlayerTopNavLayout } from '../layouts/PlayerTopNavLayout';
import { formatDateWithDayId, formatRupiah } from '../utils/format';

type ActivityTab = 'upcoming' | 'payments' | 'history';

export function MyActivitiesPage() {
  const { session } = useAuth();
  const {
    events,
    gors,
    courtSchedules,
    registrations,
    ratingCandidates,
    loading,
    errors,
    getPaymentStatus,
    addRating,
    cancelRegistration,
  } = useRedigo();

  const [activeTab, setActiveTab] = useState<ActivityTab>('payments');
  const [selectedTargetKey, setSelectedTargetKey] = useState<string>('');
  const [skillScore, setSkillScore] = useState<number>(4);
  const [sportsmanshipScore, setSportsmanshipScore] = useState<number>(5);
  const [notes, setNotes] = useState<string>('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [cancellingRegId, setCancellingRegId] = useState<number | null>(null);
  const [activityFeedback, setActivityFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [ratingFeedback, setRatingFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const currentUserId = session?.user_id ?? 0;

  const getEventMeta = (eventId: number) => {
    const ev = events.find((e) => e.event_id === eventId);
    const gor = ev ? gors.find((g) => g.gor_id === ev.gor_id) : undefined;
    const slots = courtSchedules
      .filter((cs) => cs.event_id === eventId)
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.start_time.localeCompare(b.start_time),
      );
    return {
      event: ev,
      gorName: gor ? `${gor.gor_name}, ${gor.city}` : 'GOR Platinum, Malang',
      date: slots[0]?.date ?? ev?.created_at ?? '',
      timeRange:
        slots.length > 0
          ? `${slots[0].start_time}–${slots[slots.length - 1].end_time}`
          : '',
    };
  };

  const myPaymentRows = useMemo(() => {
    return getPaymentStatus().filter((row) => row.player_id === currentUserId);
  }, [currentUserId, getPaymentStatus]);

  const actionNeededPayments = useMemo(
    () =>
      myPaymentRows.filter(
        (row) => row.remaining_due > 0 || row.pending_amount > 0,
      ),
    [myPaymentRows],
  );
  const settledPayments = useMemo(
    () =>
      myPaymentRows.filter(
        (row) => row.remaining_due <= 0 && row.pending_amount <= 0,
      ),
    [myPaymentRows],
  );

  const totalRemaining = myPaymentRows.reduce(
    (sum, r) => sum + r.remaining_due,
    0,
  );
  const totalPending = myPaymentRows.reduce(
    (sum, r) => sum + r.pending_amount,
    0,
  );

  const myActiveRegistrations = useMemo(() => {
    return registrations.filter(
      (r) =>
        r.player_id === currentUserId && r.registration_status !== 'cancelled',
    );
  }, [currentUserId, registrations]);

  const upcomingRows = useMemo(() => {
    return myActiveRegistrations.filter((r) => {
      const ev = events.find((e) => e.event_id === r.event_id);
      return ev && (ev.status === 'open' || ev.status === 'full');
    });
  }, [events, myActiveRegistrations]);

  const historyRows = useMemo(() => {
    return myActiveRegistrations.filter((r) => {
      const ev = events.find((e) => e.event_id === r.event_id);
      return ev && ev.status === 'completed';
    });
  }, [events, myActiveRegistrations]);

  const unratedCandidates = useMemo(
    () => ratingCandidates.filter((c) => !c.existingRating),
    [ratingCandidates],
  );
  const alreadyRatedCandidates = useMemo(
    () => ratingCandidates.filter((c) => Boolean(c.existingRating)),
    [ratingCandidates],
  );

  useEffect(() => {
    if (
      unratedCandidates.length > 0 &&
      !unratedCandidates.some((c) => c.key === selectedTargetKey)
    ) {
      setSelectedTargetKey(unratedCandidates[0].key);
    } else if (unratedCandidates.length === 0) {
      setSelectedTargetKey('');
    }
  }, [selectedTargetKey, unratedCandidates]);

  useEffect(() => {
    setRatingFeedback(null);
    setNotes('');
  }, [currentUserId]);

  const activeTarget = unratedCandidates.find(
    (c) => c.key === selectedTargetKey,
  );

  const handleSubmitRating = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeTarget || !session) return;

    setSubmittingRating(true);
    setRatingFeedback(null);
    const result = await addRating(
      activeTarget.targetUserId,
      activeTarget.eventId,
      skillScore,
      sportsmanshipScore,
      notes,
    );
    setSubmittingRating(false);

    if (!result.ok) {
      setRatingFeedback({
        type: 'error',
        message: result.error ?? 'Gagal mengirim rating.',
      });
      return;
    }

    setRatingFeedback({
      type: 'success',
      message: `Rating untuk ${activeTarget.targetUserName} (${skillScore}/5 Skill, ${sportsmanshipScore}/5 Sportivitas) tersimpan.`,
    });
    setNotes('');
  };

  const handleCancelRegistration = async (
    registrationId: number,
    eventTitle: string,
  ) => {
    setCancellingRegId(registrationId);
    setActivityFeedback(null);
    const res = await cancelRegistration(registrationId);
    setCancellingRegId(null);
    if (!res.ok) {
      setActivityFeedback({
        type: 'error',
        message: res.error ?? 'Gagal membatalkan pendaftaran.',
      });
      return;
    }
    setActivityFeedback({
      type: 'success',
      message: `Pendaftaran pada "${eventTitle}" berhasil dibatalkan.`,
    });
  };

  return (
    <PlayerTopNavLayout mobileTitle="My Activities">
      {/* Subtle Mint Header Wash + Underline Tabs */}
      <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
        <header className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-7 lg:pt-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="pb-4">
            <h1 className="font-display text-3xl lg:text-4xl font-bold text-zinc-900 tracking-tight">
              My Activities
            </h1>
            <p className="text-sm lg:text-base text-zinc-500 mt-1">
              Pantau jadwal main, status patungan, dan rating rekan main kamu.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Activities tabs"
            className="flex items-center gap-7"
          >
            {(
              [
                { id: 'upcoming', label: 'Upcoming', count: upcomingRows.length },
                { id: 'payments', label: 'Payments', count: myPaymentRows.length },
                { id: 'history', label: 'History', count: historyRows.length },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setActivityFeedback(null);
                    setRatingFeedback(null);
                  }}
                  className={`relative pb-3.5 text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'text-emerald-brand'
                      : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-xs font-normal text-zinc-400 tabular-nums">
                    {tab.count}
                  </span>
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
        </header>
      </div>

      <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 flex flex-col gap-10">
        {(activeTab === 'history'
          ? (errors.ratings ?? errors.registrations)
          : errors.registrations) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-rose-50 text-rose-700 text-xs sm:text-sm font-medium"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {activeTab === 'history'
                ? (errors.ratings ?? errors.registrations)
                : errors.registrations}
            </span>
          </div>
        )}
        {loading && myPaymentRows.length === 0 && upcomingRows.length === 0 && (
          <p className="text-sm text-zinc-500">
            Memuat aktivitas dan tagihan Anda dari server...
          </p>
        )}

        {/* TAB: PAYMENTS */}
        {activeTab === 'payments' && (
          <div className="flex flex-col gap-10">
            {/* Borderless 3-Metric Summary Strip with Vertical Hairlines */}
            <section
              aria-label="Ringkasan pembayaran"
              className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 border-b border-zinc-200 pb-6 gap-5 sm:gap-0"
            >
              <div className="sm:pr-8">
                <span className="text-xs font-medium text-zinc-500 block">
                  Total Sisa Tagihan
                </span>
                <p
                  className={`font-display text-2xl sm:text-3xl font-bold tabular-nums mt-1 ${
                    totalRemaining > 0 ? 'text-rose-700' : 'text-emerald-brand'
                  }`}
                >
                  {formatRupiah(totalRemaining)}
                </p>
              </div>
              <div className="pt-4 sm:pt-0 sm:px-8">
                <span className="text-xs font-medium text-zinc-500 block">
                  Pending Verifikasi
                </span>
                <p
                  className={`font-display text-2xl sm:text-3xl font-bold tabular-nums mt-1 ${
                    totalPending > 0 ? 'text-amber-700' : 'text-zinc-900'
                  }`}
                >
                  {formatRupiah(totalPending)}
                </p>
              </div>
              <div className="pt-4 sm:pt-0 sm:pl-8">
                <span className="text-xs font-medium text-zinc-500 block">
                  Event Lunas
                </span>
                <p className="font-display text-2xl sm:text-3xl font-bold text-emerald-brand tabular-nums mt-1">
                  {settledPayments.length}{' '}
                  <span className="text-sm font-normal text-zinc-400">
                    / {myPaymentRows.length}
                  </span>
                </p>
              </div>
            </section>

            {myPaymentRows.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center gap-3">
                <p className="font-display text-base font-bold text-zinc-900">
                  Belum ada tagihan aktif
                </p>
                <p className="text-sm text-zinc-500 max-w-md">
                  Daftar ke kegiatan sparring atau turnamen terbuka untuk mulai
                  bermain dan memantau patungan di sini.
                </p>
                <Link
                  to="/player/events"
                  className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-brand text-white text-xs sm:text-sm font-semibold hover:bg-primary-green transition-colors"
                >
                  <span>Cari Event</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <>
                {/* Group 1: Perlu Dibayar & Pending (Spacious Rows with border-b, NO side strips) */}
                {actionNeededPayments.length > 0 && (
                  <section
                    aria-labelledby="unpaid-heading"
                    className="flex flex-col gap-3"
                  >
                    <h2
                      id="unpaid-heading"
                      className="font-display text-base font-bold text-zinc-900"
                    >
                      Perlu Dibayar &amp; Pending
                    </h2>

                    <div className="divide-y divide-zinc-200 border-t border-b border-zinc-200">
                      {actionNeededPayments.map((row) => {
                        const meta = getEventMeta(row.event_id);
                        const isTournament =
                          meta.event?.event_type === 'tournament';
                        const hasPending = row.pending_amount > 0;
                        const verifiedPct =
                          row.amount_due > 0
                            ? Math.min(
                                100,
                                Math.round(
                                  (row.total_verified / row.amount_due) * 100,
                                ),
                              )
                            : 0;
                        const pendingPct =
                          row.amount_due > 0
                            ? Math.min(
                                100 - verifiedPct,
                                Math.round(
                                  (row.pending_amount / row.amount_due) * 100,
                                ),
                              )
                            : 0;

                        return (
                          <div
                            key={row.registration_id}
                            className="py-5 grid grid-cols-1 lg:grid-cols-12 items-start lg:items-center gap-4"
                          >
                            <div className="lg:col-span-4 flex items-center gap-4 min-w-0">
                              <DateBlock date={meta.date} size="sm" />
                              <div className="min-w-0">
                                <h3 className="font-display text-base font-bold text-zinc-900 truncate">
                                  {row.title}
                                </h3>
                                <p className="text-xs text-zinc-500 mt-0.5 truncate">
                                  {isTournament
                                    ? 'Biaya Pendaftaran'
                                    : 'Patungan'}{' '}
                                  • {meta.gorName}
                                </p>
                              </div>
                            </div>

                            {/* Progress Bar + Breakdown */}
                            <div className="lg:col-span-4 flex flex-col gap-1.5">
                              <div className="flex items-center justify-between text-xs text-zinc-500 tabular-nums">
                                <span>
                                  Terverifikasi{' '}
                                  <strong className="text-zinc-800 font-semibold">
                                    {formatRupiah(row.total_verified)}
                                  </strong>{' '}
                                  / {formatRupiah(row.amount_due)}
                                </span>
                                {hasPending && (
                                  <span className="text-amber-700 font-medium">
                                    +{formatRupiah(row.pending_amount)} pending
                                  </span>
                                )}
                              </div>
                              <div className="h-1 w-full rounded-full bg-zinc-100 overflow-hidden flex">
                                {verifiedPct > 0 && (
                                  <div
                                    className="h-full bg-emerald-brand"
                                    style={{ width: `${verifiedPct}%` }}
                                  />
                                )}
                                {pendingPct > 0 && (
                                  <div
                                    className="h-full bg-amber-400"
                                    style={{ width: `${pendingPct}%` }}
                                  />
                                )}
                              </div>
                            </div>

                            {/* Status & Remaining + Pay Action */}
                            <div className="lg:col-span-4 flex flex-wrap items-center justify-between lg:justify-end gap-4">
                              <div className="flex flex-col lg:items-end gap-0.5">
                                <span className="font-display text-lg font-bold text-rose-700 tabular-nums">
                                  {formatRupiah(row.remaining_due)}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <StatusBadge
                                    status={row.payment_state}
                                    size="sm"
                                  />
                                  {hasPending && (
                                    <StatusBadge
                                      status="pending_verification"
                                      size="sm"
                                    />
                                  )}
                                </div>
                              </div>

                              <Link
                                to={`/player/checkout/${row.registration_id}`}
                                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-emerald-brand text-white text-xs sm:text-sm font-semibold hover:bg-primary-green transition-colors whitespace-nowrap"
                              >
                                <span>Pay</span>
                                <ArrowRight
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Group 2: Sudah Lunas (Calm Compact Rows with border-b) */}
                {settledPayments.length > 0 && (
                  <section
                    aria-labelledby="settled-heading"
                    className="flex flex-col gap-3"
                  >
                    <h2
                      id="settled-heading"
                      className="font-display text-base font-bold text-zinc-900"
                    >
                      Sudah Lunas
                    </h2>

                    <div className="divide-y divide-zinc-200 border-t border-b border-zinc-200">
                      {settledPayments.map((row) => {
                        const meta = getEventMeta(row.event_id);
                        const isTournament =
                          meta.event?.event_type === 'tournament';
                        return (
                          <div
                            key={row.registration_id}
                            className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-zinc-900 truncate">
                                {row.title}
                              </p>
                              <p className="text-xs text-zinc-500">
                                {isTournament
                                  ? 'Biaya Pendaftaran'
                                  : 'Patungan'}{' '}
                                • {formatDateWithDayId(meta.date)} •{' '}
                                {meta.gorName}
                              </p>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                              <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                                {formatRupiah(row.amount_due)}
                              </span>
                              <StatusBadge status="Lunas" size="sm" />
                              <Link
                                to={`/player/checkout/${row.registration_id}`}
                                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 transition-colors"
                              >
                                Riwayat
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB: UPCOMING */}
        {activeTab === 'upcoming' && (
          <section
            aria-labelledby="upcoming-heading"
            className="flex flex-col gap-4"
          >
            <h2
              id="upcoming-heading"
              className="font-display text-lg font-bold text-zinc-900"
            >
              Kegiatan Mendatang
            </h2>

            {activityFeedback && (
              <div
                role="status"
                className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium ${
                  activityFeedback.type === 'success'
                    ? 'bg-[#EEF6F1] text-[#006633]'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {activityFeedback.type === 'success' ? (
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
                <span>{activityFeedback.message}</span>
              </div>
            )}

            {upcomingRows.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center gap-3">
                <p className="font-display text-base font-bold text-zinc-900">
                  Belum ada jadwal main mendatang
                </p>
                <p className="text-sm text-zinc-500 max-w-md">
                  Temukan sesi sparring atau turnamen terbuka di Malang dan
                  amankan slot lapanganmu sekarang.
                </p>
                <Link
                  to="/player/events"
                  className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-brand text-white text-xs sm:text-sm font-semibold hover:bg-primary-green transition-colors"
                >
                  <span>Cari Event</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-zinc-200 border-t border-b border-zinc-200">
                {upcomingRows.map((reg) => {
                  const meta = getEventMeta(reg.event_id);
                  const payRow = myPaymentRows.find(
                    (p) => p.registration_id === reg.registration_id,
                  );
                  return (
                    <div
                      key={reg.registration_id}
                      className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <DateBlock date={meta.date} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs text-zinc-500">
                            {meta.event?.event_type === 'tournament'
                              ? 'Tournament'
                              : 'Sparring'}{' '}
                            • {meta.gorName}
                            {meta.timeRange ? ` • ${meta.timeRange} WIB` : ''}
                          </p>
                          <h3 className="font-display text-base font-bold text-zinc-900 truncate mt-0.5">
                            {meta.event?.title ?? 'Event'}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        {payRow && <StatusBadge status={payRow.payment_state} size="sm" />}
                        {payRow && payRow.remaining_due > 0 && (
                          <Link
                            to={`/player/checkout/${reg.registration_id}`}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-brand text-white text-xs font-semibold hover:bg-primary-green transition-colors"
                          >
                            <span>Bayar {formatRupiah(payRow.remaining_due)}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                        {(!payRow || payRow.total_verified <= 0) && (
                          <button
                            type="button"
                            disabled={cancellingRegId === reg.registration_id}
                            onClick={() =>
                              void handleCancelRegistration(
                                reg.registration_id,
                                meta.event?.title ?? 'Event',
                              )
                            }
                            className="px-3 py-2 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            {cancellingRegId === reg.registration_id
                              ? 'Membatalkan...'
                              : 'Batal'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB: HISTORY + BERI RATING PEMAIN */}
        {activeTab === 'history' && (
          <div className="flex flex-col gap-12">
            <section
              aria-labelledby="history-heading"
              className="flex flex-col gap-3"
            >
              <h2
                id="history-heading"
                className="font-display text-lg font-bold text-zinc-900"
              >
                Riwayat Kegiatan Selesai
              </h2>

              {historyRows.length === 0 ? (
                <p className="text-sm text-zinc-500 py-4 border-y border-zinc-200">
                  Belum ada riwayat kegiatan yang selesai.
                </p>
              ) : (
                <div className="divide-y divide-zinc-200 border-t border-b border-zinc-200">
                  {historyRows.map((reg) => {
                    const meta = getEventMeta(reg.event_id);
                    const payRow = myPaymentRows.find(
                      (p) => p.registration_id === reg.registration_id,
                    );
                    return (
                      <div
                        key={reg.registration_id}
                        className="py-4 flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <DateBlock date={meta.date} size="sm" />
                          <div className="min-w-0">
                            <h3 className="font-display text-base font-bold text-zinc-900 truncate">
                              {meta.event?.title ?? 'Event'}
                            </h3>
                            <p className="text-xs text-zinc-500 truncate">
                              {meta.gorName}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {payRow && (
                            <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                              {formatRupiah(payRow.amount_due)}
                            </span>
                          )}
                          <StatusBadge status="completed" size="sm" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Flat Editorial Beri Rating Pemain Section */}
            <section
              aria-labelledby="rate-heading"
              className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
            >
              {/* Left: Rating Form */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                <h2
                  id="rate-heading"
                  className="font-display text-lg font-bold text-zinc-900"
                >
                  Beri Rating Pemain
                </h2>

                {ratingFeedback && (
                  <div
                    role="status"
                    className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium ${
                      ratingFeedback.type === 'success'
                        ? 'bg-[#EEF6F1] text-[#006633]'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {ratingFeedback.type === 'success' ? (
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
                    <span>{ratingFeedback.message}</span>
                  </div>
                )}

                {unratedCandidates.length === 0 ? (
                  <div className="border-t border-zinc-200 pt-5 text-sm text-zinc-500">
                    {historyRows.length === 0
                      ? 'Rating terbuka otomatis setelah kegiatan selesai.'
                      : 'Semua rekan main pada kegiatan selesai sudah kamu beri rating.'}
                  </div>
                ) : (
                  <form
                    onSubmit={handleSubmitRating}
                    className="flex flex-col gap-5"
                  >
                    <div className="flex flex-wrap gap-2">
                      {unratedCandidates.map((cand) => {
                        const isSelected = cand.key === selectedTargetKey;
                        return (
                          <button
                            key={cand.key}
                            type="button"
                            onClick={() => {
                              setSelectedTargetKey(cand.key);
                              setRatingFeedback(null);
                            }}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer border ${
                              isSelected
                                ? 'bg-zinc-900 text-white border-zinc-900'
                                : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
                            }`}
                          >
                            {cand.targetUserName} • {cand.eventTitle}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="flex justify-between items-center">
                        <label
                          htmlFor="skill-score-range"
                          className="text-xs sm:text-sm font-medium text-zinc-800"
                        >
                          Skill (1–5)
                        </label>
                        <span className="text-sm font-semibold text-emerald-brand tabular-nums">
                          {skillScore} / 5
                        </span>
                      </div>
                      <input
                        id="skill-score-range"
                        type="range"
                        min={1}
                        max={5}
                        step={1}
                        value={skillScore}
                        onChange={(e) => setSkillScore(Number(e.target.value))}
                        className="w-full accent-emerald-brand cursor-pointer"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="flex justify-between items-center">
                        <label
                          htmlFor="sport-score-range"
                          className="text-xs sm:text-sm font-medium text-zinc-800"
                        >
                          Sportivitas (1–5)
                        </label>
                        <span className="text-sm font-semibold text-emerald-brand tabular-nums">
                          {sportsmanshipScore} / 5
                        </span>
                      </div>
                      <input
                        id="sport-score-range"
                        type="range"
                        min={1}
                        max={5}
                        step={1}
                        value={sportsmanshipScore}
                        onChange={(e) =>
                          setSportsmanshipScore(Number(e.target.value))
                        }
                        className="w-full accent-emerald-brand cursor-pointer"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="rating-notes"
                        className="text-xs sm:text-sm font-medium text-zinc-800"
                      >
                        Catatan (Opsional)
                      </label>
                      <input
                        id="rating-notes"
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Contoh: Permainan net rapi dan komunikatif."
                        className="w-full px-0 py-2 bg-transparent border-0 border-b border-zinc-300 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 placeholder:text-zinc-400"
                      />
                    </div>

                    <div>
                      <button
                        type="submit"
                        disabled={submittingRating}
                        className="w-full sm:w-auto inline-flex items-center justify-center min-h-[42px] px-5 py-2 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {submittingRating ? 'Mengirim...' : 'Kirim Rating'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Right: Clean Sudah Dinilai List */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <h3 className="font-display text-base font-bold text-zinc-900">
                  Sudah Dinilai
                </h3>

                {alreadyRatedCandidates.length === 0 ? (
                  <p className="text-sm text-zinc-500 border-t border-zinc-200 pt-4">
                    Belum ada pemain yang kamu beri rating.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-200 border-t border-b border-zinc-200">
                    {alreadyRatedCandidates.map((item) => (
                      <div
                        key={item.key}
                        className="py-3.5 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AvatarChip name={item.targetUserName} size="sm" />
                            <p className="text-sm font-semibold text-zinc-900 truncate">
                              {item.targetUserName}
                            </p>
                          </div>
                          {item.existingRating && (
                            <span className="text-xs font-medium text-emerald-brand tabular-nums shrink-0">
                              Skill {item.existingRating.skill_score} • Sport{' '}
                              {item.existingRating.sportsmanship_score}
                            </span>
                          )}
                        </div>
                        {item.existingRating?.notes && (
                          <p className="text-xs text-zinc-500 pl-10">
                            &ldquo;{item.existingRating.notes}&rdquo;
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </PlayerTopNavLayout>
  );
}
