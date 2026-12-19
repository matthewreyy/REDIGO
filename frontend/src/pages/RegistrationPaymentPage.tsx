import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Check,
  Clock,
  Copy,
  QrCode,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import { CheckoutLayout } from '../layouts/CheckoutLayout';
import type { PaymentMethod } from '../types/redigo';
import { formatDateWithDayId, formatRupiah } from '../utils/format';

interface PaymentMethodOption {
  value: PaymentMethod;
  title: string;
  description: string;
  tag?: string;
  icon: typeof QrCode;
}

const PAYMENT_OPTIONS: PaymentMethodOption[] = [
  {
    value: 'QRIS',
    title: 'QRIS',
    description: 'GoPay, OVO, Dana, ShopeePay, atau Mobile Banking',
    tag: 'Instant',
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

interface SubmittedReceipt {
  amountPaid: number;
  paymentMethod: PaymentMethod;
  submittedAt: string;
}

interface PendingInstruction {
  amountPaid: number;
  paymentMethod: 'QRIS' | 'Transfer Bank';
  bankName: string;
  accountNumber: string;
}

interface CheckoutLocationState {
  submittedReceipt?: SubmittedReceipt;
}

function generateDummyAccountNumber(): string {
  const digits = Array.from({ length: 10 }, () =>
    Math.floor(Math.random() * 10),
  ).join('');
  return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 10)}`;
}

// Local geometric SVG QR placeholder (zero external dependencies)
function DummyQrisSvg() {
  const cells: [number, number][] = [
    [9, 1], [11, 1], [13, 1], [10, 2], [12, 2], [9, 3], [13, 3], [11, 4], [12, 4], [10, 5], [13, 5],
    [1, 9], [3, 9], [5, 9], [7, 9], [9, 9], [11, 9], [14, 9], [16, 9], [19, 9], [21, 9],
    [2, 10], [6, 10], [10, 10], [12, 10], [15, 10], [18, 10], [20, 10],
    [1, 11], [4, 11], [7, 11], [9, 11], [13, 11], [16, 11], [17, 11], [21, 11],
    [3, 12], [5, 12], [8, 12], [11, 12], [14, 12], [19, 12], [20, 12],
    [1, 13], [2, 13], [6, 13], [10, 13], [12, 13], [15, 13], [18, 13], [21, 13],
    [9, 15], [11, 15], [13, 15], [16, 15], [18, 15], [20, 15],
    [10, 16], [12, 16], [15, 16], [19, 16], [21, 16],
    [9, 17], [13, 17], [14, 17], [17, 17], [18, 17], [20, 17],
    [11, 18], [12, 18], [16, 18], [19, 18], [21, 18],
    [9, 19], [10, 19], [14, 19], [15, 19], [18, 19], [20, 19],
    [12, 20], [13, 20], [17, 20], [19, 20],
    [9, 21], [11, 21], [15, 21], [16, 21], [20, 21], [21, 21],
  ];

  return (
    <svg
      viewBox="0 0 23 23"
      className="h-48 w-48 sm:h-52 sm:w-52 text-zinc-900"
      shapeRendering="crispEdges"
      role="img"
      aria-label="QRIS Demo Code"
    >
      <rect width="23" height="23" fill="#FFFFFF" />
      {/* Top-Left Finder */}
      <rect x="1" y="1" width="7" height="7" fill="currentColor" />
      <rect x="2" y="2" width="5" height="5" fill="#FFFFFF" />
      <rect x="3" y="3" width="3" height="3" fill="currentColor" />
      {/* Top-Right Finder */}
      <rect x="15" y="1" width="7" height="7" fill="currentColor" />
      <rect x="16" y="2" width="5" height="5" fill="#FFFFFF" />
      <rect x="17" y="3" width="3" height="3" fill="currentColor" />
      {/* Bottom-Left Finder */}
      <rect x="1" y="15" width="7" height="7" fill="currentColor" />
      <rect x="2" y="16" width="5" height="5" fill="#FFFFFF" />
      <rect x="3" y="17" width="3" height="3" fill="currentColor" />
      {/* Data Modules */}
      {cells.map(([x, y]) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width="1"
          height="1"
          fill="currentColor"
        />
      ))}
    </svg>
  );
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
    tournamentDetails,
    loading,
    getPaymentStatus,
    submitPayment,
    registerPlayer,
  } = useRedigo();

  const [submittingPayment, setSubmittingPayment] = useState(false);

  const isEventMode = Boolean(eventId) && !registrationId;
  const parsedRegId = registrationId ? Number(registrationId) : null;
  const parsedEventId = eventId ? Number(eventId) : null;
  const currentUserId = session?.user_id ?? 0;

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

  const isTournament = targetEvent?.event_type === 'tournament';
  const targetTournament = useMemo(() => {
    if (!isTournament || !targetEvent) return undefined;
    return tournamentDetails.find((td) => td.event_id === targetEvent.event_id);
  }, [isTournament, targetEvent, tournamentDetails]);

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
    ? targetEvent.event_type === 'tournament' &&
      typeof targetEvent.registration_fee === 'number' &&
      targetEvent.registration_fee > 0
      ? targetEvent.registration_fee
      : Math.round((totalEventCost / targetEvent.max_participants) * 100) / 100
    : 0;

  const verifiedAmount = paymentStatusRow?.total_verified ?? 0;
  const pendingAmount = paymentStatusRow?.pending_amount ?? 0;
  const amountDue = paymentStatusRow?.amount_due ?? feePerPlayer;
  const remainingDue = paymentStatusRow
    ? paymentStatusRow.remaining_due
    : feePerPlayer;
  const uncoveredDue = Math.max(
    0,
    Math.round((amountDue - (verifiedAmount + pendingAmount)) * 100) / 100,
  );
  const isFullyVerified = Boolean(paymentStatusRow) && remainingDue <= 0;
  const isAllCoveredByPending =
    Boolean(paymentStatusRow) && remainingDue > 0 && uncoveredDue <= 0;

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('QRIS');

  const availablePaymentOptions = useMemo(
    () =>
      isTournament
        ? PAYMENT_OPTIONS.filter((opt) => opt.value !== 'Tunai')
        : PAYMENT_OPTIONS,
    [isTournament],
  );

  useEffect(() => {
    if (isTournament && selectedMethod === 'Tunai') {
      setSelectedMethod('QRIS');
    }
  }, [isTournament, selectedMethod]);
  const [amountInput, setAmountInput] = useState<string>(
    uncoveredDue > 0 ? String(uncoveredDue) : '0',
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionAccountNumber] = useState<string>(() =>
    generateDummyAccountNumber(),
  );
  const [copiedAccount, setCopiedAccount] = useState(false);

  const [pendingInstruction, setPendingInstruction] =
    useState<PendingInstruction | null>(null);
  const [submittedReceipt, setSubmittedReceipt] =
    useState<SubmittedReceipt | null>(() => locState?.submittedReceipt ?? null);

  useEffect(() => {
    if (locState?.submittedReceipt) {
      setSubmittedReceipt(locState.submittedReceipt);
      setPendingInstruction(null);
    }
  }, [locState?.submittedReceipt]);

  useEffect(() => {
    setAmountInput(uncoveredDue > 0 ? String(uncoveredDue) : '0');
  }, [uncoveredDue, parsedRegId, parsedEventId]);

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

  const parsedAmount = isTournament ? uncoveredDue : Number(amountInput);
  const isPayDisabled =
    submittingPayment ||
    !targetEvent ||
    isFullyVerified ||
    isAllCoveredByPending ||
    uncoveredDue <= 0 ||
    !Number.isFinite(parsedAmount) ||
    parsedAmount <= 0 ||
    parsedAmount > uncoveredDue;

  // Actually records payment with status 'pending' and moves to confirmation view
  const recordPaymentAndConfirm = async (
    amount: number,
    method: PaymentMethod,
  ) => {
    if (!session || !targetEvent || submittingPayment) return;

    setSubmittingPayment(true);
    setErrorMessage(null);

    const receipt: SubmittedReceipt = {
      amountPaid: amount,
      paymentMethod: method,
      submittedAt: new Date().toISOString(),
    };

    if (isEventMode) {
      const regRes = await registerPlayer(targetEvent.event_id);
      if (!regRes.ok || !regRes.data) {
        setSubmittingPayment(false);
        setPendingInstruction(null);
        setErrorMessage(regRes.error ?? 'Gagal mendaftar ke kegiatan.');
        return;
      }

      const payRes = await submitPayment(
        regRes.data.registration_id,
        amount,
        method,
      );
      setSubmittingPayment(false);
      if (!payRes.ok) {
        setPendingInstruction(null);
        setErrorMessage(
          payRes.error ?? 'Pendaftaran berhasil, tetapi pembayaran gagal.',
        );
        return;
      }

      setErrorMessage(null);
      setPendingInstruction(null);
      navigate(`/player/checkout/${regRes.data.registration_id}`, {
        replace: true,
        state: { submittedReceipt: receipt },
      });
      return;
    }

    if (!activeRegistration) {
      setSubmittingPayment(false);
      setPendingInstruction(null);
      setErrorMessage('Data pendaftaran tidak ditemukan.');
      return;
    }

    const payRes = await submitPayment(
      activeRegistration.registration_id,
      amount,
      method,
    );
    setSubmittingPayment(false);
    if (!payRes.ok) {
      setPendingInstruction(null);
      setErrorMessage(payRes.error ?? 'Gagal mencatat pembayaran.');
      return;
    }

    setErrorMessage(null);
    setPendingInstruction(null);
    setSubmittedReceipt(receipt);
  };

  const handleCheckoutSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!session || !targetEvent) return;

    if (isAllCoveredByPending) {
      setErrorMessage(
        'Seluruh tagihan sudah dikirim dan sedang menunggu verifikasi Host.',
      );
      return;
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }

    if (parsedAmount > uncoveredDue) {
      setErrorMessage(
        `Nominal melebihi sisa tagihan yang belum dibayarkan (${formatRupiah(uncoveredDue)}).`,
      );
      return;
    }

    setErrorMessage(null);

    // Tunai -> directly record pending payment & show waiting confirmation
    if (selectedMethod === 'Tunai') {
      void recordPaymentAndConfirm(parsedAmount, 'Tunai');
      return;
    }

    // QRIS or Transfer Bank -> show payment instructions step first
    setCopiedAccount(false);
    setPendingInstruction({
      amountPaid: parsedAmount,
      paymentMethod: selectedMethod,
      bankName: 'Bank BCA',
      accountNumber: sessionAccountNumber,
    });
  };

  const handleCopyAccount = async () => {
    if (!pendingInstruction) return;
    const rawDigits = pendingInstruction.accountNumber.replace(/\s+/g, '');
    try {
      await navigator.clipboard.writeText(rawDigits);
    } catch {
      // Clipboard fallback ignored silently
    }
    setCopiedAccount(true);
    window.setTimeout(() => setCopiedAccount(false), 2000);
  };

  const backTo = isEventMode ? '/player' : '/player/activities';
  const backLabel = isEventMode ? 'Kembali' : 'Kembali ke My Activities';

  if (loading && !targetEvent) {
    return (
      <CheckoutLayout backTo={backTo} backLabel={backLabel}>
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 flex flex-col gap-3">
          <p className="text-sm text-zinc-500">
            Memuat detail pendaftaran dan pembayaran dari server...
          </p>
        </section>
      </CheckoutLayout>
    );
  }

  if (!targetEvent) {
    return (
      <CheckoutLayout backTo={backTo} backLabel={backLabel}>
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 flex flex-col gap-4">
          <h1 className="font-display text-2xl font-bold text-zinc-900">
            Data Pendaftaran / Event Tidak Ditemukan
          </h1>
          <p className="text-sm text-zinc-500">
            Periksa kembali tautan checkout atau pilih kegiatan dari halaman My
            Activities.
          </p>
          <Link
            to="/player/activities"
            className="self-start inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-emerald-brand text-white text-sm font-semibold"
          >
            Kembali ke My Activities
          </Link>
        </section>
      </CheckoutLayout>
    );
  }

  return (
    <CheckoutLayout backTo={backTo} backLabel={backLabel}>
      {/* STEP 3: CONFIRMATION VIEW ("Menunggu Verifikasi Host") */}
      {submittedReceipt ? (
        <section className="w-full bg-[#F6F8F6] py-10 md:py-14 border-b border-zinc-200/80">
          <div className="max-w-2xl mx-auto px-4 sm:px-6 flex flex-col gap-6">
            <div className="rounded-xl bg-white border border-zinc-200/80 p-6 sm:p-8 flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <span className="h-11 w-11 rounded-full bg-[#EEF4F0] border border-[#C7DBCF] text-emerald-brand flex items-center justify-center">
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </span>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">
                  Pembayaran Menunggu Verifikasi
                </h1>
                <p className="text-sm text-zinc-600 leading-relaxed">
                  {submittedReceipt.paymentMethod === 'Tunai'
                    ? 'Permintaan pembayaran tunai kamu sudah tercatat. Silakan bayar langsung ke Host saat check-in di GOR agar status registrasi segera menjadi Confirmed.'
                    : 'Pembayaran kamu sudah tercatat dan akan segera dicek oleh Host. Status registrasi otomatis menjadi Confirmed setelah diverifikasi.'}
                </p>
              </div>

              <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80 text-sm">
                <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-zinc-500">Event &amp; Jadwal</span>
                  <div className="sm:text-right">
                    <p className="font-semibold text-zinc-900">
                      {targetEvent.title}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {eventScheduleMeta?.gorName} •{' '}
                      {formatDateWithDayId(eventScheduleMeta?.date ?? '')}
                      {eventScheduleMeta?.timeRange
                        ? ` (${eventScheduleMeta.timeRange})`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-zinc-500">Metode Pembayaran</span>
                  <span className="font-semibold text-zinc-900">
                    {submittedReceipt.paymentMethod}
                  </span>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-zinc-500">Nominal yang Dikirim</span>
                  <span className="font-display text-lg font-bold text-emerald-brand tabular-nums">
                    {formatRupiah(submittedReceipt.amountPaid)}
                  </span>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-zinc-500">Status</span>
                  <StatusBadge status="pending" />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link
                  to="/player/activities"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green transition-colors"
                >
                  <span>Lihat di My Activities</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/player/events"
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg border border-zinc-200 bg-white text-sm font-semibold text-zinc-700 hover:border-zinc-400 transition-colors"
                >
                  Cari Event Lain
                </Link>
              </div>

              {!isTournament && uncoveredDue > 0 && (
                <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                  <span>
                    Sisa tagihan belum dibayar:{' '}
                    <strong className="text-zinc-800 tabular-nums">
                      {formatRupiah(uncoveredDue)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubmittedReceipt(null)}
                    className="font-semibold text-emerald-brand hover:underline cursor-pointer"
                  >
                    Lakukan pembayaran lainnya
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      ) : pendingInstruction ? (
        /* STEP 2: PAYMENT INSTRUCTIONS SUB-VIEW (QRIS / TRANSFER BANK) */
        <section className="w-full bg-[#F6F8F6] py-8 md:py-12 border-b border-zinc-200/80">
          <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Instruction Panel */}
            <div className="lg:col-span-7 rounded-xl bg-white border border-zinc-200/80 p-6 sm:p-8 flex flex-col gap-6">
              {pendingInstruction.paymentMethod === 'QRIS' ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-brand">
                      Langkah Pembayaran • QRIS
                    </span>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">
                      Scan QRIS untuk Membayar
                    </h1>
                    <p className="text-sm text-zinc-500">
                      {targetEvent.title} • {eventScheduleMeta?.gorName}
                    </p>
                  </div>

                  <div className="py-4 border-y border-zinc-200/80 flex items-baseline justify-between gap-4">
                    <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                      Nominal Pembayaran
                    </span>
                    <span className="font-display text-2xl sm:text-3xl font-bold text-emerald-brand tabular-nums">
                      {formatRupiah(pendingInstruction.amountPaid)}
                    </span>
                  </div>

                  {/* Dummy QR Code Card */}
                  <div className="flex flex-col items-center gap-3 py-4">
                    <div className="p-4 rounded-xl bg-white border border-zinc-200/80">
                      <DummyQrisSvg />
                    </div>
                    <div className="text-center flex flex-col items-center gap-1">
                      <p className="text-xs font-semibold text-zinc-800">
                        REDIGO • GOR Platinum Malang
                      </p>
                      <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-500 text-[11px] font-medium">
                        QRIS Demo — hanya untuk simulasi
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                    <button
                      type="button"
                      disabled={submittingPayment}
                      onClick={() =>
                        void recordPaymentAndConfirm(
                          pendingInstruction.amountPaid,
                          'QRIS',
                        )
                      }
                      className="flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <span>
                        {submittingPayment ? 'Memproses...' : 'Saya Sudah Bayar'}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingInstruction(null)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 py-3 rounded-lg border border-zinc-200 bg-white text-sm font-semibold text-zinc-600 hover:border-zinc-400 hover:text-zinc-900 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Ganti Metode</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-brand">
                      Langkah Pembayaran • Transfer Bank
                    </span>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">
                      Instruksi Transfer Bank
                    </h1>
                    <p className="text-sm text-zinc-500">
                      {targetEvent.title} • {eventScheduleMeta?.gorName}
                    </p>
                  </div>

                  <div className="py-4 border-y border-zinc-200/80 flex items-baseline justify-between gap-4">
                    <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                      Nominal Transfer
                    </span>
                    <span className="font-display text-2xl sm:text-3xl font-bold text-emerald-brand tabular-nums">
                      {formatRupiah(pendingInstruction.amountPaid)}
                    </span>
                  </div>

                  {/* Dummy Bank Account Details */}
                  <div className="rounded-xl bg-[#F6F8F6] border border-zinc-200/80 px-5 divide-y divide-zinc-200/80 text-sm">
                    <div className="py-3.5 flex items-center justify-between gap-4">
                      <span className="text-zinc-500">Bank Tujuan</span>
                      <span className="font-semibold text-zinc-900">
                        {pendingInstruction.bankName}
                      </span>
                    </div>

                    <div className="py-3.5 flex items-center justify-between gap-4">
                      <span className="text-zinc-500">Nomor Rekening</span>
                      <div className="flex items-center gap-2.5">
                        <span className="font-display text-base font-bold text-zinc-900 tabular-nums tracking-wide">
                          {pendingInstruction.accountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyAccount}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:border-emerald-brand hover:text-emerald-brand transition-colors cursor-pointer"
                        >
                          {copiedAccount ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 text-emerald-brand"
                                aria-hidden="true"
                              />
                              <span className="text-emerald-brand">
                                Tersalin
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="py-3.5 flex items-center justify-between gap-4">
                      <span className="text-zinc-500">Atas Nama</span>
                      <span className="font-semibold text-zinc-900">
                        REDIGO Demo Account
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-500">
                    Rekening dummy — hanya untuk simulasi. Jangan melakukan
                    transfer uang asli ke nomor rekening di atas.
                  </p>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={submittingPayment}
                      onClick={() =>
                        void recordPaymentAndConfirm(
                          pendingInstruction.amountPaid,
                          'Transfer Bank',
                        )
                      }
                      className="flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <span>
                        {submittingPayment
                          ? 'Memproses...'
                          : 'Saya Sudah Transfer'}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingInstruction(null)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 py-3 rounded-lg border border-zinc-200 bg-white text-sm font-semibold text-zinc-600 hover:border-zinc-400 hover:text-zinc-900 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Ganti Metode</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Right: Compact Bill Summary */}
            <aside className="lg:col-span-5 rounded-xl bg-[#EEF4F0] border border-[#C7DBCF] p-6 flex flex-col gap-4">
              <h2 className="font-display text-base font-bold text-zinc-900">
                Ringkasan Tagihan
              </h2>

              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-zinc-900">
                  {targetEvent.title}
                </p>
                <p className="text-xs text-zinc-600">
                  {eventScheduleMeta?.gorName} • {eventScheduleMeta?.courtsLabel}
                </p>
                <p className="text-xs text-zinc-600">
                  {formatDateWithDayId(eventScheduleMeta?.date ?? '')}
                  {eventScheduleMeta?.timeRange
                    ? ` • ${eventScheduleMeta.timeRange}`
                    : ''}
                </p>
              </div>

              <div className="divide-y divide-[#C7DBCF]/70 border-y border-[#C7DBCF]/80 text-sm">
                <div className="py-2.5 flex justify-between text-zinc-600">
                  <span>Metode</span>
                  <span className="font-semibold text-zinc-900">
                    {pendingInstruction.paymentMethod}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between text-zinc-600">
                  <span>Total Tagihan</span>
                  <span className="font-semibold text-zinc-900 tabular-nums">
                    {formatRupiah(amountDue)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between text-zinc-800 font-semibold">
                  <span>Dibayar Sekarang</span>
                  <span className="text-emerald-brand tabular-nums">
                    {formatRupiah(pendingInstruction.amountPaid)}
                  </span>
                </div>
              </div>

              <p className="text-xs text-zinc-600 leading-relaxed">
                Setelah kamu klik konfirmasi, pembayaran akan masuk ke antrean
                verifikasi Host dengan status <strong>Pending</strong>.
              </p>
            </aside>
          </div>
        </section>
      ) : (
        /* STEP 1: PAYMENT METHOD & AMOUNT FORM */
        <>
          <section className="w-full bg-gradient-to-b from-[#EDF4F0]/90 to-[#F6F8F6] py-6 md:py-9 border-b border-zinc-200/80">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={targetEvent.event_type} size="sm" />
                {paymentStatusRow && (
                  <StatusBadge status={paymentStatusRow.payment_state} size="sm" />
                )}
              </div>
              <h1 className="font-display text-2xl md:text-4xl font-bold text-zinc-900 tracking-tight">
                Registration &amp; Payment
              </h1>
              <p className="text-sm md:text-base text-zinc-500">
                Selesaikan{' '}
                {isTournament ? 'biaya pendaftaran' : 'bagian biaya peserta'}{' '}
                untuk{' '}
                <strong className="text-zinc-900">{targetEvent.title}</strong> di{' '}
                {eventScheduleMeta?.gorName}.
              </p>
            </div>
          </section>

          <section className="w-full bg-white py-8 md:py-12 border-b border-zinc-200/80">
            <form
              onSubmit={handleCheckoutSubmit}
              className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start"
            >
              <div className="lg:col-span-7 flex flex-col gap-6">
                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 px-4 py-3.5 rounded-lg bg-rose-50 text-rose-700 text-xs sm:text-sm font-medium"
                  >
                    <AlertCircle
                      className="h-4 w-4 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {isAllCoveredByPending && (
                  <div
                    role="status"
                    className="flex items-start gap-3 px-4 py-4 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs sm:text-sm"
                  >
                    <Clock
                      className="h-4 w-4 shrink-0 mt-0.5 text-amber-700"
                      aria-hidden="true"
                    />
                    <div className="flex flex-col gap-1">
                      <p className="font-semibold">
                        Seluruh tagihan sudah menunggu verifikasi Host
                      </p>
                      <p className="text-amber-800/90">
                        Total pembayaran terverifikasi dan pending sudah menutupi
                        tagihan ({formatRupiah(amountDue)}). Kamu tidak perlu
                        mengirim pembayaran ulang.
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <h2 className="font-display text-xl md:text-2xl font-bold text-zinc-900">
                    Select Payment Method
                  </h2>
                  <p className="text-sm text-zinc-500 mt-1">
                    Pilih metode pembayaran sesuai ketentuan REDIGO. Pembayaran
                    baru berstatus <strong>pending</strong> hingga diverifikasi
                    Host.
                  </p>
                </div>

                <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80">
                  {availablePaymentOptions.map((option) => {
                    const isSelected = selectedMethod === option.value;
                    const Icon = option.icon;
                    return (
                      <label
                        key={option.value}
                        className={`py-4 md:py-5 px-3 md:px-4 border-l-4 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-emerald-brand bg-[#EEF4F0]/70'
                            : 'border-transparent hover:bg-zinc-50'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 md:gap-4">
                          <input
                            type="radio"
                            name="payment_method"
                            value={option.value}
                            checked={isSelected}
                            disabled={isFullyVerified || isAllCoveredByPending}
                            onChange={() => setSelectedMethod(option.value)}
                            className="h-4 w-4 accent-emerald-brand cursor-pointer"
                          />
                          <span
                            className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-emerald-brand text-white'
                                : 'bg-zinc-100 text-zinc-700'
                            }`}
                            aria-hidden="true"
                          >
                            <Icon className="h-5 w-5" />
                          </span>
                          <div>
                            <p className="text-sm md:text-base font-semibold text-zinc-900">
                              {option.title}
                            </p>
                            <p className="text-xs md:text-sm text-zinc-500">
                              {option.description}
                            </p>
                          </div>
                        </div>

                        {option.tag && (
                          <span className="text-xs font-medium text-zinc-500 shrink-0">
                            {option.tag}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>

                {isTournament ? (
                  <div className="pt-2 flex flex-col gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-600">
                      Biaya Pendaftaran (Flat)
                    </span>
                    <div className="flex items-baseline justify-between border-b border-zinc-200 pb-2.5">
                      <span className="font-display text-2xl font-bold text-zinc-900 tabular-nums">
                        {formatRupiah(uncoveredDue > 0 ? uncoveredDue : amountDue)}
                      </span>
                      <span className="text-xs font-medium text-emerald-brand">
                        Pembayaran Penuh
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500">
                      {isFullyVerified
                        ? 'Biaya pendaftaran turnamen ini sudah terverifikasi lunas.'
                        : isAllCoveredByPending
                          ? 'Menunggu Host memverifikasi pembayaran pending kamu.'
                          : 'Turnamen menggunakan biaya pendaftaran tetap per peserta (tanpa cicilan).'}
                    </p>
                  </div>
                ) : (
                  <div className="pt-2 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="payment-amount"
                        className="text-xs font-semibold uppercase tracking-wider text-zinc-600"
                      >
                        Nominal Pembayaran (Cicilan / Penuh)
                      </label>
                      {uncoveredDue > 0 && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setAmountInput(
                                String(Math.round(uncoveredDue / 2)),
                              )
                            }
                            className="px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 text-xs font-semibold hover:bg-zinc-200 transition-colors cursor-pointer"
                          >
                            Cicil 50% (
                            {formatRupiah(Math.round(uncoveredDue / 2))})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAmountInput(String(uncoveredDue))}
                            className="px-2.5 py-1 rounded-full bg-[#EEF4F0] text-emerald-brand text-xs font-semibold hover:bg-[#DFECE4] transition-colors cursor-pointer"
                          >
                            Bayar Penuh ({formatRupiah(uncoveredDue)})
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 border-b border-zinc-300 focus-within:border-emerald-brand pb-2">
                      <span className="text-base font-semibold text-zinc-500">
                        Rp
                      </span>
                      <input
                        id="payment-amount"
                        type="number"
                        min={1}
                        max={uncoveredDue > 0 ? uncoveredDue : undefined}
                        step="any"
                        disabled={isFullyVerified || isAllCoveredByPending}
                        value={amountInput}
                        onChange={(e) => {
                          setAmountInput(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        className="w-full bg-transparent border-0 p-0 focus:outline-none focus:ring-0 text-lg font-bold text-zinc-900 tabular-nums disabled:opacity-50"
                      />
                    </div>
                    <p className="text-xs text-zinc-500">
                      {isFullyVerified
                        ? 'Seluruh tagihan untuk pendaftaran ini sudah terverifikasi lunas.'
                        : isAllCoveredByPending
                          ? 'Menunggu Host memverifikasi pembayaran pending kamu.'
                          : `Rentang valid: lebih dari Rp 0 hingga maksimal ${formatRupiah(uncoveredDue)}.`}
                    </p>
                  </div>
                )}
              </div>

              <aside className="lg:col-span-5 rounded-xl bg-[#EEF4F0] border border-[#C7DBCF] p-6 flex flex-col gap-5 lg:sticky lg:top-24">
                <h2 className="font-display text-xl font-bold text-zinc-900">
                  Registration Summary
                </h2>

                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <StatusBadge status={targetEvent.event_type} size="sm" />
                    <StatusBadge status={targetEvent.status} size="sm" />
                  </div>
                  <p className="text-base font-semibold text-zinc-900">
                    {targetEvent.title}
                  </p>
                  <p className="text-xs sm:text-sm text-zinc-600">
                    {eventScheduleMeta?.gorName} • {eventScheduleMeta?.courtsLabel}
                  </p>
                  <p className="text-xs sm:text-sm text-zinc-600">
                    {formatDateWithDayId(eventScheduleMeta?.date ?? '')}
                    {eventScheduleMeta?.timeRange
                      ? ` • ${eventScheduleMeta.timeRange}`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 py-4 border-y border-[#C7DBCF]/80 text-sm">
                  {isTournament ? (
                    <>
                      <div className="flex justify-between text-zinc-600">
                        <span>Biaya Pendaftaran (Flat)</span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {formatRupiah(feePerPlayer)}
                        </span>
                      </div>
                      {targetTournament?.prize_pool && (
                        <div className="flex justify-between text-zinc-600">
                          <span>Prize Pool</span>
                          <span className="font-semibold text-emerald-brand tabular-nums">
                            {formatRupiah(targetTournament.prize_pool)}
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between text-zinc-600">
                        <span>Biaya Lapangan</span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {formatRupiah(targetEvent.court_fee)}
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-600">
                        <span>Biaya Kok (Shuttlecock)</span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {formatRupiah(targetEvent.shuttlecock_fee)}
                        </span>
                      </div>
                      {targetEvent.other_fee > 0 && (
                        <div className="flex justify-between text-zinc-600">
                          <span>Biaya Lainnya</span>
                          <span className="font-semibold text-zinc-900 tabular-nums">
                            {formatRupiah(targetEvent.other_fee)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-zinc-600 pt-2 border-t border-[#C7DBCF]/60">
                        <span>
                          Split-Bill ({targetEvent.max_participants} kuota
                          peserta)
                        </span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {formatRupiah(feePerPlayer)} / peserta
                        </span>
                      </div>
                    </>
                  )}

                  {paymentStatusRow && (
                    <>
                      <div className="flex justify-between text-zinc-600">
                        <span>Sudah Terverifikasi</span>
                        <span className="font-semibold text-emerald-brand tabular-nums">
                          {formatRupiah(verifiedAmount)}
                        </span>
                      </div>
                      {pendingAmount > 0 && (
                        <div className="flex justify-between text-amber-800">
                          <span>Menunggu Verifikasi (Pending)</span>
                          <span className="font-semibold tabular-nums">
                            {formatRupiah(pendingAmount)}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-zinc-800">
                    Sisa Belum Dibayar
                  </span>
                  <span className="font-display text-2xl md:text-3xl font-bold text-emerald-brand tabular-nums">
                    {formatRupiah(uncoveredDue)}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={isPayDisabled}
                  className="hidden md:inline-flex w-full items-center justify-center min-h-[46px] px-6 py-3 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {isFullyVerified
                    ? 'Sudah Lunas'
                    : isAllCoveredByPending
                      ? 'Menunggu Verifikasi Host'
                      : `Pay ${formatRupiah(Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : uncoveredDue)}`}
                </button>
              </aside>
            </form>
          </section>
        </>
      )}

      {/* Mobile Sticky Bottom Pay CTA (only on Step 1 Form) */}
      {!submittedReceipt && !pendingInstruction && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-zinc-200/80 p-4">
          <button
            type="button"
            disabled={isPayDisabled}
            onClick={() => handleCheckoutSubmit()}
            className="w-full inline-flex items-center justify-center min-h-[48px] px-5 py-2.5 rounded-lg bg-emerald-brand text-white text-sm font-semibold hover:bg-primary-green disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {isFullyVerified
              ? 'Sudah Lunas'
              : isAllCoveredByPending
                ? 'Menunggu Verifikasi Host'
                : `Pay ${formatRupiah(Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : uncoveredDue)}`}
          </button>
        </div>
      )}
    </CheckoutLayout>
  );
}
