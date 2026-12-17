import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  QrCode,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import { CheckoutLayout } from '../layouts/CheckoutLayout';
import type { PaymentMethod } from '../types/redigo';
import {
  formatDateTimeId,
  formatDateWithDayId,
  formatRupiah,
} from '../utils/format';

interface PaymentMethodOption {
  value: PaymentMethod;
  title: string;
  description: string;
  tag?: string;
  highlightTag?: boolean;
  icon: typeof QrCode;
}

const PAYMENT_OPTIONS: PaymentMethodOption[] = [
  {
    value: 'QRIS',
    title: 'QRIS',
    description: 'GoPay, OVO, Dana, ShopeePay, atau Mobile Banking',
    tag: 'Instant',
    highlightTag: true,
    icon: QrCode,
  },
  {
    value: 'Transfer Bank',
    title: 'Transfer Bank',
    description: 'Transfer ke rekening Host (BCA, Mandiri, BNI, BRI)',
    tag: 'Manual / VA',
    icon: Building2,
  },
  {
    value: 'Tunai',
    title: 'Tunai',
    description: 'Bayar langsung ke Host di GOR saat check-in',
    tag: 'On-site',
    icon: Banknote,
  },
];

interface CheckoutLocationState {
  successMessage?: string;
}

export function RegistrationPaymentPage() {
  const { registrationId, eventId } = useParams<{
    registrationId?: string;
    eventId?: string;
  }>();
  const navigate = useNavigate();
  const location = useLocation();
  const locState = (location.state as CheckoutLocationState | null) ?? null;

  const { session } = useAuth();
  const {
    events,
    gors,
    courts,
    courtSchedules,
    registrations,
    payments,
    getPaymentStatus,
    submitPayment,
    registerPlayer,
  } = useRedigo();

  const isEventMode = Boolean(eventId) && !registrationId;
  const parsedRegId = registrationId ? Number(registrationId) : null;
  const parsedEventId = eventId ? Number(eventId) : null;
  const currentUserId = session?.user_id ?? 0;

  // If user enters /player/checkout/event/:eventId but is already registered, redirect to existing registration
  const existingRegForEvent = useMemo(() => {
    if (!isEventMode || !parsedEventId) return null;
    return (
      registrations.find(
        (r) =>
          r.event_id === parsedEventId &&
          r.player_id === currentUserId &&
          r.registration_status !== 'cancelled',
      ) ?? null
    );
  }, [currentUserId, isEventMode, parsedEventId, registrations]);

  useEffect(() => {
    if (existingRegForEvent) {
      navigate(`/player/checkout/${existingRegForEvent.registration_id}`, {
        replace: true,
      });
    }
  }, [existingRegForEvent, navigate]);

  // Resolve active registration & event
  const activeRegistration = useMemo(() => {
    if (!parsedRegId) return null;
    return (
      registrations.find(
        (r) =>
          r.registration_id === parsedRegId &&
          r.registration_status !== 'cancelled',
      ) ?? null
    );
  }, [parsedRegId, registrations]);

  const targetEvent = useMemo(() => {
    const id = activeRegistration?.event_id ?? parsedEventId;
    if (!id) return null;
    return events.find((e) => e.event_id === id) ?? null;
  }, [activeRegistration, events, parsedEventId]);

  const paymentStatusRow = useMemo(() => {
    if (!activeRegistration) return null;
    return (
      getPaymentStatus().find(
        (row) => row.registration_id === activeRegistration.registration_id,
      ) ?? null
    );
  }, [activeRegistration, getPaymentStatus]);

  const totalEventCost = targetEvent
    ? targetEvent.court_fee +
      targetEvent.shuttlecock_fee +
      targetEvent.other_fee
    : 0;

  const feePerPlayer = targetEvent
    ? Math.round((totalEventCost / targetEvent.max_participants) * 100) / 100
    : 0;

  const maxPayable = paymentStatusRow
    ? paymentStatusRow.remaining_due
    : feePerPlayer;

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('QRIS');
  const [amountInput, setAmountInput] = useState<string>(
    maxPayable > 0 ? String(maxPayable) : '0',
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(() =>
    locState?.successMessage
      ? { type: 'success', message: locState.successMessage }
      : null,
  );

  // Sync default input when switching registration/event or after payment
  useEffect(() => {
    setAmountInput(maxPayable > 0 ? String(maxPayable) : '0');
  }, [maxPayable, parsedRegId, parsedEventId]);

  // Event venue & schedule details
  const eventScheduleMeta = useMemo(() => {
    if (!targetEvent) return null;
    const gor = gors.find((g) => g.gor_id === targetEvent.gor_id);
    const slots = courtSchedules
      .filter((cs) => cs.event_id === targetEvent.event_id)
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
      gorName: gor ? `${gor.gor_name}, ${gor.city}` : 'GOR Platinum, Malang',
      courtsLabel:
        courtNumbers.length > 0 ? `Court ${courtNumbers.join(', ')}` : 'Court',
      date: slots[0]?.date ?? targetEvent.created_at,
      timeRange:
        slots.length > 0
          ? `${slots[0].start_time}–${slots[slots.length - 1].end_time}`
          : '',
    };
  }, [courtSchedules, courts, gors, targetEvent]);

  // Full payment history for logged-in user
  const userPaymentHistory = useMemo(() => {
    const myRegIds = new Set(
      registrations
        .filter((r) => r.player_id === currentUserId)
        .map((r) => r.registration_id),
    );

    return payments
      .filter((p) => myRegIds.has(p.registration_id))
      .map((p) => {
        const reg = registrations.find(
          (r) => r.registration_id === p.registration_id,
        );
        const ev = reg
          ? events.find((e) => e.event_id === reg.event_id)
          : undefined;
        const gor = ev ? gors.find((g) => g.gor_id === ev.gor_id) : undefined;
        return {
          ...p,
          eventTitle: ev?.title ?? 'Event',
          gorName: gor?.gor_name ?? 'GOR Platinum',
        };
      })
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date));
  }, [currentUserId, events, gors, payments, registrations]);

  const parsedAmount = Number(amountInput);
  const isPayDisabled =
    !targetEvent ||
    maxPayable <= 0 ||
    !Number.isFinite(parsedAmount) ||
    parsedAmount <= 0 ||
    parsedAmount > maxPayable;

  const handleCheckoutSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!session || !targetEvent) return;

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFeedback({
        type: 'error',
        message: 'Nominal pembayaran harus lebih dari Rp 0.',
      });
      return;
    }

    if (parsedAmount > maxPayable) {
      setFeedback({
        type: 'error',
        message: `Nominal melebihi sisa tagihan (${formatRupiah(maxPayable)}).`,
      });
      return;
    }

    if (isEventMode) {
      const regRes = registerPlayer(targetEvent.event_id, session.user_id);
      if (!regRes.ok || !regRes.data) {
        setFeedback({
          type: 'error',
          message: regRes.error ?? 'Gagal mendaftar ke kegiatan.',
        });
        return;
      }

      const payRes = submitPayment(
        regRes.data.registration_id,
        parsedAmount,
        selectedMethod,
      );
      if (!payRes.ok) {
        setFeedback({
          type: 'error',
          message: payRes.error ?? 'Pendaftaran berhasil, tetapi pembayaran gagal.',
        });
        return;
      }

      const successMsg = `Pendaftaran berhasil & pembayaran ${formatRupiah(parsedAmount)} via ${selectedMethod} tercatat dengan status pending menunggu verifikasi Host.`;
      navigate(`/player/checkout/${regRes.data.registration_id}`, {
        replace: true,
        state: { successMessage: successMsg },
      });
      return;
    }

    if (!activeRegistration) {
      setFeedback({
        type: 'error',
        message: 'Data pendaftaran tidak ditemukan.',
      });
      return;
    }

    const payRes = submitPayment(
      activeRegistration.registration_id,
      parsedAmount,
      selectedMethod,
    );
    if (!payRes.ok) {
      setFeedback({
        type: 'error',
        message: payRes.error ?? 'Gagal mencatat pembayaran.',
      });
      return;
    }

    setFeedback({
      type: 'success',
      message: `Pembayaran ${formatRupiah(parsedAmount)} via ${selectedMethod} berhasil dicatat dengan status pending menunggu verifikasi Host.`,
    });
  };

  const backTo = isEventMode ? '/player' : '/player/activities';
  const backLabel = isEventMode ? 'Back to Events' : 'Back to Activities';

  if (!targetEvent) {
    return (
      <CheckoutLayout backTo={backTo} backLabel={backLabel}>
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 flex flex-col gap-4">
          <h1 className="font-display text-2xl font-bold text-deep-navy">
            Data Pendaftaran / Event Tidak Ditemukan
          </h1>
          <p className="text-sm text-text-secondary">
            Periksa kembali tautan checkout atau pilih kegiatan dari halaman My
            Activities.
          </p>
          <Link
            to="/player/activities"
            className="self-start inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-sm bg-primary text-on-primary text-sm font-semibold"
          >
            Kembali ke My Activities
          </Link>
        </section>
      </CheckoutLayout>
    );
  }

  return (
    <CheckoutLayout backTo={backTo} backLabel={backLabel}>
      {/* Top Mint Gradient Header Band */}
      <section className="w-full bg-gradient-to-b from-surface-low to-background py-6 md:py-10 border-b border-outline-variant">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-0.5 rounded-full text-xs font-semibold ${
                targetEvent.event_type === 'tournament'
                  ? 'bg-neon-yellow text-on-neon-yellow'
                  : 'bg-primary-container text-on-primary-container'
              }`}
            >
              {targetEvent.event_type === 'tournament'
                ? 'Tournament Entry • Fee Split'
                : 'Sparring Entry • Fee Split'}
            </span>
            {paymentStatusRow && (
              <StatusBadge status={paymentStatusRow.payment_state} />
            )}
          </div>
          <h1 className="font-display text-2xl md:text-4xl font-bold text-deep-navy tracking-tight">
            Registration &amp; Payment
          </h1>
          <p className="text-sm md:text-base text-text-secondary">
            Selesaikan bagian biaya peserta untuk{' '}
            <strong className="text-deep-navy">{targetEvent.title}</strong> di{' '}
            {eventScheduleMeta?.gorName}.
          </p>
        </div>
      </section>

      {/* Main 2-Column Checkout Band */}
      <section className="w-full bg-surface py-8 md:py-12 border-b border-outline-variant">
        <form
          onSubmit={handleCheckoutSubmit}
          className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start"
        >
          {/* Left Column: Payment Method + Installment Input */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {feedback && (
              <div
                role="status"
                className={`flex items-start gap-2.5 px-4 py-3.5 rounded-sm text-xs sm:text-sm font-semibold ${
                  feedback.type === 'success'
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-error-container text-on-error-container'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            <div>
              <h2 className="font-display text-xl md:text-2xl font-bold text-deep-navy">
                Select Payment Method
              </h2>
              <p className="text-sm text-text-secondary mt-1">
                Pilih metode pembayaran sesuai ketentuan REDIGO. Pembayaran baru
                akan berstatus <strong>pending</strong> hingga diverifikasi Host.
              </p>
            </div>

            <div className="divide-y divide-outline-variant border-y border-outline-variant">
              {PAYMENT_OPTIONS.map((option) => {
                const isSelected = selectedMethod === option.value;
                const Icon = option.icon;
                return (
                  <label
                    key={option.value}
                    className={`py-4 md:py-5 px-3 md:px-4 border-l-4 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-primary-green bg-surface-low/70'
                        : 'border-transparent hover:bg-background/60'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 md:gap-4">
                      <input
                        type="radio"
                        name="payment_method"
                        value={option.value}
                        checked={isSelected}
                        onChange={() => setSelectedMethod(option.value)}
                        className="h-5 w-5 accent-primary cursor-pointer"
                      />
                      <span
                        className={`h-10 w-10 rounded-sm flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-mid text-primary'
                        }`}
                        aria-hidden="true"
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm md:text-base font-semibold text-deep-navy">
                          {option.title}
                        </p>
                        <p className="text-xs md:text-sm text-text-secondary">
                          {option.description}
                        </p>
                      </div>
                    </div>

                    {option.tag && (
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                          option.highlightTag
                            ? 'bg-electric-lime text-on-electric-lime'
                            : 'text-text-secondary'
                        }`}
                      >
                        {option.tag}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            {/* Installment / Amount Input */}
            <div className="pt-2 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="payment-amount"
                  className="text-xs font-bold uppercase tracking-wider text-primary"
                >
                  Nominal Pembayaran (Cicilan / Penuh)
                </label>
                {maxPayable > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setAmountInput(String(Math.round(maxPayable / 2)))
                      }
                      className="px-2.5 py-1 rounded-full bg-surface-low text-deep-navy text-xs font-semibold hover:bg-surface-mid transition-colors cursor-pointer"
                    >
                      Cicil 50% ({formatRupiah(Math.round(maxPayable / 2))})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmountInput(String(maxPayable))}
                      className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-semibold hover:bg-electric-lime transition-colors cursor-pointer"
                    >
                      Bayar Penuh ({formatRupiah(maxPayable)})
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 border-b border-outline focus-within:border-primary pb-2">
                <span className="text-base font-semibold text-text-secondary">
                  Rp
                </span>
                <input
                  id="payment-amount"
                  type="number"
                  min={1}
                  max={maxPayable > 0 ? maxPayable : undefined}
                  step="any"
                  disabled={maxPayable <= 0}
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (feedback?.type === 'error') setFeedback(null);
                  }}
                  className="w-full bg-transparent border-0 p-0 focus:outline-none focus:ring-0 text-lg font-bold text-deep-navy tabular-nums disabled:opacity-50"
                />
              </div>
              <p className="text-xs text-text-secondary">
                {maxPayable > 0
                  ? `Rentang valid: lebih dari Rp 0 hingga maksimal sisa tagihan ${formatRupiah(maxPayable)}.`
                  : 'Seluruh tagihan untuk pendaftaran ini sudah terverifikasi lunas.'}
              </p>
            </div>
          </div>

          {/* Right Column: Registration Summary */}
          <aside className="lg:col-span-5 pt-6 border-t-4 border-primary-green flex flex-col gap-5 lg:sticky lg:top-24">
            <h2 className="font-display text-xl md:text-2xl font-bold text-deep-navy">
              Registration Summary
            </h2>

            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <StatusBadge status={targetEvent.event_type} size="sm" />
                <StatusBadge status={targetEvent.status} size="sm" />
              </div>
              <p className="text-lg font-semibold text-deep-navy">
                {targetEvent.title}
              </p>
              <p className="text-sm text-text-secondary">
                {eventScheduleMeta?.gorName} • {eventScheduleMeta?.courtsLabel}
              </p>
              <p className="text-sm text-text-secondary">
                {formatDateWithDayId(eventScheduleMeta?.date ?? '')}
                {eventScheduleMeta?.timeRange
                  ? ` • ${eventScheduleMeta.timeRange}`
                  : ''}
              </p>
            </div>

            <div className="flex flex-col gap-2.5 py-4 border-y border-outline-variant text-sm">
              <div className="flex justify-between text-text-secondary">
                <span>Biaya Lapangan</span>
                <span className="font-semibold text-deep-navy tabular-nums">
                  {formatRupiah(targetEvent.court_fee)}
                </span>
              </div>
              <div className="flex justify-between text-text-secondary">
                <span>Biaya Kok (Shuttlecock)</span>
                <span className="font-semibold text-deep-navy tabular-nums">
                  {formatRupiah(targetEvent.shuttlecock_fee)}
                </span>
              </div>
              {targetEvent.other_fee > 0 && (
                <div className="flex justify-between text-text-secondary">
                  <span>Biaya Lainnya</span>
                  <span className="font-semibold text-deep-navy tabular-nums">
                    {formatRupiah(targetEvent.other_fee)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-text-secondary pt-2 border-t border-outline-variant/60">
                <span>
                  Split-Bill ({targetEvent.max_participants} kuota peserta)
                </span>
                <span className="font-semibold text-deep-navy tabular-nums">
                  {formatRupiah(feePerPlayer)} / peserta
                </span>
              </div>

              {paymentStatusRow && (
                <>
                  <div className="flex justify-between text-text-secondary">
                    <span>Sudah Terverifikasi</span>
                    <span className="font-semibold text-primary tabular-nums">
                      {formatRupiah(paymentStatusRow.total_verified)}
                    </span>
                  </div>
                  {paymentStatusRow.pending_amount > 0 && (
                    <div className="flex justify-between text-warning">
                      <span>Menunggu Verifikasi (Pending)</span>
                      <span className="font-semibold tabular-nums">
                        {formatRupiah(paymentStatusRow.pending_amount)}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-base font-semibold text-deep-navy">
                Total Due
              </span>
              <span className="font-display text-2xl md:text-3xl font-bold text-primary tabular-nums">
                {formatRupiah(maxPayable)}
              </span>
            </div>

            <button
              type="submit"
              disabled={isPayDisabled}
              className="hidden md:inline-flex w-full items-center justify-center min-h-[48px] px-6 py-3 rounded-sm bg-primary text-on-primary text-sm font-semibold hover:bg-primary-green hover:text-on-primary-green disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {maxPayable <= 0
                ? 'Sudah Lunas'
                : `Pay ${formatRupiah(Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : maxPayable)}`}
            </button>
          </aside>
        </form>
      </section>

      {/* Payment History Band */}
      <section
        aria-labelledby="payment-history-heading"
        className="w-full bg-background py-8 md:py-12 flex-1"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-5">
          <div>
            <h2
              id="payment-history-heading"
              className="font-display text-xl md:text-2xl font-bold text-deep-navy"
            >
              Payment History
            </h2>
            <p className="text-sm text-text-secondary mt-1">
              Riwayat seluruh pembayaran sparring &amp; turnamen untuk{' '}
              {session?.name}.
            </p>
          </div>

          {userPaymentHistory.length === 0 ? (
            <p className="text-sm text-text-secondary py-6 border-y border-outline-variant">
              Belum ada transaksi pembayaran yang tercatat.
            </p>
          ) : (
            <div className="divide-y divide-outline-variant border-y border-outline-variant">
              {userPaymentHistory.map((item) => (
                <div
                  key={item.payment_id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4"
                >
                  <div>
                    <p className="text-sm md:text-base font-semibold text-deep-navy">
                      {item.eventTitle}
                    </p>
                    <p className="text-xs md:text-sm text-text-secondary">
                      {item.gorName} • {item.payment_method} •{' '}
                      {formatDateTimeId(item.payment_date)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <span className="text-sm font-semibold text-deep-navy tabular-nums">
                      {formatRupiah(item.amount_paid)}
                    </span>
                    <StatusBadge status={item.payment_status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Mobile Sticky Bottom Pay CTA */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-outline-variant p-4">
        <button
          type="button"
          disabled={isPayDisabled}
          onClick={() => handleCheckoutSubmit()}
          className="w-full inline-flex items-center justify-center min-h-[48px] px-5 py-2.5 rounded-sm bg-primary text-on-primary text-sm font-semibold hover:bg-primary-green hover:text-on-primary-green disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {maxPayable <= 0
            ? 'Sudah Lunas'
            : `Pay ${formatRupiah(Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : maxPayable)}`}
        </button>
      </div>
    </CheckoutLayout>
  );
}
