import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Mail,
  Pencil,
  Phone,
  UserPlus,
} from 'lucide-react';
import { AvatarChip } from '../components/AvatarChip';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import { PlayerTopNavLayout } from '../layouts/PlayerTopNavLayout';
import { ApiError, api, getAuthToken } from '../lib/api';
import type { HostRequest } from '../types/redigo';
import { formatDateId } from '../utils/format';

export function ProfilePage() {
  const { session, updateOwnProfile } = useAuth();
  const {
    receivedRatings,
    loading,
    errors,
    getPlayerRatingSummary,
    refreshAll,
  } = useRedigo();
  const profileDataError = errors.ratings ?? errors.rankings;

  const currentUserId = session?.user_id ?? 0;

  const [isEditing, setIsEditing] = useState(false);
  const [nameInput, setNameInput] = useState(session?.name ?? '');
  const [emailInput, setEmailInput] = useState(session?.email ?? '');
  const [phoneInput, setPhoneInput] = useState(session?.phone_number ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Host Request State
  const isAlreadyHost = session?.roles.includes('host') ?? false;
  const [hostRequest, setHostRequest] = useState<HostRequest | null>(null);
  const [hostRequestLoading, setHostRequestLoading] = useState(false);
  const [showHostForm, setShowHostForm] = useState(false);
  const [hostReasonInput, setHostReasonInput] = useState('');
  const [hostFeedback, setHostFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadMyHostRequest = useCallback(async () => {
    if (!session || !getAuthToken()) return;
    try {
      const res = await api.get<{ request: HostRequest | null }>(
        '/api/host-requests/my',
      );
      setHostRequest(res.request ?? null);
    } catch (err) {
      setHostFeedback({
        type: 'error',
        message:
          err instanceof ApiError
            ? err.message
            : 'Gagal memuat status pengajuan role Host.',
      });
    }
  }, [session]);

  useEffect(() => {
    void loadMyHostRequest();
  }, [loadMyHostRequest]);

  const handleSubmitHostRequest = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!session) return;
    setHostRequestLoading(true);
    setHostFeedback(null);
    try {
      const res = await api.post<{ request: HostRequest; message?: string }>(
        '/api/host-requests',
        { reason: hostReasonInput.trim() || undefined },
      );
      setHostRequest(res.request);
      setShowHostForm(false);
      setHostReasonInput('');
      setHostFeedback({
        type: 'success',
        message:
          res.message ??
          'Pengajuan role Host terkirim dan menunggu konfirmasi Admin.',
      });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal mengirim pengajuan role Host.';
      setHostFeedback({ type: 'error', message: msg });
    } finally {
      setHostRequestLoading(false);
    }
  };

  const ratingSummary = useMemo(
    () =>
      getPlayerRatingSummary().find((r) => r.user_id === currentUserId) ?? null,
    [currentUserId, getPlayerRatingSummary],
  );

  const formattedReceivedRatings = useMemo(() => {
    return receivedRatings
      .map((lr) => ({
        ...lr,
        raterName: lr.rater_name ?? 'Pemain',
        eventTitle: lr.event_title ?? 'Kegiatan',
      }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [receivedRatings]);

  const startEditing = () => {
    setNameInput(session?.name ?? '');
    setEmailInput(session?.email ?? '');
    setPhoneInput(session?.phone_number ?? '');
    setFeedback(null);
    setIsEditing(true);
  };

  const handleSaveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!session) return;

    setSavingProfile(true);
    setFeedback(null);
    const res = await updateOwnProfile({
      name: nameInput,
      email: emailInput,
      phone_number: phoneInput,
    });
    setSavingProfile(false);

    if (!res.ok || !res.data) {
      setFeedback({
        type: 'error',
        message: res.error ?? 'Gagal menyimpan perubahan profil.',
      });
      return;
    }

    await refreshAll();
    setIsEditing(false);
    setFeedback({
      type: 'success',
      message: 'Profil berhasil diperbarui.',
    });
  };

  const displayName = session?.name ?? 'Pemain';
  const displayEmail = session?.email ?? '-';
  const displayPhone = session?.phone_number || '-';

  return (
    <PlayerTopNavLayout mobileTitle="Profile">
      {/* Subtle Mint Header Wash */}
      <div className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-transparent border-b border-zinc-200/80">
        <header className="max-w-[960px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5 min-w-0">
            <AvatarChip name={displayName} size="lg" />
            <div className="min-w-0 flex flex-col gap-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight truncate">
                {displayName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-zinc-500">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                  {displayEmail}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Phone className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                  {displayPhone}
                </span>
              </div>
              {session && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {session.roles.map((r) => (
                    <StatusBadge key={r} status={r} size="sm" />
                  ))}
                </div>
              )}
            </div>
          </div>

          {!isEditing && (
            <button
              type="button"
              onClick={startEditing}
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-200 bg-white text-xs sm:text-sm font-semibold text-zinc-700 hover:border-emerald-brand hover:text-emerald-brand transition-colors cursor-pointer shrink-0"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Profil</span>
            </button>
          )}
        </header>
      </div>

      <div className="max-w-[960px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 flex flex-col gap-10">
        {profileDataError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-rose-50 text-rose-700 text-xs sm:text-sm font-medium"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{profileDataError}</span>
          </div>
        )}
        {feedback && (
          <div
            role="status"
            className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium ${
              feedback.type === 'success'
                ? 'bg-[#EEF6F1] text-[#006633]'
                : 'bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.type === 'success' ? (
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
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Inline Edit Profil Panel */}
        {isEditing && (
          <section
            aria-label="Edit Profil"
            className="rounded-xl bg-[#EEF4F0] border border-[#C7DBCF] p-6 flex flex-col gap-5"
          >
            <h2 className="font-display text-base font-bold text-zinc-900">
              Edit Profil
            </h2>

            <form
              onSubmit={handleSaveProfile}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="profile-name"
                  className="text-xs font-semibold text-zinc-700"
                >
                  Nama Lengkap
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="profile-email"
                  className="text-xs font-semibold text-zinc-700"
                >
                  Email
                </label>
                <input
                  id="profile-email"
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="profile-phone"
                  className="text-xs font-semibold text-zinc-700"
                >
                  Nomor Telepon
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900 tabular-nums"
                />
              </div>

              <div className="sm:col-span-2 flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setFeedback(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-zinc-300 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 rounded-lg bg-emerald-brand text-white text-xs font-semibold hover:bg-primary-green disabled:opacity-50 cursor-pointer"
                >
                  {savingProfile ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* 3-Metric Flat Player Stats Strip */}
        <section
          aria-label="Statistik Pemain"
          className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 border-b border-zinc-200/80 pb-6 gap-5 sm:gap-0"
        >
          <div className="sm:pr-8">
            <span className="text-xs font-medium text-zinc-500 block">
              Saran Level
            </span>
            {ratingSummary ? (
              <p className="font-display text-2xl sm:text-3xl font-bold text-emerald-brand mt-1">
                {ratingSummary.suggested_level}
              </p>
            ) : (
              <p className="text-sm font-medium text-zinc-400 mt-2">
                Belum ada penilaian
              </p>
            )}
          </div>

          <div className="pt-4 sm:pt-0 sm:px-8">
            <span className="text-xs font-medium text-zinc-500 block">
              Rata-rata Skill
            </span>
            {ratingSummary ? (
              <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tabular-nums mt-1">
                {ratingSummary.avg_skill.toFixed(2)}{' '}
                <span className="text-sm font-normal text-zinc-400">/ 5.0</span>
              </p>
            ) : (
              <p className="text-sm font-medium text-zinc-400 mt-2">
                Belum ada penilaian
              </p>
            )}
          </div>

          <div className="pt-4 sm:pt-0 sm:pl-8">
            <span className="text-xs font-medium text-zinc-500 block">
              Rata-rata Sportivitas
            </span>
            {ratingSummary ? (
              <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tabular-nums mt-1">
                {ratingSummary.avg_sportsmanship.toFixed(2)}{' '}
                <span className="text-sm font-normal text-zinc-400">/ 5.0</span>
              </p>
            ) : (
              <p className="text-sm font-medium text-zinc-400 mt-2">
                Belum ada penilaian
              </p>
            )}
          </div>
        </section>

        {/* Pengajuan Role Host (untuk Player yang belum menjadi Host) */}
        {session && !isAlreadyHost && (
          <section
            aria-labelledby="host-request-heading"
            className="rounded-xl bg-white border border-zinc-200/80 p-6 flex flex-col gap-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2
                  id="host-request-heading"
                  className="font-display text-base font-bold text-zinc-900"
                >
                  Pengajuan Role Host
                </h2>
                <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                  Ingin membuat jadwal sparring atau turnamen sendiri? Ajukan
                  role Host untuk diverifikasi oleh Admin.
                </p>
              </div>

              {hostRequest?.status === 'pending' && (
                <span className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-semibold whitespace-nowrap">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Menunggu konfirmasi Admin</span>
                </span>
              )}

              {(!hostRequest || hostRequest.status === 'rejected') &&
                !showHostForm && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowHostForm(true);
                      setHostFeedback(null);
                    }}
                    className="self-start sm:self-center inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-brand text-white text-xs sm:text-sm font-semibold hover:bg-primary-green transition-colors cursor-pointer shrink-0"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>Ajukan Role Host</span>
                  </button>
                )}
            </div>

            {hostFeedback && (
              <div
                role="status"
                className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium ${
                  hostFeedback.type === 'success'
                    ? 'bg-[#EEF6F1] text-[#006633]'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {hostFeedback.type === 'success' ? (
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
                <span>{hostFeedback.message}</span>
              </div>
            )}

            {hostRequest?.status === 'pending' && (
              <p className="text-xs text-zinc-500">
                Diajukan pada {formatDateId(hostRequest.created_at)}
                {hostRequest.reason ? ` • "${hostRequest.reason}"` : ''}.
              </p>
            )}

            {hostRequest?.status === 'rejected' && !showHostForm && (
              <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium">
                <AlertCircle
                  className="h-4 w-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  Pengajuan role Host sebelumnya ditolak oleh Admin. Kamu dapat
                  mengajukan ulang dengan alasan/info komunitas yang lebih
                  lengkap.
                </span>
              </div>
            )}

            {showHostForm && (
              <form
                onSubmit={handleSubmitHostRequest}
                className="pt-3 border-t border-zinc-200/80 flex flex-col gap-3"
              >
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="profile-host-reason"
                    className="text-xs font-semibold text-zinc-700"
                  >
                    Alasan / Nama Komunitas (Opsional)
                  </label>
                  <input
                    id="profile-host-reason"
                    type="text"
                    value={hostReasonInput}
                    onChange={(e) => setHostReasonInput(e.target.value)}
                    placeholder="Contoh: Koordinator mabar rutin komunitas Araya Malang"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-zinc-200 focus:border-emerald-brand focus:outline-none text-sm text-zinc-900"
                  />
                </div>
                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowHostForm(false)}
                    className="px-4 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={hostRequestLoading}
                    className="px-5 py-2 rounded-lg bg-emerald-brand text-white text-xs font-semibold hover:bg-primary-green disabled:opacity-50 cursor-pointer"
                  >
                    {hostRequestLoading ? 'Mengirim...' : 'Kirim Pengajuan'}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* Rating Terbaru dari Rekan Main */}
        <section
          aria-labelledby="received-ratings-heading"
          className="flex flex-col gap-4"
        >
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="received-ratings-heading"
              className="font-display text-lg font-bold text-zinc-900"
            >
              Rating Terbaru dari Rekan Main
            </h2>
            <span className="text-xs text-zinc-500 tabular-nums">
              {formattedReceivedRatings.length} penilaian
            </span>
          </div>

          {loading && formattedReceivedRatings.length === 0 ? (
            <p className="text-sm text-zinc-500 py-6 border-y border-zinc-200/80">
              Memuat riwayat rating dari server...
            </p>
          ) : formattedReceivedRatings.length === 0 ? (
            <p className="text-sm text-zinc-500 py-6 border-y border-zinc-200/80">
              Belum ada rating yang diterima dari rekan main. Ikuti sesi
              sparring untuk mulai membangun profil level kamu.
            </p>
          ) : (
            <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80">
              {formattedReceivedRatings.map((item) => (
                <article
                  key={item.rating_id}
                  className="py-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-6"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <AvatarChip name={item.raterName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900">
                        {item.raterName}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {item.eventTitle} • {formatDateId(item.created_at)}
                      </p>
                      {item.notes && (
                        <p className="text-sm text-zinc-600 mt-2 leading-relaxed">
                          &ldquo;{item.notes}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-11 sm:pl-0">
                    <span className="px-2.5 py-1 rounded-full bg-[#EEF6F1] text-[#006633] text-xs font-semibold tabular-nums whitespace-nowrap">
                      Skill {item.skill_score}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 text-xs font-semibold tabular-nums whitespace-nowrap">
                      Sportivitas {item.sportsmanship_score}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </PlayerTopNavLayout>
  );
}
