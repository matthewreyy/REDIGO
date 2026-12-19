import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DateBlock } from '../components/DateBlock';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import { PlayerTopNavLayout } from '../layouts/PlayerTopNavLayout';
import { formatDateWithDayId, formatRupiah } from '../utils/format';

export function PlayerHomePage() {
  const { session } = useAuth();
  const {
    events,
    gors,
    courtSchedules,
    registrations,
    tournamentDetails,
    getEventListing,
    getEventQuota,
    getPaymentStatus,
    getPlayerRatingSummary,
    loading,
    errors,
  } = useRedigo();
  const pageError = errors.events ?? errors.registrations ?? errors.rankings;

  const currentUserId = session?.user_id ?? 0;
  const firstName = session?.name.trim().split(/\s+/)[0] || 'Pemain';

  const openEvents = getEventListing();
  const quotas = getEventQuota();

  const myRating = useMemo(
    () => getPlayerRatingSummary().find((r) => r.user_id === currentUserId),
    [currentUserId, getPlayerRatingSummary],
  );

  const myPayments = useMemo(
    () => getPaymentStatus().filter((p) => p.player_id === currentUserId),
    [currentUserId, getPaymentStatus],
  );

  const totalUnpaid = myPayments.reduce((sum, p) => sum + p.remaining_due, 0);
  const unpaidCount = myPayments.filter((p) => p.remaining_due > 0).length;
  const pendingTotal = myPayments.reduce((sum, p) => sum + p.pending_amount, 0);
  const totalBilled = myPayments.reduce((sum, p) => sum + p.amount_due, 0);
  const totalVerified = myPayments.reduce((sum, p) => sum + p.total_verified, 0);
  const paidPct =
    totalBilled > 0
      ? Math.min(100, Math.round((totalVerified / totalBilled) * 100))
      : 100;

  const featuredEvent = useMemo(() => {
    const openTournament = openEvents.find((e) => e.event_type === 'tournament');
    return openTournament ?? openEvents[0] ?? null;
  }, [openEvents]);

  const featuredTournament = featuredEvent
    ? tournamentDetails.find((td) => td.event_id === featuredEvent.event_id)
    : undefined;
  const featuredQuota = featuredEvent
    ? quotas.find((q) => q.event_id === featuredEvent.event_id)
    : undefined;

  const nearestUpcoming = useMemo(() => {
    const activeRegs = registrations.filter(
      (r) =>
        r.player_id === currentUserId && r.registration_status !== 'cancelled',
    );
    const candidates = activeRegs
      .map((reg) => {
        const ev = events.find((e) => e.event_id === reg.event_id);
        if (!ev || (ev.status !== 'open' && ev.status !== 'full')) return null;
        const gor = gors.find((g) => g.gor_id === ev.gor_id);
        const slots = courtSchedules
          .filter((cs) => cs.event_id === ev.event_id)
          .sort(
            (a, b) =>
              a.date.localeCompare(b.date) ||
              a.start_time.localeCompare(b.start_time),
          );
        const payRow = myPayments.find(
          (p) => p.registration_id === reg.registration_id,
        );
        return {
          reg,
          event: ev,
          gorName: gor ? `${gor.gor_name}, ${gor.city}` : 'GOR Platinum, Malang',
          date: slots[0]?.date ?? ev.created_at,
          timeRange:
            slots.length > 0
              ? `${slots[0].start_time}–${slots[slots.length - 1].end_time}`
              : '',
          payRow,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.date.localeCompare(b.date));

    return candidates[0] ?? null;
  }, [courtSchedules, currentUserId, events, gors, myPayments, registrations]);

  const latestSparrings = useMemo(() => {
    return openEvents
      .filter((ev) => ev.event_type === 'sparring')
      .slice(0, 3);
  }, [openEvents]);

  return (
    <PlayerTopNavLayout mobileTitle="Home">
      {/* ~3/4-Viewport Personal Welcome Hero (Consistent with Landing Page) */}
      <section className="relative w-full min-h-[72svh] max-h-[720px] overflow-hidden flex flex-col items-center justify-start pt-20 sm:pt-28 lg:pt-32 pb-20">
        {/* GOR Photo Backdrop */}
        <img
          src="/images/hero-gor.jpeg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-60 select-none"
        />
        {/* Light Gradient Overlay fading seamlessly into #F6F8F6 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F6F8F6]/50 via-[#F6F8F6]/35 to-[#F6F8F6]"
        />
        {/* Soft Radial Readability Wash behind centered copy */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(246,248,246,0.78)_0%,rgba(246,248,246,0.38)_55%,transparent_100%)]"
        />

        <header className="relative z-10 w-full max-w-[1440px] mx-auto px-6 md:px-10 lg:px-14 2xl:px-16 flex flex-col items-center text-center">
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] xl:text-[4rem] 2xl:text-[4.5rem] font-bold tracking-tight text-[#111827] leading-[1.08]">
            Halo, {firstName}.
          </h1>
          <p className="max-w-2xl xl:max-w-3xl text-base sm:text-lg xl:text-xl text-zinc-700 mt-4 leading-relaxed">
            Siap main minggu ini? Pantau jadwal sparring, turnamen terbuka, dan
            status pembayaranmu di Malang.
          </p>

          {/* 3 Centered Personal Metrics */}
          <div className="w-full max-w-3xl xl:max-w-4xl mx-auto mt-10 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-300/60 border-t border-zinc-300/60 pt-7 xl:pt-8 gap-5 sm:gap-0">
            <div className="sm:px-6 text-center">
              <span className="text-xs xl:text-sm font-medium text-zinc-600 block">
                Level Kamu
              </span>
              <p className="font-display text-2xl sm:text-3xl xl:text-4xl font-bold text-[#111827] mt-1">
                {myRating ? myRating.suggested_level : 'Pemain Baru'}
              </p>
              <span className="text-xs text-zinc-600 tabular-nums mt-0.5 block">
                {myRating
                  ? `Rating ${myRating.avg_skill.toFixed(2)}`
                  : 'Belum ada rating'}
              </span>
            </div>

            <Link
              to="/player/activities"
              className="pt-4 sm:pt-0 sm:px-6 text-center group"
            >
              <span className="text-xs xl:text-sm font-medium text-zinc-600 block">
                Tagihan Belum Lunas
              </span>
              <p
                className={`font-display text-2xl sm:text-3xl xl:text-4xl font-bold tabular-nums mt-1 group-hover:underline ${
                  unpaidCount > 0 ? 'text-rose-700' : 'text-emerald-brand'
                }`}
              >
                {unpaidCount > 0 ? unpaidCount : 'Lunas'}
              </p>
              <span className="text-xs text-zinc-600 tabular-nums mt-0.5 block">
                {unpaidCount > 0
                  ? formatRupiah(totalUnpaid)
                  : 'Semua pembayaran selesai'}
              </span>
            </Link>

            <Link
              to="/player/events"
              className="pt-4 sm:pt-0 sm:px-6 text-center group"
            >
              <span className="text-xs xl:text-sm font-medium text-zinc-600 block">
                Event Terbuka
              </span>
              <p className="font-display text-2xl sm:text-3xl xl:text-4xl font-bold text-emerald-brand tabular-nums mt-1 group-hover:underline">
                {openEvents.length}
              </p>
              <span className="text-xs text-zinc-600 mt-0.5 block">
                siap diikuti
              </span>
            </Link>
          </div>
        </header>
      </section>

      <div className="w-full max-w-[1440px] mx-auto px-6 md:px-10 lg:px-14 2xl:px-16 py-8 lg:py-12 flex flex-col gap-12">
        {pageError && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
          >
            {pageError}
          </div>
        )}
        {loading && openEvents.length === 0 && (
          <p className="text-sm text-zinc-500">
            Memuat jadwal kegiatan dari server...
          </p>
        )}
        {/* Asymmetric 2-Column Editorial Overview */}
        <section
          aria-label="Ringkasan utama"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch"
        >
          {/* Left (7 cols): Soft Muted Sage Featured Tournament */}
          {featuredEvent ? (
            <article className="lg:col-span-7 rounded-xl bg-[#EEF4F0] border border-[#C7DBCF] text-zinc-900 p-7 sm:p-8 flex flex-col justify-between gap-7">
              <div className="flex flex-col gap-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-600">
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-brand text-white text-[11px] font-semibold">
                      Featured{' '}
                      {featuredEvent.event_type === 'tournament'
                        ? 'Tournament'
                        : 'Sparring'}
                    </span>
                    <span className="text-zinc-400">•</span>
                    <span className="tabular-nums text-zinc-700 font-medium">
                      Sisa {featuredEvent.remaining_quota} slot
                    </span>
                  </div>
                  <DateBlock date={featuredEvent.event_date} />
                </div>

                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
                    {featuredEvent.title}
                  </h2>
                  <p className="mt-2 text-sm text-zinc-600">
                    {featuredEvent.gor_name}, {featuredEvent.city} •{' '}
                    {featuredEvent.start_time}–{featuredEvent.end_time} WIB
                  </p>
                  {featuredTournament && (
                    <p className="mt-1 text-sm text-zinc-600 tabular-nums">
                      {featuredTournament.category}
                      {featuredTournament.prize_pool
                        ? ` • Prize Pool ${formatRupiah(featuredTournament.prize_pool)}`
                        : ''}
                    </p>
                  )}
                </div>

                {featuredQuota && (
                  <div className="flex flex-col gap-1.5 max-w-sm">
                    <div className="flex justify-between text-xs text-zinc-600 tabular-nums">
                      <span>Kuota terisi</span>
                      <span>
                        {featuredQuota.total_registered} /{' '}
                        {featuredQuota.max_participants} peserta
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/80 overflow-hidden">
                      <div
                        className="h-full bg-emerald-brand"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (featuredQuota.total_registered /
                                featuredQuota.max_participants) *
                                100,
                            ),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-6 border-t border-[#C7DBCF]/80 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 block">
                    {featuredEvent.event_type === 'tournament'
                      ? 'Biaya Pendaftaran'
                      : 'Patungan per Pemain'}
                  </span>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tabular-nums mt-0.5">
                    {formatRupiah(featuredEvent.fee_per_player)}
                  </p>
                </div>

                <Link
                  to={`/player/checkout/event/${featuredEvent.event_id}`}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-emerald-brand text-white font-semibold text-sm hover:bg-primary-green transition-colors whitespace-nowrap"
                >
                  <span>Daftar &amp; Bayar</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ) : (
            <div className="lg:col-span-7 border-t border-zinc-200/80 pt-6 text-sm text-zinc-500">
              Belum ada kegiatan terbuka saat ini.
            </div>
          )}

          {/* Right (5 cols): Flat Hairline-Separated Status Blocks (Zero Shadows) */}
          <div className="lg:col-span-5 flex flex-col justify-between divide-y divide-zinc-200 border-y border-zinc-200">
            {/* Block 1: Status Patungan Kamu */}
            <div className="py-6 flex flex-col gap-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Status Patungan Kamu
                </span>
                <Link
                  to="/player/activities"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-brand hover:underline"
                >
                  <span>My Activities</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div>
                <p
                  className={`font-display text-3xl font-bold tabular-nums ${
                    totalUnpaid > 0 ? 'text-rose-700' : 'text-emerald-brand'
                  }`}
                >
                  {totalUnpaid > 0 ? formatRupiah(totalUnpaid) : 'Semua Lunas'}
                </p>
                <p className="text-xs text-zinc-500 mt-1 tabular-nums">
                  {unpaidCount > 0
                    ? `${unpaidCount} tagihan belum lunas`
                    : `${myPayments.length} tagihan terverifikasi`}
                  {pendingTotal > 0
                    ? ` • Pending ${formatRupiah(pendingTotal)}`
                    : ''}
                </p>
              </div>

              <div className="h-1 w-full rounded-full bg-zinc-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-brand"
                  style={{ width: `${paidPct}%` }}
                />
              </div>
            </div>

            {/* Block 2: Jadwal Terdekat Kamu */}
            <div className="py-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Jadwal Terdekat Kamu
                </span>
                {nearestUpcoming?.payRow && (
                  <StatusBadge
                    status={nearestUpcoming.payRow.payment_state}
                    size="sm"
                  />
                )}
              </div>

              {nearestUpcoming ? (
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-zinc-900 truncate">
                      {nearestUpcoming.event.title}
                    </h3>
                    <p className="text-xs text-zinc-500 mt-1">
                      {formatDateWithDayId(nearestUpcoming.date)} •{' '}
                      {nearestUpcoming.timeRange}
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {nearestUpcoming.gorName}
                    </p>
                  </div>

                  {nearestUpcoming.payRow &&
                    nearestUpcoming.payRow.remaining_due > 0 && (
                      <Link
                        to={`/player/checkout/${nearestUpcoming.reg.registration_id}`}
                        className="shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-brand text-white text-xs font-semibold hover:bg-primary-green transition-colors"
                      >
                        <span>Bayar</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-zinc-500">
                    Belum ada jadwal mendatang.
                  </p>
                  <Link
                    to="/player/events"
                    className="text-xs font-semibold text-emerald-brand hover:underline shrink-0"
                  >
                    Cari event
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Bottom Section: Sparring Terbaru (3-Column Flat Grid with Top Hairlines) */}
        <section
          aria-labelledby="latest-sparring-heading"
          className="flex flex-col gap-5"
        >
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="latest-sparring-heading"
              className="font-display text-xl font-bold text-zinc-900"
            >
              Sparring Terbaru
            </h2>
            <Link
              to="/player/events"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-emerald-brand hover:underline"
            >
              <span>Lihat semua event</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {latestSparrings.length === 0 ? (
            <p className="border-t border-zinc-200 pt-6 text-sm text-zinc-500">
              Belum ada sesi sparring terbuka saat ini.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {latestSparrings.map((ev) => {
                const quota = quotas.find((q) => q.event_id === ev.event_id);
                const filled = quota?.total_registered ?? 0;
                const maxP = quota?.max_participants ?? 1;
                const fillPct = Math.min(100, Math.round((filled / maxP) * 100));

                return (
                  <article
                    key={ev.event_id}
                    className="border-t border-zinc-200 pt-5 flex flex-col justify-between gap-5"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                        <span>
                          Sparring
                          {ev.target_skill_level
                            ? ` • ${ev.target_skill_level}`
                            : ''}
                        </span>
                        <span className="tabular-nums font-medium text-zinc-700">
                          {formatDateWithDayId(ev.event_date)}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display text-base font-bold text-zinc-900">
                          {ev.title}
                        </h3>
                        <p className="text-xs text-zinc-500 mt-1">
                          {ev.gor_name} • {ev.start_time}–{ev.end_time} WIB
                        </p>
                      </div>

                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between text-[11px] text-zinc-500 tabular-nums">
                          <span>
                            {filled}/{maxP} terisi
                          </span>
                          <span>Sisa {ev.remaining_quota} slot</span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-zinc-100 overflow-hidden">
                          <div
                            className="h-full bg-emerald-brand"
                            style={{ width: `${Math.max(8, fillPct)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="font-display text-base font-bold text-zinc-900 tabular-nums">
                        {formatRupiah(ev.fee_per_player)}
                        <span className="text-xs font-normal text-zinc-500">
                          {' '}
                          /org
                        </span>
                      </span>
                      <Link
                        to={`/player/checkout/event/${ev.event_id}`}
                        className="text-xs font-semibold text-emerald-brand hover:underline inline-flex items-center gap-1"
                      >
                        <span>Daftar</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </PlayerTopNavLayout>
  );
}
