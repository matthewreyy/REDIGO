import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Clock,
  MapPin,
  Trophy,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { AuthFooter } from '../components/AuthFooter';
import { BrandLogo } from '../components/BrandLogo';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import { formatDateWithDayId, formatRupiah } from '../utils/format';

export function RegisterPage() {
  const navigate = useNavigate();
  const { registerAndLogin } = useAuth();
  const {
    events,
    gors,
    courtSchedules,
    sparringDetails,
    tournamentDetails,
    getEventQuota,
    loading,
  } = useRedigo();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [asHost, setAsHost] = useState(false);
  const [hostReason, setHostReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password.length < 6) {
      setErrorMessage('Password minimal harus terdiri dari 6 karakter.');
      return;
    }
    const result = await registerAndLogin({
      name,
      email,
      password,
      as_host: asHost,
      host_reason: asHost ? hostReason : undefined,
    });
    if (!result.ok) {
      setErrorMessage(result.error ?? 'Gagal membuat akun baru.');
      return;
    }
    navigate('/player', { replace: true });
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

      <header className="relative z-10 max-w-[1280px] w-full mx-auto px-5 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between gap-4">
        <BrandLogo variant="full" size="lg" to="/" />
      </header>

      <main className="relative z-10 max-w-[1280px] w-full mx-auto px-5 sm:px-10 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
        {/* Left Column: Register Form */}
        <section aria-label="Buat akun REDIGO" className="lg:col-span-6">
          <div className="flex flex-col gap-6 sm:gap-7">
            <div className="flex flex-col gap-3">
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-ink leading-[1.08]">
                Gabung Komunitas
                <br />
                Badminton Malang.
              </h1>
              <p className="text-sm sm:text-base text-ink/65 max-w-md leading-relaxed">
                Buat akun gratis untuk ikut sparring, daftar turnamen terbuka,
                dan bangun profil level permainan kamu.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-4 sm:gap-5 max-w-md"
            >
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="register-name"
                  className="text-xs font-bold uppercase tracking-wider text-ink/50"
                >
                  Nama Lengkap
                </label>
                <input
                  id="register-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Contoh: Raka Pratama"
                  className="w-full px-5 py-3.5 rounded-full bg-surface shadow-pill border border-transparent focus:border-volt focus:outline-none focus:ring-2 focus:ring-volt text-sm font-medium text-ink placeholder:text-ink/35 transition-shadow"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="register-email"
                  className="text-xs font-bold uppercase tracking-wider text-ink/50"
                >
                  Email
                </label>
                <input
                  id="register-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="nama@mail.com"
                  className="w-full px-5 py-3.5 rounded-full bg-surface shadow-pill border border-transparent focus:border-volt focus:outline-none focus:ring-2 focus:ring-volt text-sm font-medium text-ink placeholder:text-ink/35 transition-shadow"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="register-password"
                  className="text-xs font-bold uppercase tracking-wider text-ink/50"
                >
                  Password
                </label>
                <input
                  id="register-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-5 py-3.5 rounded-full bg-surface shadow-pill border border-transparent focus:border-volt focus:outline-none focus:ring-2 focus:ring-volt text-sm font-medium text-ink placeholder:text-ink/35 transition-shadow"
                />
              </div>

              <div className="flex flex-col gap-2.5 pt-1">
                <label className="inline-flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={asHost}
                    onChange={(e) => setAsHost(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-emerald-brand cursor-pointer"
                  />
                  <span className="text-xs sm:text-sm font-medium text-ink/80 leading-snug">
                    Ajukan juga sebagai Host{' '}
                    <span className="text-ink/55 font-normal">
                      (menunggu konfirmasi admin)
                    </span>
                  </span>
                </label>

                {asHost && (
                  <div className="flex flex-col gap-1.5 pl-6">
                    <label
                      htmlFor="register-host-reason"
                      className="text-[11px] font-bold uppercase tracking-wider text-ink/50"
                    >
                      Komunitas / Alasan (Opsional)
                    </label>
                    <input
                      id="register-host-reason"
                      type="text"
                      value={hostReason}
                      onChange={(e) => setHostReason(e.target.value)}
                      placeholder="Contoh: Rutin mengadakan mabar di GOR Platinum"
                      className="w-full px-4 py-2.5 rounded-2xl bg-surface shadow-pill border border-transparent focus:border-volt focus:outline-none focus:ring-2 focus:ring-volt text-xs sm:text-sm font-medium text-ink placeholder:text-ink/35 transition-shadow"
                    />
                  </div>
                )}
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-error-container text-on-error-container text-xs font-semibold"
                >
                  <AlertCircle
                    className="h-4 w-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                className="mt-1 w-full inline-flex items-center justify-center gap-2 px-7 py-4 rounded-full bg-volt text-ink font-display font-bold text-sm sm:text-base shadow-volt-cta hover:brightness-95 active:scale-[0.99] transition-all cursor-pointer"
              >
                <span>Buat Akun</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>

              <p className="text-xs text-ink/60 pt-1">
                Sudah punya akun REDIGO?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-emerald-brand hover:underline"
                >
                  Masuk sekarang
                </Link>
              </p>
            </form>
          </div>
        </section>

        {/* Right Column: Editorial Event Preview */}
        <section
          aria-label="Preview kegiatan komunitas"
          className="lg:col-span-6 relative"
        >
          <div className="relative flex flex-col gap-4">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-ink/50">
                Live di Malang
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <span className="h-2 w-2 rounded-full bg-primary-green" />
                Jadwal Anti-Bentrok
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
              const isTournament = item.event.event_type === 'tournament';
              return (
                <article
                  key={item.event.event_id}
                  className={`rounded-3xl p-6 sm:p-7 backdrop-blur-md transition-all ${
                    idx === 0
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
                        {isTournament
                          ? 'Biaya Pendaftaran'
                          : 'Patungan per Pemain'}
                      </span>
                      <p className="font-display text-xl sm:text-2xl font-extrabold text-ink tabular-nums mt-0.5">
                        {formatRupiah(item.feePerPlayer)}{' '}
                        <span className="text-xs font-medium text-ink/55">
                          / {isTournament ? 'peserta' : 'pemain'}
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
