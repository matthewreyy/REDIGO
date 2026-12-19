import { useMemo } from 'react';
import { AvatarChip } from '../components/AvatarChip';
import { StatusBadge } from '../components/StatusBadge';
import { useRedigo } from '../context/RedigoContext';
import { PlayerTopNavLayout } from '../layouts/PlayerTopNavLayout';

function ScoreMeter({ value }: { value: number }) {
  const pct = Math.min(100, Math.max(0, Math.round((value / 5) * 100)));
  return (
    <div className="h-1 w-16 sm:w-20 rounded-full bg-zinc-100 overflow-hidden shrink-0">
      <div
        className="h-full bg-emerald-brand"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function PlayerRankingsPage() {
  const { getPlayerRatingSummary, loading, errors } = useRedigo();
  const rankingsError = errors.rankings;

  const rankings = useMemo(() => {
    return [...getPlayerRatingSummary()].sort(
      (a, b) =>
        b.avg_skill - a.avg_skill ||
        b.avg_sportsmanship - a.avg_sportsmanship ||
        b.total_ratings - a.total_ratings,
    );
  }, [getPlayerRatingSummary]);

  const first = rankings[0] ?? null;
  const second = rankings[1] ?? null;
  const third = rankings[2] ?? null;

  return (
    <PlayerTopNavLayout mobileTitle="Player Rankings">
      {/* Subtle Mint Header Wash */}
      <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
        <header className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 lg:py-9 flex flex-col gap-1.5">
          <h1 className="font-display text-3xl lg:text-4xl font-bold text-zinc-900 tracking-tight">
            Player Rankings
          </h1>
          <p className="text-sm lg:text-base text-zinc-500 max-w-2xl">
            Peringkat komunitas berdasarkan rata-rata skill dan sportivitas
            pemain.
          </p>
        </header>
      </div>

      <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 flex flex-col gap-12">
        {rankingsError && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium"
          >
            {rankingsError}
          </div>
        )}

        {loading && rankings.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Memuat peringkat pemain dari server...
          </p>
        ) : rankings.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Belum ada data rating pemain yang tercatat.
          </p>
        ) : (
          <>
            {/* Top 3 Podium: Matte Charcoal #1 in Center, Quiet Top-Ruled #2 & #3 */}
            <section
              aria-label="Top 3 Pemain"
              className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-end"
            >
              {/* #2 Rank (Left) */}
              {second && (
                <article className="order-2 md:order-1 border-t-2 border-zinc-900 pt-5 flex flex-col gap-5">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-900 tabular-nums">
                      #2
                    </span>
                    <span>{second.suggested_level}</span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <AvatarChip name={second.name} size="md" />
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-bold text-zinc-900 truncate">
                        {second.name}
                      </h2>
                      <p className="text-xs text-zinc-500 tabular-nums">
                        {second.total_ratings} rating
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-zinc-200 grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[11px] text-zinc-500 block">
                        Avg Skill
                      </span>
                      <p className="font-display text-2xl font-bold text-emerald-brand tabular-nums mt-0.5">
                        {second.avg_skill.toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-zinc-500 block">
                        Sportivitas
                      </span>
                      <p className="font-display text-2xl font-bold text-zinc-900 tabular-nums mt-0.5">
                        {second.avg_sportsmanship.toFixed(2)}
                      </p>
                    </div>
                  </div>
                </article>
              )}

              {/* #1 Champion (Center, Soft Muted Sage Surface, Subtle Border) */}
              {first && (
                <article className="order-1 md:order-2 rounded-xl bg-[#EEF4F0] border border-[#C7DBCF] text-zinc-900 p-6 sm:p-7 flex flex-col gap-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-brand text-white font-semibold tabular-nums">
                      #1 Top Player
                    </span>
                    <span className="font-medium text-emerald-brand">
                      {first.suggested_level}
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <AvatarChip name={first.name} size="lg" />
                    <div className="min-w-0">
                      <h2 className="font-display text-xl font-bold text-zinc-900 truncate">
                        {first.name}
                      </h2>
                      <p className="text-xs text-zinc-600 tabular-nums">
                        {first.total_ratings} rating
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#C7DBCF]/80 grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[11px] text-zinc-500 block">
                        Avg Skill
                      </span>
                      <p className="font-display text-3xl font-bold text-emerald-brand tabular-nums mt-0.5">
                        {first.avg_skill.toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-zinc-500 block">
                        Sportivitas
                      </span>
                      <p className="font-display text-3xl font-bold text-zinc-900 tabular-nums mt-0.5">
                        {first.avg_sportsmanship.toFixed(2)}
                      </p>
                    </div>
                  </div>
                </article>
              )}

              {/* #3 Rank (Right) */}
              {third && (
                <article className="order-3 border-t border-zinc-300 pt-5 flex flex-col gap-5">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-900 tabular-nums">
                      #3
                    </span>
                    <span>{third.suggested_level}</span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <AvatarChip name={third.name} size="md" />
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-bold text-zinc-900 truncate">
                        {third.name}
                      </h2>
                      <p className="text-xs text-zinc-500 tabular-nums">
                        {third.total_ratings} rating
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-zinc-200 grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[11px] text-zinc-500 block">
                        Avg Skill
                      </span>
                      <p className="font-display text-2xl font-bold text-emerald-brand tabular-nums mt-0.5">
                        {third.avg_skill.toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-zinc-500 block">
                        Sportivitas
                      </span>
                      <p className="font-display text-2xl font-bold text-zinc-900 tabular-nums mt-0.5">
                        {third.avg_sportsmanship.toFixed(2)}
                      </p>
                    </div>
                  </div>
                </article>
              )}
            </section>

            {/* Full Leaderboard Table directly on canvas (No outer wrapper box) */}
            <section
              aria-labelledby="full-rankings-heading"
              className="flex flex-col gap-4"
            >
              <h2
                id="full-rankings-heading"
                className="font-display text-lg font-bold text-zinc-900"
              >
                Daftar Peringkat Lengkap
              </h2>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200">
                      <th className="py-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Peringkat
                      </th>
                      <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Pemain
                      </th>
                      <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Avg Skill
                      </th>
                      <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Avg Sportivitas
                      </th>
                      <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                        Total Rating
                      </th>
                      <th className="py-3 pl-4 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-right">
                        Level
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {rankings.map((player, index) => {
                      const rank = index + 1;
                      return (
                        <tr
                          key={player.user_id}
                          className="hover:bg-zinc-50/80 transition-colors"
                        >
                          <td className="py-4 pr-4 text-sm font-semibold text-zinc-500 tabular-nums">
                            {rank}
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <AvatarChip name={player.name} size="sm" />
                              <span className="text-sm font-semibold text-zinc-900 whitespace-nowrap">
                                {player.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-semibold text-emerald-brand tabular-nums w-9">
                                {player.avg_skill.toFixed(2)}
                              </span>
                              <ScoreMeter value={player.avg_skill} />
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-medium text-zinc-800 tabular-nums w-9">
                                {player.avg_sportsmanship.toFixed(2)}
                              </span>
                              <ScoreMeter value={player.avg_sportsmanship} />
                            </div>
                          </td>
                          <td className="py-4 px-4 text-right text-sm text-zinc-500 tabular-nums">
                            {player.total_ratings}
                          </td>
                          <td className="py-4 pl-4 text-right">
                            <StatusBadge
                              status={player.suggested_level}
                              size="sm"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </PlayerTopNavLayout>
  );
}
