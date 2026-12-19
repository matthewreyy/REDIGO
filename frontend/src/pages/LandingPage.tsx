import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AvatarChip } from '../components/AvatarChip';
import { BrandLogo } from '../components/BrandLogo';
import { DateBlock } from '../components/DateBlock';
import { StatusBadge } from '../components/StatusBadge';
import { useRedigo } from '../context/RedigoContext';
import { formatDateWithDayId, formatRupiah } from '../utils/format';

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    title: 'Pilih Jadwal',
    description:
      'Cari sesi sparring sesuai level permainan atau daftar turnamen terbuka di Malang.',
  },
  {
    number: '02',
    title: 'Patungan Transparan',
    description:
      'Biaya lapangan, kok, dan kebutuhan sesi terbagi otomatis secara adil sesuai kuota peserta.',
  },
  {
    number: '03',
    title: 'Main & Rating',
    description:
      'Setelah sesi selesai, beri rating skill dan sportivitas untuk menjaga kualitas matchmaking.',
  },
];

export function LandingPage() {
  const {
    gors,
    courts,
    communityStats,
    tournamentDetails,
    getEventListing,
    getEventQuota,
    getPlayerRatingSummary,
    loading,
    errors,
  } = useRedigo();
  const publicError =
    errors.events ?? errors.gors ?? errors.courts ?? errors.rankings;

  const openEvents = getEventListing();
  const quotas = getEventQuota();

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

  const latestSparrings = useMemo(
    () => openEvents.filter((ev) => ev.event_type === 'sparring').slice(0, 3),
    [openEvents],
  );

  const topPlayers = useMemo(
    () =>
      [...getPlayerRatingSummary()]
        .sort(
          (a, b) =>
            b.avg_skill - a.avg_skill ||
            b.avg_sportsmanship - a.avg_sportsmanship,
        )
        .slice(0, 3),
    [getPlayerRatingSummary],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F6] text-zinc-900">
      {/* Minimal Public Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-200/80">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-10 lg:px-14 2xl:px-16 h-16 xl:h-20 flex items-center justify-between gap-4">
          <div className="hidden sm:inline-flex">
            <BrandLogo variant="full" size="md" to="/" />
          </div>
          <div className="sm:hidden inline-flex">
            <BrandLogo variant="mark" size="sm" to="/" />
          </div>

          <nav
            aria-label="Navigasi publik"
            className="hidden md:flex items-center gap-8 xl:gap-10 text-sm xl:text-base font-semibold text-zinc-600"
          >
            <a href="#event" className="hover:text-zinc-900 transition-colors">
              Event
            </a>
            <a
              href="#cara-kerja"
              className="hover:text-zinc-900 transition-colors"
            >
              Cara Kerja
            </a>
            <a
              href="#ranking"
              className="hover:text-zinc-900 transition-colors"
            >
              Ranking
            </a>
          </nav>

          <div className="flex items-center gap-2.5 xl:gap-3 shrink-0">
            <Link
              to="/login"
              className="px-4 xl:px-5 py-2 xl:py-2.5 rounded-lg border border-zinc-200 bg-white text-xs sm:text-sm xl:text-base font-semibold text-zinc-700 hover:border-zinc-400 hover:text-zinc-900 transition-colors"
            >
              Masuk
            </Link>
            <Link
              to="/register"
              className="px-4 xl:px-5 py-2 xl:py-2.5 rounded-lg bg-emerald-brand text-white text-xs sm:text-sm xl:text-base font-semibold hover:bg-primary-green transition-colors"
            >
              Mulai
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        {/* ~3/4-Viewport Hero Section with Centered Copy & Clear GOR Photo Backdrop */}
        <section className="relative w-full min-h-[70svh] max-h-[720px] overflow-hidden flex flex-col items-center justify-start">
          {/* Background Photo */}
          <img
            src="/images/hero-gor.jpeg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-65 select-none"
          />
          {/* Light Gradient Overlay fading smoothly into #F6F8F6 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F6F8F6]/50 via-[#F6F8F6]/35 to-[#F6F8F6]"
          />
          {/* Soft Radial Light Readability Wash behind centered copy */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(246,248,246,0.78)_0%,rgba(246,248,246,0.38)_55%,transparent_100%)]"
          />

          <div className="relative z-10 w-full max-w-[1440px] mx-auto px-6 md:px-10 lg:px-14 2xl:px-16 pt-16 sm:pt-22 lg:pt-24 pb-16 sm:pb-20 flex flex-col items-center text-center gap-10 sm:gap-12 xl:gap-14">
            <div className="max-w-4xl xl:max-w-5xl mx-auto flex flex-col items-center gap-5">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] xl:text-[4rem] 2xl:text-[4.5rem] font-bold text-[#111827] tracking-tight leading-[1.08]">
                Cari lawan sparring dan turnamen bulu tangkis di Malang.
              </h1>
              <p className="text-base sm:text-lg xl:text-xl text-zinc-700 max-w-2xl xl:max-w-3xl mx-auto leading-relaxed">
                Jadwal lapangan anti-bentrok, pembagian patungan biaya yang
                transparan per peserta, dan peringkat komunitas berbasis rating
                nyata.
              </p>
            </div>

            {/* 3 Dynamic Highlight Metrics (Centered, Borderless with Thin Vertical Dividers) */}
            <div className="w-full max-w-3xl xl:max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-300/70 border-t border-zinc-300/70 pt-7 xl:pt-8 gap-5 sm:gap-0">
              <div className="sm:px-6 text-center">
                <span className="text-xs xl:text-sm font-medium text-zinc-600 block">
                  Event Aktif
                </span>
                <p className="font-display text-2xl sm:text-3xl xl:text-4xl font-bold text-emerald-brand tabular-nums mt-1">
                  {openEvents.length}
                </p>
              </div>
              <div className="pt-4 sm:pt-0 sm:px-6 text-center">
                <span className="text-xs xl:text-sm font-medium text-zinc-600 block">
                  GOR &amp; Lapangan Terhubung
                </span>
                <p className="font-display text-2xl sm:text-3xl xl:text-4xl font-bold text-[#111827] tabular-nums mt-1">
                  {gors.length}{' '}
                  <span className="text-sm xl:text-base font-normal text-zinc-600">
                    GOR ({courts.length} lapangan)
                  </span>
                </p>
              </div>
              <div className="pt-4 sm:pt-0 sm:px-6 text-center">
                <span className="text-xs xl:text-sm font-medium text-zinc-600 block">
                  Anggota Komunitas
                </span>
                <p className="font-display text-2xl sm:text-3xl xl:text-4xl font-bold text-[#111827] tabular-nums mt-1">
                  {communityStats ? communityStats.total_users : '-'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Preview Featured Tournament & Sparring Terbaru */}
        <section
          id="event"
          className="w-full max-w-[1440px] mx-auto px-6 md:px-10 lg:px-14 2xl:px-16 py-12 lg:py-16 flex flex-col gap-12 scroll-mt-20"
        >
          {publicError && (
            <div
              role="alert"
              className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
            >
              {publicError}
            </div>
          )}
          {loading && openEvents.length === 0 && (
            <p className="text-sm text-zinc-500 py-4">
              Memuat daftar kegiatan dari server...
            </p>
          )}
          {/* Featured Tournament */}
          {featuredEvent && (
            <div className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-xl lg:text-2xl font-bold text-zinc-900">
                  Turnamen Terbuka
                </h2>
                <Link
                  to="/login"
                  className="text-xs sm:text-sm font-semibold text-emerald-brand hover:underline"
                >
                  Masuk untuk mendaftar
                </Link>
              </div>

              <article className="rounded-xl bg-[#EEF4F0] border border-[#C7DBCF] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="flex flex-col gap-4 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-600">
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

                  <div>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">
                      {featuredEvent.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-zinc-600">
                      {featuredEvent.gor_name}, {featuredEvent.city} •{' '}
                      {formatDateWithDayId(featuredEvent.event_date)} •{' '}
                      {featuredEvent.start_time}–{featuredEvent.end_time} WIB
                    </p>
                    {featuredTournament && (
                      <p className="mt-1 text-sm text-zinc-700 font-medium tabular-nums">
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

                <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-4 lg:gap-5 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#C7DBCF]/80 shrink-0">
                  <div className="flex items-center gap-4 lg:flex-col lg:items-end lg:gap-2">
                    <DateBlock date={featuredEvent.event_date} />
                    <div className="lg:text-right">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 block">
                        {featuredEvent.event_type === 'tournament'
                          ? 'Biaya Pendaftaran'
                          : 'Patungan per Pemain'}
                      </span>
                      <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tabular-nums">
                        {formatRupiah(featuredEvent.fee_per_player)}
                      </p>
                    </div>
                  </div>

                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green transition-colors whitespace-nowrap"
                  >
                    <span>Daftar &amp; Bayar</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            </div>
          )}

          {/* 3 Sparring Terbaru */}
          <div className="flex flex-col gap-5">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-xl lg:text-2xl font-bold text-zinc-900">
                Sparring Terbaru
              </h2>
              <Link
                to="/login"
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-emerald-brand hover:underline"
              >
                <span>Masuk untuk lihat semua</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {latestSparrings.map((ev) => {
                const quota = quotas.find((q) => q.event_id === ev.event_id);
                const filled = quota?.total_registered ?? 0;
                const maxP = quota?.max_participants ?? 1;
                const fillPct = Math.min(100, Math.round((filled / maxP) * 100));

                return (
                  <article
                    key={ev.event_id}
                    className="border-t border-zinc-200/80 pt-5 flex flex-col justify-between gap-5"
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
                        <div className="h-1 w-full rounded-full bg-zinc-200/70 overflow-hidden">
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
                        to="/login"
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
          </div>
        </section>

        {/* Cara Kerja (3 Steps in 1 Row, No Heavy Boxes) */}
        <section
          id="cara-kerja"
          className="w-full bg-white border-y border-zinc-200/80 py-12 lg:py-16 scroll-mt-20"
        >
          <div className="w-full max-w-[1440px] mx-auto px-6 md:px-10 lg:px-14 2xl:px-16 flex flex-col gap-8">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl lg:text-3xl font-bold text-zinc-900 tracking-tight">
                Cara Kerja REDIGO
              </h2>
              <p className="text-sm sm:text-base text-zinc-500 mt-1">
                Tiga langkah sederhana dari cari jadwal hingga main di lapangan.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <div
                  key={step.number}
                  className="border-t border-zinc-200/80 pt-5 flex flex-col gap-2"
                >
                  <span className="font-display text-sm font-bold text-emerald-brand tabular-nums">
                    {step.number}
                  </span>
                  <h3 className="font-display text-lg font-bold text-zinc-900">
                    {step.title}
                  </h3>
                  <p className="text-sm text-zinc-500 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Preview Community Ranking */}
        {topPlayers.length > 0 && (
          <section
            id="ranking"
            className="w-full max-w-[1440px] mx-auto px-6 md:px-10 lg:px-14 2xl:px-16 py-12 lg:py-16 flex flex-col gap-6 scroll-mt-20"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="font-display text-xl lg:text-2xl font-bold text-zinc-900">
                  Peringkat Komunitas Malang
                </h2>
                <p className="text-sm text-zinc-500 mt-1">
                  Diperbarui otomatis dari rating skill dan sportivitas setelah
                  sparring.
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-emerald-brand hover:underline"
              >
                <span>Masuk untuk lihat peringkat lengkap</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80">
              {topPlayers.map((player, idx) => (
                <div
                  key={player.user_id}
                  className="py-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="text-sm font-bold text-zinc-400 tabular-nums w-5">
                      #{idx + 1}
                    </span>
                    <AvatarChip name={player.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900 truncate">
                        {player.name}
                      </p>
                      <p className="text-xs text-zinc-500 tabular-nums">
                        Skill {player.avg_skill.toFixed(2)} • Sportivitas{' '}
                        {player.avg_sportsmanship.toFixed(2)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={player.suggested_level} size="sm" />
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Thin Minimal Footer */}
      <footer className="w-full bg-white border-t border-zinc-200/80 py-7">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-10 lg:px-14 2xl:px-16 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandLogo variant="full" size="sm" to="/" />
            <span className="hidden sm:inline text-xs text-zinc-500">
              Malang Badminton Network
            </span>
          </div>
          <Link
            to="/login"
            className="text-xs font-semibold text-emerald-brand hover:underline"
          >
            Masuk ke Akun →
          </Link>
        </div>
      </footer>
    </div>
  );
}
