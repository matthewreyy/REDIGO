import { useMemo, useState } from 'react';
import { ArrowRight, Search, Trophy, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DateBlock } from '../components/DateBlock';
import { useRedigo } from '../context/RedigoContext';
import { PlayerTopNavLayout } from '../layouts/PlayerTopNavLayout';
import type { EventType, SkillLevel } from '../types/redigo';
import { formatRupiah } from '../utils/format';

type TypeFilter = 'all' | EventType;
type LevelFilter = 'all' | SkillLevel;

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'sparring', label: 'Sparring' },
  { value: 'tournament', label: 'Tournament' },
];

const LEVEL_OPTIONS: { value: LevelFilter; label: string }[] = [
  { value: 'all', label: 'Semua Level' },
  { value: 'Beginner', label: 'Beginner' },
  { value: 'Intermediate', label: 'Intermediate' },
  { value: 'Advanced', label: 'Advanced' },
  { value: 'All Level', label: 'All Level' },
];

export function FindEventsPage() {
  const {
    getEventListing,
    getEventQuota,
    sparringDetails,
    tournamentDetails,
    loading,
    errors,
  } = useRedigo();
  const eventsError = errors.events;
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');

  const allOpenEvents = getEventListing();
  const quotas = getEventQuota();

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allOpenEvents.filter((ev) => {
      if (typeFilter !== 'all' && ev.event_type !== typeFilter) return false;
      if (levelFilter !== 'all' && ev.target_skill_level !== levelFilter) {
        return false;
      }
      if (q) {
        const haystack = `${ev.title} ${ev.gor_name} ${ev.city}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allOpenEvents, levelFilter, searchQuery, typeFilter]);

  const hasActiveFilter =
    searchQuery.trim() !== '' || typeFilter !== 'all' || levelFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setLevelFilter('all');
  };

  return (
    <PlayerTopNavLayout mobileTitle="Find Events">
      {/* Subtle Mint Header Wash */}
      <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
        <header className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-3xl lg:text-4xl font-bold text-zinc-900 tracking-tight">
              Find Events
            </h1>
            <p className="text-sm lg:text-base text-zinc-500 mt-1">
              Cari sparring dan turnamen di Malang.
            </p>
          </div>
          <span className="text-xs font-medium text-zinc-500 tabular-nums">
            {filteredEvents.length} kegiatan tersedia
          </span>
        </header>
      </div>

      <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col gap-8">
        {eventsError && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
          >
            {eventsError}
          </div>
        )}

        {/* Minimal Toolbar directly above hairline */}
        <div className="flex flex-col gap-4 border-b border-zinc-200 pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Simple Underline Search */}
            <div className="relative w-full md:max-w-sm">
              <Search
                className="h-4 w-4 text-zinc-400 absolute left-0 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul kegiatan atau nama GOR..."
                aria-label="Cari judul kegiatan atau nama GOR"
                className="w-full pl-6 pr-2 py-2 bg-transparent border-0 border-b border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 placeholder:text-zinc-400"
              />
            </div>

            {/* Clean Text Tabs for Event Type */}
            <div className="flex items-center gap-6">
              {TYPE_OPTIONS.map((opt) => {
                const isActive = typeFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTypeFilter(opt.value)}
                    className={`pb-1 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'border-emerald-brand text-emerald-brand'
                        : 'border-transparent text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quiet Text Filter for Target Level */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <span className="text-zinc-400 font-medium">Level:</span>
            {LEVEL_OPTIONS.map((opt) => {
              const isActive = levelFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setLevelFilter(opt.value)}
                  className={`transition-colors cursor-pointer ${
                    isActive
                      ? 'text-zinc-900 font-semibold underline underline-offset-4 decoration-emerald-brand'
                      : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-900 font-medium cursor-pointer ml-auto"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* 3-Column Flat Minimal Grid */}
        {loading && allOpenEvents.length === 0 ? (
          <div className="py-12 text-center text-sm text-zinc-500">
            Memuat daftar kegiatan dari server...
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center gap-3">
            <p className="font-display text-base font-bold text-zinc-900">
              Tidak ada kegiatan yang cocok
            </p>
            <p className="text-sm text-zinc-500 max-w-md">
              Coba ubah kata kunci pencarian, jenis kegiatan, atau pilihan level
              untuk melihat jadwal lain.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-1 px-4 py-2 rounded-lg bg-emerald-brand text-white text-xs font-semibold hover:bg-primary-green transition-colors cursor-pointer"
              >
                Tampilkan Semua
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEvents.map((ev) => {
              const isTournament = ev.event_type === 'tournament';
              const tournament = isTournament
                ? tournamentDetails.find((td) => td.event_id === ev.event_id)
                : undefined;
              const sparring = !isTournament
                ? sparringDetails.find((sd) => sd.event_id === ev.event_id)
                : undefined;
              const quota = quotas.find((q) => q.event_id === ev.event_id);
              const filled = quota?.total_registered ?? 0;
              const maxP = quota?.max_participants ?? 1;
              const fillPct = Math.min(100, Math.round((filled / maxP) * 100));

              const metaParts = [
                isTournament ? 'Tournament' : 'Sparring',
                ev.target_skill_level ?? tournament?.category ?? null,
                sparring ? `${sparring.rally_point_system} pt` : null,
              ].filter(Boolean);

              return (
                <article
                  key={ev.event_id}
                  className={`rounded-xl p-5 flex flex-col justify-between gap-5 border transition-colors ${
                    isTournament
                      ? 'bg-[#F3F7F4] border-[#BFD3C6] hover:border-[#9EBBA9]'
                      : 'bg-white border-zinc-200/90 hover:border-zinc-300'
                  }`}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {isTournament ? (
                          <div className="flex flex-wrap items-center gap-2 mb-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-brand text-white text-[11px] font-semibold">
                              Tournament
                            </span>
                            {tournament?.category && (
                              <span className="text-xs font-medium text-zinc-600 truncate">
                                {tournament.category}
                              </span>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs font-medium text-zinc-500 truncate">
                            {metaParts.join(' • ')}
                          </p>
                        )}
                        <h2 className="font-display text-lg font-bold text-zinc-900 mt-1 leading-snug">
                          {ev.title}
                        </h2>
                      </div>
                      <DateBlock date={ev.event_date} size="sm" />
                    </div>

                    <div className="text-xs text-zinc-500 flex flex-col gap-1.5">
                      <span>
                        {ev.gor_name}, {ev.city} • {ev.start_time}–{ev.end_time}{' '}
                        WIB
                      </span>
                      {isTournament && tournament?.prize_pool && (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 tabular-nums">
                          <Trophy
                            className="h-3.5 w-3.5 text-emerald-brand shrink-0"
                            aria-hidden="true"
                          />
                          Prize Pool {formatRupiah(tournament.prize_pool)}
                        </span>
                      )}
                      {!isTournament && sparring && (
                        <span>{sparring.match_format}</span>
                      )}
                    </div>

                    {/* Monochrome / Emerald Thin Quota Bar */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
                        <span>
                          {filled} / {maxP} peserta
                        </span>
                        <span
                          className={
                            ev.remaining_quota <= 2
                              ? 'text-rose-700 font-medium'
                              : 'text-zinc-600'
                          }
                        >
                          Sisa {ev.remaining_quota} slot
                        </span>
                      </div>
                      <div
                        className={`h-1 w-full rounded-full overflow-hidden ${
                          isTournament ? 'bg-white/90' : 'bg-zinc-100'
                        }`}
                      >
                        <div
                          className={`h-full ${
                            isTournament ? 'bg-zinc-900' : 'bg-emerald-brand'
                          }`}
                          style={{ width: `${Math.max(8, fillPct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div
                    className={`pt-4 border-t flex items-center justify-between gap-3 ${
                      isTournament ? 'border-[#BFD3C6]/70' : 'border-zinc-100'
                    }`}
                  >
                    <div>
                      <span className="text-[11px] text-zinc-500 block">
                        {isTournament ? 'Biaya Pendaftaran' : 'Patungan'}
                      </span>
                      <span className="font-display text-lg font-bold text-zinc-900 tabular-nums">
                        {formatRupiah(ev.fee_per_player)}
                      </span>
                    </div>

                    <Link
                      to={`/player/checkout/event/${ev.event_id}`}
                      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        isTournament
                          ? 'bg-zinc-900 text-white hover:bg-zinc-800'
                          : 'border border-emerald-brand/40 text-emerald-brand hover:bg-emerald-brand hover:text-white'
                      }`}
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
      </div>
    </PlayerTopNavLayout>
  );
}
