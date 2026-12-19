import { useState, type FormEvent } from 'react';
import { Calendar, Clock, MapPin, Trophy, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { AuthFooter } from '../components/AuthFooter';
import { BrandLogo } from '../components/BrandLogo';
import { LoginForm } from '../components/LoginForm';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import { ROLE_ROUTES } from '../constants/roles';
import { formatDateWithDayId, formatRupiah } from '../utils/format';

export function LoginPage() {
  const navigate = useNavigate();
  const { loginByEmail } = useAuth();
  const {
    events,
    gors,
    courtSchedules,
    sparringDetails,
    tournamentDetails,
    getEventQuota,
    loading,
  } = useRedigo();

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (errorMessage) setErrorMessage(null);
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    if (errorMessage) setErrorMessage(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = await loginByEmail(email, password);
    if (!result.ok || !result.session) {
      setErrorMessage(result.error ?? 'Gagal masuk ke akun.');
      return;
    }
    navigate(ROLE_ROUTES[result.session.active_role], { replace: true });
  };

  const quotas = getEventQuota();
  const previewEvents = [...events]
    .sort((a, b) => (a.status === 'open' ? -1 : b.status === 'open' ? 1 : 0))
    .slice(0, 2)
    .map((ev) => {
      const gor = gors.find((g) => g.gor_id === ev.gor_id);
      const slots = courtSchedules
        .filter((cs) => cs.event_id === ev.event_id)
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            a.start_time.localeCompare(b.start_time),
        );
      const quota = quotas.find((q) => q.event_id === ev.event_id);
      const sparring = sparringDetails.find((sd) => sd.event_id === ev.event_id);
      const tournament = tournamentDetails.find(
        (td) => td.event_id === ev.event_id,
      );
      const totalCost = ev.court_fee + ev.shuttlecock_fee + ev.other_fee;
      const feePerPlayer =
        ev.event_type === 'tournament' &&
        typeof ev.registration_fee === 'number' &&
        ev.registration_fee > 0
          ? ev.registration_fee
          : Math.round((totalCost / ev.max_participants) * 100) / 100;

      return {
        event: ev,
        gorName: gor ? `${gor.gor_name}, ${gor.city}` : 'GOR Platinum, Malang',
        date: slots[0]?.date ?? ev.created_at,
        timeRange:
          slots.length > 0
            ? `${slots[0].start_time}–${slots[slots.length - 1].end_time}`
            : '',
        remainingQuota: quota?.remaining_quota ?? ev.max_participants,
        feePerPlayer,
        sparring,
        tournament,
      };
    });

  return (
    <div className="min-h-screen relative overflow-hidden flex flex-col justify-between bg-canvas">
      <AmbientBackdrop />

      {/* Clean Minimal Brand Header */}
      <header className="relative z-10 max-w-[1280px] w-full mx-auto px-5 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between gap-4">
        <BrandLogo variant="full" size="lg" to="/" />
      </header>

      {/* Main Split 2-Column Content (Vertical Stack on Mobile) */}
      <main className="relative z-10 max-w-[1280px] w-full mx-auto px-5 sm:px-10 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
        {/* Left Column: Standard Login Form */}
        <section aria-label="Masuk ke akun REDIGO" className="lg:col-span-6">
          <LoginForm
            email={email}
            password={password}
            errorMessage={errorMessage}
            onEmailChange={handleEmailChange}
            onPasswordChange={handlePasswordChange}
            onSubmit={handleSubmit}
          />
        </section>

        {/* Right Column: Editorial Badminton Showcase */}
        <section
          aria-label="Preview kegiatan komunitas"
          className="lg:col-span-6 relative"
        >
          <div
            className="pointer-events-none absolute -inset-6 rounded-[40px] bg-gradient-to-tr from-volt/15 via-transparent to-mint/20 blur-2xl"
            aria-hidden="true"
          />

          <div className="relative flex flex-col gap-4">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/50">
                Live di Malang
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <span className="h-2 w-2 rounded-full bg-primary-green" />
                Split-Bill Transparan
              </span>
            </div>

            {loading && previewEvents.length === 0 ? (
              <div className="rounded-3xl p-6 bg-surface/80 border border-ink/[0.06] text-sm text-ink/60">
                Memuat jadwal kegiatan dari server...
              </div>
            ) : previewEvents.length === 0 ? (
              <div className="rounded-3xl p-6 bg-surface/80 border border-ink/[0.06] text-sm text-ink/60">
                Belum ada kegiatan aktif saat ini.
              </div>
            ) : previewEvents.map((item, idx) => {
              const isPrimaryCard = idx === 0;
              return (
                <article
                  key={item.event.event_id}
                  className={`rounded-3xl p-6 sm:p-7 backdrop-blur-md transition-all ${
                    isPrimaryCard
                      ? 'bg-surface/95 shadow-card border border-emerald-950/10'
                      : 'bg-surface/80 shadow-badge border border-ink/[0.06]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={item.event.event_type} size="sm" />
                      <StatusBadge status={item.event.status} size="sm" />
                    </div>
                    {item.event.status === 'open' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        Sisa {item.remainingQuota} slot
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-ink/50">
                        {item.sparring?.match_format} •{' '}
                        {item.sparring?.rally_point_system} pt
                      </span>
                    )}
                  </div>

                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-ink">
                    {item.event.title}
                  </h2>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink/65">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin
                        className="h-3.5 w-3.5 text-primary-green"
                        aria-hidden="true"
                      />
                      {item.gorName}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar
                        className="h-3.5 w-3.5 text-primary-green"
                        aria-hidden="true"
                      />
                      {formatDateWithDayId(item.date)}
                    </span>
                    {item.timeRange && (
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Clock
                          className="h-3.5 w-3.5 text-primary-green"
                          aria-hidden="true"
                        />
                        {item.timeRange}
                      </span>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-outline-variant/60 flex items-end justify-between gap-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-ink/45 block">
                        {item.event.event_type === 'tournament'
                          ? 'Biaya Pendaftaran'
                          : 'Patungan per Pemain'}
                      </span>
                      <p className="font-display text-xl sm:text-2xl font-extrabold text-ink tabular-nums mt-0.5">
                        {formatRupiah(item.feePerPlayer)}{' '}
                        <span className="text-xs font-medium text-ink/55">
                          {item.event.event_type === 'tournament'
                            ? '/ peserta'
                            : '/ pemain'}
                        </span>
                      </p>
                    </div>

                    {item.tournament?.prize_pool ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EEF6F1] text-[#006633] text-xs font-bold tabular-nums">
                        <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                        Prize {formatRupiah(item.tournament.prize_pool)}
                      </span>
                    ) : item.sparring?.target_skill_level ? (
                      <StatusBadge
                        status={item.sparring.target_skill_level}
                        size="sm"
                      />
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <AuthFooter />
    </div>
  );
}
