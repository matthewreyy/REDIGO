import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  MOCK_COST_SPLITS,
  MOCK_COURTS,
  MOCK_COURT_SCHEDULES,
  MOCK_EVENTS,
  MOCK_GORS,
  MOCK_LEVEL_RATINGS,
  MOCK_PAYMENTS,
  MOCK_REGISTRATIONS,
  MOCK_ROLES,
  MOCK_SPARRING_DETAILS,
  MOCK_TOURNAMENT_DETAILS,
  MOCK_USERS,
  MOCK_USER_ROLES,
} from '../data/mock';
import type {
  ActionResult,
  CostSplit,
  Court,
  CourtPayload,
  CourtSchedule,
  CourtSchedulePayload,
  CourtScheduleStatus,
  CourtUsageHistoryView,
  CreateEventPayload,
  EventCostRecapView,
  EventListingView,
  EventQuotaView,
  EventStatus,
  Gor,
  LevelRating,
  Payment,
  PaymentMethod,
  PaymentStatusView,
  PlayerRatingSummaryView,
  RedigoEvent,
  Registration,
  Role,
  RoleName,
  SparringDetail,
  SuggestedLevel,
  TournamentDetail,
  User,
  UserRole,
} from '../types/redigo';

const STORE_STORAGE_KEY = 'redigo_mock_db_v4';

interface RedigoStoreState {
  users: User[];
  roles: Role[];
  userRoles: UserRole[];
  gors: Gor[];
  courts: Court[];
  events: RedigoEvent[];
  courtSchedules: CourtSchedule[];
  sparringDetails: SparringDetail[];
  tournamentDetails: TournamentDetail[];
  registrations: Registration[];
  costSplits: CostSplit[];
  payments: Payment[];
  levelRatings: LevelRating[];
}

function getInitialSeedState(): RedigoStoreState {
  return {
    users: MOCK_USERS,
    roles: MOCK_ROLES,
    userRoles: MOCK_USER_ROLES,
    gors: MOCK_GORS,
    courts: MOCK_COURTS,
    events: MOCK_EVENTS,
    courtSchedules: MOCK_COURT_SCHEDULES,
    sparringDetails: MOCK_SPARRING_DETAILS,
    tournamentDetails: MOCK_TOURNAMENT_DETAILS,
    registrations: MOCK_REGISTRATIONS,
    costSplits: MOCK_COST_SPLITS,
    payments: MOCK_PAYMENTS,
    levelRatings: MOCK_LEVEL_RATINGS,
  };
}

function loadStoreState(): RedigoStoreState {
  try {
    const raw = window.localStorage.getItem(STORE_STORAGE_KEY);
    if (!raw) return getInitialSeedState();
    const parsed = JSON.parse(raw) as Partial<RedigoStoreState>;
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.events)) {
      return getInitialSeedState();
    }
    return {
      ...getInitialSeedState(),
      ...parsed,
    };
  } catch {
    return getInitialSeedState();
  }
}

interface RedigoContextValue extends RedigoStoreState {
  // Dynamic SQL View Selectors
  getEventQuota: () => EventQuotaView[];
  getPaymentStatus: () => PaymentStatusView[];
  getEventCostRecap: () => EventCostRecapView[];
  getPlayerRatingSummary: () => PlayerRatingSummaryView[];
  getEventListing: () => EventListingView[];
  getCourtUsageHistory: (gorId?: number) => CourtUsageHistoryView[];
  // Simulated SQL Stored Procedure Actions
  submitPayment: (
    registrationId: number,
    amountPaid: number,
    paymentMethod: PaymentMethod,
  ) => ActionResult<Payment>;
  addRating: (
    raterId: number,
    ratedUserId: number,
    eventId: number,
    skillScore: number,
    sportsmanshipScore: number,
    notes?: string,
  ) => ActionResult<LevelRating>;
  registerPlayer: (
    eventId: number,
    playerId: number,
  ) => ActionResult<Registration>;
  verifyPayment: (
    paymentId: number,
    status: 'verified' | 'rejected',
  ) => ActionResult<Payment>;
  createEvent: (payload: CreateEventPayload) => ActionResult<RedigoEvent>;
  updateEventStatus: (
    eventId: number,
    status: EventStatus,
  ) => ActionResult<RedigoEvent>;
  addCourt: (payload: CourtPayload) => ActionResult<Court>;
  updateCourt: (
    courtId: number,
    payload: Omit<CourtPayload, 'gor_id'>,
  ) => ActionResult<Court>;
  addCourtSchedule: (
    payload: CourtSchedulePayload,
  ) => ActionResult<CourtSchedule>;
  updateScheduleStatus: (
    scheduleId: number,
    status: CourtScheduleStatus,
  ) => ActionResult<CourtSchedule>;
  toggleUserRole: (
    userId: number,
    roleName: RoleName,
    actorUserId?: number,
  ) => ActionResult<RoleName[]>;
  setUserRoles: (
    userId: number,
    nextRoles: RoleName[],
    actorUserId?: number,
  ) => ActionResult<RoleName[]>;
  updateUserProfile: (
    userId: number,
    payload: { name: string; phone_number: string },
  ) => ActionResult<User>;
  registerAccount: (payload: {
    name: string;
    email: string;
    password: string;
    phone_number?: string;
  }) => ActionResult<User>;
  resetDemoData: () => void;
}

const RedigoContext = createContext<RedigoContextValue | null>(null);

export function RedigoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RedigoStoreState>(() => loadStoreState());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, [state]);

  // v_event_quota
  const getEventQuota = useCallback((): EventQuotaView[] => {
    return state.events.map((ev) => {
      const totalRegistered = state.registrations.filter(
        (r) => r.event_id === ev.event_id && r.registration_status !== 'cancelled',
      ).length;
      return {
        event_id: ev.event_id,
        title: ev.title,
        event_type: ev.event_type,
        max_participants: ev.max_participants,
        total_registered: totalRegistered,
        remaining_quota: ev.max_participants - totalRegistered,
      };
    });
  }, [state.events, state.registrations]);

  // v_payment_status
  const getPaymentStatus = useCallback((): PaymentStatusView[] => {
    const activeRegs = state.registrations.filter(
      (r) => r.registration_status !== 'cancelled',
    );

    const rows: PaymentStatusView[] = [];
    for (const reg of activeRegs) {
      const ev = state.events.find((e) => e.event_id === reg.event_id);
      const user = state.users.find((u) => u.user_id === reg.player_id);
      const split = state.costSplits.find(
        (s) => s.registration_id === reg.registration_id,
      );
      if (!ev || !user || !split) continue;

      const regPayments = state.payments.filter(
        (p) => p.registration_id === reg.registration_id,
      );
      const totalVerified = regPayments
        .filter((p) => p.payment_status === 'verified')
        .reduce((sum, p) => sum + p.amount_paid, 0);
      const pendingAmount = regPayments
        .filter((p) => p.payment_status === 'pending')
        .reduce((sum, p) => sum + p.amount_paid, 0);
      const remainingDue = Math.max(0, split.amount_due - totalVerified);

      rows.push({
        registration_id: reg.registration_id,
        event_id: ev.event_id,
        player_id: user.user_id,
        title: ev.title,
        player_name: user.name,
        amount_due: split.amount_due,
        total_verified: totalVerified,
        pending_amount: pendingAmount,
        remaining_due: remainingDue,
        payment_state: totalVerified >= split.amount_due ? 'Lunas' : 'Belum lunas',
      });
    }
    return rows;
  }, [state.costSplits, state.events, state.payments, state.registrations, state.users]);

  // v_event_cost_recap
  const getEventCostRecap = useCallback((): EventCostRecapView[] => {
    const paymentStatuses = getPaymentStatus();
    return state.events.map((ev) => {
      const evRows = paymentStatuses.filter((ps) => ps.event_id === ev.event_id);
      const totalCost =
        ev.event_type === 'tournament' &&
        typeof ev.registration_fee === 'number' &&
        ev.registration_fee > 0
          ? ev.registration_fee * ev.max_participants
          : ev.court_fee + ev.shuttlecock_fee + ev.other_fee;
      return {
        event_id: ev.event_id,
        title: ev.title,
        total_cost: totalCost,
        total_participants: evRows.length,
        total_billed: evRows.reduce((s, r) => s + r.amount_due, 0),
        total_collected: evRows.reduce((s, r) => s + r.total_verified, 0),
        total_outstanding: evRows.reduce((s, r) => s + r.remaining_due, 0),
      };
    });
  }, [getPaymentStatus, state.events]);

  // v_player_rating_summary
  const getPlayerRatingSummary = useCallback((): PlayerRatingSummaryView[] => {
    const grouped = new Map<number, LevelRating[]>();
    for (const lr of state.levelRatings) {
      const list = grouped.get(lr.rated_user_id) ?? [];
      list.push(lr);
      grouped.set(lr.rated_user_id, list);
    }

    const result: PlayerRatingSummaryView[] = [];
    for (const [userId, ratings] of grouped.entries()) {
      const user = state.users.find((u) => u.user_id === userId);
      if (!user || ratings.length === 0) continue;

      const avgSkillRaw =
        ratings.reduce((sum, r) => sum + r.skill_score, 0) / ratings.length;
      const avgSportRaw =
        ratings.reduce((sum, r) => sum + r.sportsmanship_score, 0) /
        ratings.length;

      let suggestedLevel: SuggestedLevel = 'Advanced';
      if (avgSkillRaw < 2.5) suggestedLevel = 'Beginner';
      else if (avgSkillRaw < 4) suggestedLevel = 'Intermediate';

      result.push({
        user_id: user.user_id,
        name: user.name,
        total_ratings: ratings.length,
        avg_skill: Math.round(avgSkillRaw * 100) / 100,
        avg_sportsmanship: Math.round(avgSportRaw * 100) / 100,
        suggested_level: suggestedLevel,
      });
    }
    return result.sort((a, b) => b.avg_skill - a.avg_skill);
  }, [state.levelRatings, state.users]);

  // v_event_listing
  const getEventListing = useCallback((): EventListingView[] => {
    const quotas = getEventQuota();
    const listings: EventListingView[] = [];

    for (const ev of state.events) {
      if (ev.status !== 'open') continue;
      const gor = state.gors.find((g) => g.gor_id === ev.gor_id);
      const schedules = state.courtSchedules.filter(
        (cs) => cs.event_id === ev.event_id,
      );
      const quota = quotas.find((q) => q.event_id === ev.event_id);
      if (!gor || schedules.length === 0 || !quota) continue;

      const sparring = state.sparringDetails.find(
        (sd) => sd.event_id === ev.event_id,
      );
      const dates = schedules.map((s) => s.date).sort();
      const startTimes = schedules.map((s) => s.start_time).sort();
      const endTimes = schedules.map((s) => s.end_time).sort();
      const totalCost = ev.court_fee + ev.shuttlecock_fee + ev.other_fee;
      const feePerPlayer =
        ev.event_type === 'tournament' &&
        typeof ev.registration_fee === 'number' &&
        ev.registration_fee > 0
          ? ev.registration_fee
          : Math.round((totalCost / ev.max_participants) * 100) / 100;

      listings.push({
        event_id: ev.event_id,
        title: ev.title,
        event_type: ev.event_type,
        gor_name: gor.gor_name,
        city: gor.city,
        event_date: dates[0],
        start_time: startTimes[0],
        end_time: endTimes[endTimes.length - 1],
        target_skill_level: sparring?.target_skill_level ?? null,
        remaining_quota: quota.remaining_quota,
        fee_per_player: feePerPlayer,
      });
    }
    return listings;
  }, [
    getEventQuota,
    state.courtSchedules,
    state.events,
    state.gors,
    state.sparringDetails,
  ]);

  // v_court_usage_history
  const getCourtUsageHistory = useCallback(
    (gorId?: number): CourtUsageHistoryView[] => {
      const rows: CourtUsageHistoryView[] = [];
      for (const cs of state.courtSchedules) {
        const court = state.courts.find((c) => c.court_id === cs.court_id);
        if (!court) continue;
        if (gorId !== undefined && court.gor_id !== gorId) continue;
        const gor = state.gors.find((g) => g.gor_id === court.gor_id);
        if (!gor) continue;
        const ev = cs.event_id
          ? state.events.find((e) => e.event_id === cs.event_id)
          : undefined;

        rows.push({
          schedule_id: cs.schedule_id,
          gor_id: gor.gor_id,
          gor_name: gor.gor_name,
          court_id: court.court_id,
          court_number: court.court_number,
          date: cs.date,
          start_time: cs.start_time,
          end_time: cs.end_time,
          status: cs.status,
          event_id: ev?.event_id ?? null,
          event_title: ev?.title ?? null,
          event_type: ev?.event_type ?? null,
        });
      }
      return rows.sort(
        (a, b) =>
          a.gor_id - b.gor_id ||
          a.date.localeCompare(b.date) ||
          a.start_time.localeCompare(b.start_time) ||
          a.court_number.localeCompare(b.court_number),
      );
    },
    [state.courtSchedules, state.courts, state.events, state.gors],
  );

  // Simulated payment submission (inserts into payments with status 'pending')
  const submitPayment = useCallback(
    (
      registrationId: number,
      amountPaid: number,
      paymentMethod: PaymentMethod,
    ): ActionResult<Payment> => {
      const reg = state.registrations.find(
        (r) =>
          r.registration_id === registrationId &&
          r.registration_status !== 'cancelled',
      );
      if (!reg) {
        return { ok: false, error: 'Pendaftaran aktif tidak ditemukan.' };
      }

      const split = state.costSplits.find(
        (s) => s.registration_id === registrationId,
      );
      if (!split) {
        return { ok: false, error: 'Tagihan split-bill tidak ditemukan.' };
      }

      if (!Number.isFinite(amountPaid) || amountPaid <= 0) {
        return { ok: false, error: 'Nominal pembayaran harus lebih dari Rp 0.' };
      }

      const totalVerified = state.payments
        .filter(
          (p) =>
            p.registration_id === registrationId &&
            p.payment_status === 'verified',
        )
        .reduce((sum, p) => sum + p.amount_paid, 0);
      const remainingDue = Math.max(0, split.amount_due - totalVerified);

      if (remainingDue <= 0) {
        return { ok: false, error: 'Tagihan untuk kegiatan ini sudah lunas.' };
      }

      if (amountPaid > remainingDue) {
        return {
          ok: false,
          error: `Nominal pembayaran melebihi sisa tagihan (maksimal Rp ${remainingDue.toLocaleString('id-ID')}).`,
        };
      }

      const nextId =
        state.payments.reduce((max, p) => Math.max(max, p.payment_id), 0) + 1;
      const newPayment: Payment = {
        payment_id: nextId,
        registration_id: registrationId,
        amount_paid: Math.round(amountPaid * 100) / 100,
        payment_method: paymentMethod,
        payment_status: 'pending',
        payment_date: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        payments: [...prev.payments, newPayment],
      }));

      return { ok: true, data: newPayment };
    },
    [state.costSplits, state.payments, state.registrations],
  );

  // sp_add_rating
  const addRating = useCallback(
    (
      raterId: number,
      ratedUserId: number,
      eventId: number,
      skillScore: number,
      sportsmanshipScore: number,
      notes?: string,
    ): ActionResult<LevelRating> => {
      if (raterId === ratedUserId) {
        return { ok: false, error: 'Tidak boleh menilai diri sendiri.' };
      }

      const isSkillValid =
        Number.isInteger(skillScore) && skillScore >= 1 && skillScore <= 5;
      const isSportValid =
        Number.isInteger(sportsmanshipScore) &&
        sportsmanshipScore >= 1 &&
        sportsmanshipScore <= 5;
      if (!isSkillValid || !isSportValid) {
        return {
          ok: false,
          error: 'Skor skill dan sportivitas harus bilangan bulat 1 sampai 5.',
        };
      }

      const ev = state.events.find(
        (e) => e.event_id === eventId && e.status === 'completed',
      );
      if (!ev) {
        return {
          ok: false,
          error: 'Rating hanya untuk kegiatan yang sudah selesai.',
        };
      }

      const activeParticipantIds = new Set(
        state.registrations
          .filter(
            (r) => r.event_id === eventId && r.registration_status !== 'cancelled',
          )
          .map((r) => r.player_id),
      );
      if (
        !activeParticipantIds.has(raterId) ||
        !activeParticipantIds.has(ratedUserId)
      ) {
        return {
          ok: false,
          error: 'Penilai dan yang dinilai harus peserta kegiatan yang sama.',
        };
      }

      const alreadyRated = state.levelRatings.some(
        (lr) =>
          lr.rater_id === raterId &&
          lr.rated_user_id === ratedUserId &&
          lr.event_id === eventId,
      );
      if (alreadyRated) {
        return {
          ok: false,
          error: 'Anda sudah menilai pemain ini pada kegiatan tersebut.',
        };
      }

      const nextId =
        state.levelRatings.reduce((max, r) => Math.max(max, r.rating_id), 0) +
        1;
      const newRating: LevelRating = {
        rating_id: nextId,
        rater_id: raterId,
        rated_user_id: ratedUserId,
        event_id: eventId,
        skill_score: skillScore,
        sportsmanship_score: sportsmanshipScore,
        notes: notes?.trim() ? notes.trim() : null,
        created_at: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        levelRatings: [...prev.levelRatings, newRating],
      }));

      return { ok: true, data: newRating };
    },
    [state.events, state.levelRatings, state.registrations],
  );

  // sp_register_player
  const registerPlayer = useCallback(
    (eventId: number, playerId: number): ActionResult<Registration> => {
      const ev = state.events.find((e) => e.event_id === eventId);
      if (!ev || ev.status !== 'open') {
        return {
          ok: false,
          error: 'Kegiatan tidak dibuka untuk pendaftaran.',
        };
      }

      const activeRegs = state.registrations.filter(
        (r) => r.event_id === eventId && r.registration_status !== 'cancelled',
      );
      if (activeRegs.length >= ev.max_participants) {
        return { ok: false, error: 'Kuota peserta sudah penuh.' };
      }

      const existing = activeRegs.find((r) => r.player_id === playerId);
      if (existing) {
        return {
          ok: false,
          error: 'Anda sudah terdaftar aktif pada kegiatan ini.',
        };
      }

      const now = new Date().toISOString();
      const nextRegId =
        state.registrations.reduce(
          (max, r) => Math.max(max, r.registration_id),
          0,
        ) + 1;
      const nextSplitId =
        state.costSplits.reduce((max, s) => Math.max(max, s.split_id), 0) + 1;

      const totalCost = ev.court_fee + ev.shuttlecock_fee + ev.other_fee;
      const amountDue =
        ev.event_type === 'tournament' &&
        typeof ev.registration_fee === 'number' &&
        ev.registration_fee > 0
          ? ev.registration_fee
          : Math.round((totalCost / ev.max_participants) * 100) / 100;

      const newReg: Registration = {
        registration_id: nextRegId,
        event_id: eventId,
        player_id: playerId,
        registration_date: now,
        registration_status: 'registered',
      };
      const newSplit: CostSplit = {
        split_id: nextSplitId,
        registration_id: nextRegId,
        amount_due: amountDue,
        created_at: now,
      };
      const willBeFull = activeRegs.length + 1 >= ev.max_participants;

      setState((prev) => ({
        ...prev,
        registrations: [...prev.registrations, newReg],
        costSplits: [...prev.costSplits, newSplit],
        events: willBeFull
          ? prev.events.map((item) =>
              item.event_id === eventId ? { ...item, status: 'full' } : item,
            )
          : prev.events,
      }));

      return { ok: true, data: newReg };
    },
    [state.costSplits, state.events, state.registrations],
  );

  // sp_verify_payment
  const verifyPayment = useCallback(
    (
      paymentId: number,
      status: 'verified' | 'rejected',
    ): ActionResult<Payment> => {
      const target = state.payments.find(
        (p) => p.payment_id === paymentId && p.payment_status === 'pending',
      );
      if (!target) {
        return {
          ok: false,
          error: 'Pembayaran tidak ditemukan atau sudah diproses.',
        };
      }

      const split = state.costSplits.find(
        (s) => s.registration_id === target.registration_id,
      );
      if (!split) {
        return { ok: false, error: 'Data tagihan peserta tidak ditemukan.' };
      }

      if (status === 'verified') {
        const currentVerified = state.payments
          .filter(
            (p) =>
              p.registration_id === target.registration_id &&
              p.payment_status === 'verified',
          )
          .reduce((sum, p) => sum + p.amount_paid, 0);

        if (currentVerified + target.amount_paid > split.amount_due) {
          return {
            ok: false,
            error: 'Total pembayaran terverifikasi melebihi tagihan peserta.',
          };
        }

        const isFullyPaid =
          currentVerified + target.amount_paid >= split.amount_due;
        const updatedPayment: Payment = {
          ...target,
          payment_status: 'verified',
        };

        setState((prev) => ({
          ...prev,
          payments: prev.payments.map((p) =>
            p.payment_id === paymentId ? updatedPayment : p,
          ),
          registrations: isFullyPaid
            ? prev.registrations.map((r) =>
                r.registration_id === target.registration_id &&
                r.registration_status === 'registered'
                  ? { ...r, registration_status: 'confirmed' }
                  : r,
              )
            : prev.registrations,
        }));

        return { ok: true, data: updatedPayment };
      }

      const rejectedPayment: Payment = {
        ...target,
        payment_status: 'rejected',
      };
      setState((prev) => ({
        ...prev,
        payments: prev.payments.map((p) =>
          p.payment_id === paymentId ? rejectedPayment : p,
        ),
      }));
      return { ok: true, data: rejectedPayment };
    },
    [state.costSplits, state.payments],
  );

  // sp_create_sparring_event / sp_create_tournament_event + trg_slot_no_overlap
  const createEvent = useCallback(
    (payload: CreateEventPayload): ActionResult<RedigoEvent> => {
      const roleIds = state.userRoles
        .filter((ur) => ur.user_id === payload.host_id)
        .map((ur) => ur.role_id);
      const isHostOrAdmin = state.roles.some(
        (r) =>
          roleIds.includes(r.role_id) &&
          (r.role_name === 'host' || r.role_name === 'admin'),
      );
      if (!isHostOrAdmin) {
        return {
          ok: false,
          error: 'Hanya pengguna dengan peran Host atau Admin yang dapat membuat event.',
        };
      }

      if (!payload.title.trim()) {
        return { ok: false, error: 'Judul event wajib diisi.' };
      }
      if (!payload.date || !payload.start_time || !payload.end_time) {
        return { ok: false, error: 'Tanggal dan jam pelaksanaan wajib diisi.' };
      }
      if (payload.end_time <= payload.start_time) {
        return {
          ok: false,
          error: 'Jam selesai harus lebih besar daripada jam mulai.',
        };
      }
      if (
        !Number.isInteger(payload.max_participants) ||
        payload.max_participants <= 0
      ) {
        return {
          ok: false,
          error: 'Maksimal peserta harus bilangan bulat lebih dari 0.',
        };
      }
      if (
        payload.court_fee < 0 ||
        payload.shuttlecock_fee < 0 ||
        payload.other_fee < 0
      ) {
        return { ok: false, error: 'Komponen biaya tidak boleh bernilai negatif.' };
      }

      const court = state.courts.find((c) => c.court_id === payload.court_id);
      if (!court || court.gor_id !== payload.gor_id) {
        return { ok: false, error: 'Lapangan tidak valid untuk GOR yang dipilih.' };
      }

      // Check overlapping court schedules (trg_slot_no_overlap)
      const overlappingSlots = state.courtSchedules.filter(
        (cs) =>
          cs.court_id === payload.court_id &&
          cs.date === payload.date &&
          cs.start_time < payload.end_time &&
          payload.start_time < cs.end_time,
      );

      const exactAvailableSlot =
        overlappingSlots.length === 1 &&
        overlappingSlots[0].status === 'available' &&
        overlappingSlots[0].start_time === payload.start_time &&
        overlappingSlots[0].end_time === payload.end_time
          ? overlappingSlots[0]
          : null;

      if (overlappingSlots.length > 0 && !exactAvailableSlot) {
        const conflict = overlappingSlots[0];
        return {
          ok: false,
          error: `Jadwal Lapangan ${court.court_number} pada ${payload.date} (${conflict.start_time}–${conflict.end_time}) bentrok dengan slot ${conflict.status}. Pilih jam atau lapangan lain.`,
        };
      }

      const now = new Date().toISOString();
      const nextEventId =
        state.events.reduce((max, e) => Math.max(max, e.event_id), 0) + 1;

      const newEvent: RedigoEvent = {
        event_id: nextEventId,
        host_id: payload.host_id,
        gor_id: payload.gor_id,
        title: payload.title.trim(),
        event_type: payload.event_type,
        description:
          payload.description.trim() ||
          `${payload.event_type === 'sparring' ? 'Sparring' : 'Turnamen'} komunitas di GOR Platinum`,
        rules: payload.rules?.trim() ? payload.rules.trim() : null,
        max_participants: payload.max_participants,
        court_fee: payload.event_type === 'tournament' ? 0 : payload.court_fee,
        shuttlecock_fee:
          payload.event_type === 'tournament' ? 0 : payload.shuttlecock_fee,
        other_fee: payload.event_type === 'tournament' ? 0 : payload.other_fee,
        registration_fee:
          payload.event_type === 'tournament'
            ? payload.registration_fee
            : undefined,
        status: 'open',
        created_at: now,
      };

      const nextScheduleId =
        state.courtSchedules.reduce(
          (max, cs) => Math.max(max, cs.schedule_id),
          0,
        ) + 1;

      setState((prev) => {
        const nextSchedules = exactAvailableSlot
          ? prev.courtSchedules.map((cs) =>
              cs.schedule_id === exactAvailableSlot.schedule_id
                ? { ...cs, status: 'booked' as const, event_id: nextEventId }
                : cs,
            )
          : [
              ...prev.courtSchedules,
              {
                schedule_id: nextScheduleId,
                court_id: payload.court_id,
                event_id: nextEventId,
                date: payload.date,
                start_time: payload.start_time,
                end_time: payload.end_time,
                status: 'booked' as const,
              },
            ];

        if (payload.event_type === 'sparring') {
          const nextSparringId =
            prev.sparringDetails.reduce(
              (max, s) => Math.max(max, s.sparring_id),
              0,
            ) + 1;
          return {
            ...prev,
            events: [...prev.events, newEvent],
            courtSchedules: nextSchedules,
            sparringDetails: [
              ...prev.sparringDetails,
              {
                sparring_id: nextSparringId,
                event_id: nextEventId,
                match_format: payload.match_format ?? 'Ganda Campuran',
                target_skill_level: payload.target_skill_level ?? 'All Level',
                rally_point_system: payload.rally_point_system ?? 21,
              },
            ],
          };
        }

        const nextTournamentId =
          prev.tournamentDetails.reduce(
            (max, t) => Math.max(max, t.tournament_id),
            0,
          ) + 1;
        return {
          ...prev,
          events: [...prev.events, newEvent],
          courtSchedules: nextSchedules,
          tournamentDetails: [
            ...prev.tournamentDetails,
            {
              tournament_id: nextTournamentId,
              event_id: nextEventId,
              category: payload.category?.trim() || 'Ganda Terbuka',
              bracket_type: payload.bracket_type ?? 'single_elimination',
              prize_pool:
                payload.prize_pool && payload.prize_pool > 0
                  ? payload.prize_pool
                  : null,
            },
          ],
        };
      });

      return { ok: true, data: newEvent };
    },
    [
      state.courtSchedules,
      state.courts,
      state.events,
      state.roles,
      state.userRoles,
    ],
  );

  const updateEventStatus = useCallback(
    (eventId: number, status: EventStatus): ActionResult<RedigoEvent> => {
      const target = state.events.find((e) => e.event_id === eventId);
      if (!target) {
        return { ok: false, error: 'Event tidak ditemukan.' };
      }
      const updated: RedigoEvent = { ...target, status };
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.event_id === eventId ? updated : e)),
      }));
      return { ok: true, data: updated };
    },
    [state.events],
  );

  // GOR: Add Court
  const addCourt = useCallback(
    (payload: CourtPayload): ActionResult<Court> => {
      const number = payload.court_number.trim();
      if (!number) {
        return { ok: false, error: 'Nama / nomor lapangan wajib diisi.' };
      }
      if (!Number.isFinite(payload.hourly_price) || payload.hourly_price < 0) {
        return { ok: false, error: 'Tarif per jam tidak boleh negatif.' };
      }
      const duplicate = state.courts.some(
        (c) =>
          c.gor_id === payload.gor_id &&
          c.court_number.toLowerCase() === number.toLowerCase(),
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Lapangan "${number}" sudah terdaftar di GOR ini.`,
        };
      }

      const nextId =
        state.courts.reduce((max, c) => Math.max(max, c.court_id), 0) + 1;
      const newCourt: Court = {
        court_id: nextId,
        gor_id: payload.gor_id,
        court_number: number,
        floor_type: payload.floor_type.trim() || 'Vinyl',
        hourly_price: payload.hourly_price,
        is_active: payload.is_active ?? true,
      };
      setState((prev) => ({ ...prev, courts: [...prev.courts, newCourt] }));
      return { ok: true, data: newCourt };
    },
    [state.courts],
  );

  // GOR: Update Court
  const updateCourt = useCallback(
    (
      courtId: number,
      payload: Omit<CourtPayload, 'gor_id'>,
    ): ActionResult<Court> => {
      const existing = state.courts.find((c) => c.court_id === courtId);
      if (!existing) {
        return { ok: false, error: 'Lapangan tidak ditemukan.' };
      }
      const number = payload.court_number.trim();
      if (!number) {
        return { ok: false, error: 'Nama / nomor lapangan wajib diisi.' };
      }
      if (!Number.isFinite(payload.hourly_price) || payload.hourly_price < 0) {
        return { ok: false, error: 'Tarif per jam tidak boleh negatif.' };
      }
      const duplicate = state.courts.some(
        (c) =>
          c.court_id !== courtId &&
          c.gor_id === existing.gor_id &&
          c.court_number.toLowerCase() === number.toLowerCase(),
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Lapangan "${number}" sudah digunakan di GOR ini.`,
        };
      }

      const updated: Court = {
        ...existing,
        court_number: number,
        floor_type: payload.floor_type.trim() || 'Vinyl',
        hourly_price: payload.hourly_price,
        is_active: payload.is_active ?? existing.is_active ?? true,
      };
      setState((prev) => ({
        ...prev,
        courts: prev.courts.map((c) => (c.court_id === courtId ? updated : c)),
      }));
      return { ok: true, data: updated };
    },
    [state.courts],
  );

  // GOR: Add Court Schedule (trg_slot_no_overlap)
  const addCourtSchedule = useCallback(
    (payload: CourtSchedulePayload): ActionResult<CourtSchedule> => {
      const court = state.courts.find((c) => c.court_id === payload.court_id);
      if (!court) {
        return { ok: false, error: 'Lapangan tidak ditemukan.' };
      }
      if (!payload.date || !payload.start_time || !payload.end_time) {
        return { ok: false, error: 'Tanggal dan rentang jam wajib diisi.' };
      }
      if (payload.end_time <= payload.start_time) {
        return {
          ok: false,
          error: 'Jam selesai harus lebih besar daripada jam mulai.',
        };
      }
      if (payload.event_id && payload.status !== 'booked') {
        return {
          ok: false,
          error: 'Slot yang terhubung ke event harus berstatus booked.',
        };
      }

      const conflict = state.courtSchedules.find(
        (cs) =>
          cs.court_id === payload.court_id &&
          cs.date === payload.date &&
          cs.start_time < payload.end_time &&
          payload.start_time < cs.end_time,
      );
      if (conflict) {
        return {
          ok: false,
          error: `Slot bentrok pada Lapangan ${court.court_number} tanggal ${payload.date} (${conflict.start_time}–${conflict.end_time}, status: ${conflict.status}). Pilih rentang jam lain.`,
        };
      }

      const nextId =
        state.courtSchedules.reduce(
          (max, cs) => Math.max(max, cs.schedule_id),
          0,
        ) + 1;
      const newSlot: CourtSchedule = {
        schedule_id: nextId,
        court_id: payload.court_id,
        event_id: payload.event_id ?? null,
        date: payload.date,
        start_time: payload.start_time,
        end_time: payload.end_time,
        status: payload.status,
      };
      setState((prev) => ({
        ...prev,
        courtSchedules: [...prev.courtSchedules, newSlot],
      }));
      return { ok: true, data: newSlot };
    },
    [state.courtSchedules, state.courts],
  );

  // GOR: Update Schedule Status
  const updateScheduleStatus = useCallback(
    (
      scheduleId: number,
      status: CourtScheduleStatus,
    ): ActionResult<CourtSchedule> => {
      const existing = state.courtSchedules.find(
        (cs) => cs.schedule_id === scheduleId,
      );
      if (!existing) {
        return { ok: false, error: 'Slot jadwal tidak ditemukan.' };
      }
      if (existing.event_id !== null && status !== 'booked') {
        return {
          ok: false,
          error:
            'Slot sedang dipakai oleh event aktif. Batalkan event terlebih dahulu jika ingin membebaskan slot.',
        };
      }
      const updated: CourtSchedule = { ...existing, status };
      setState((prev) => ({
        ...prev,
        courtSchedules: prev.courtSchedules.map((cs) =>
          cs.schedule_id === scheduleId ? updated : cs,
        ),
      }));
      return { ok: true, data: updated };
    },
    [state.courtSchedules],
  );

  // Admin: Toggle single user role
  const toggleUserRole = useCallback(
    (
      userId: number,
      roleName: RoleName,
      actorUserId?: number,
    ): ActionResult<RoleName[]> => {
      const roleRow = state.roles.find((r) => r.role_name === roleName);
      if (!roleRow) {
        return { ok: false, error: 'Peran tidak ditemukan.' };
      }

      const currentRoleIds = state.userRoles
        .filter((ur) => ur.user_id === userId)
        .map((ur) => ur.role_id);
      const hasRole = currentRoleIds.includes(roleRow.role_id);

      if (hasRole) {
        if (actorUserId === userId && roleName === 'admin') {
          return {
            ok: false,
            error: 'Admin tidak dapat mencabut peran admin dari dirinya sendiri.',
          };
        }
        if (currentRoleIds.length <= 1) {
          return {
            ok: false,
            error: 'Setiap pengguna minimal harus memiliki 1 peran aktif.',
          };
        }
        const nextUserRoles = state.userRoles.filter(
          (ur) => !(ur.user_id === userId && ur.role_id === roleRow.role_id),
        );
        setState((prev) => ({ ...prev, userRoles: nextUserRoles }));
        const nextNames = state.roles
          .filter((r) =>
            nextUserRoles
              .filter((ur) => ur.user_id === userId)
              .some((ur) => ur.role_id === r.role_id),
          )
          .map((r) => r.role_name);
        return { ok: true, data: nextNames };
      }

      const nextUserRoles = [
        ...state.userRoles,
        { user_id: userId, role_id: roleRow.role_id },
      ];
      setState((prev) => ({ ...prev, userRoles: nextUserRoles }));
      const nextNames = state.roles
        .filter((r) =>
          nextUserRoles
            .filter((ur) => ur.user_id === userId)
            .some((ur) => ur.role_id === r.role_id),
        )
        .map((r) => r.role_name);
      return { ok: true, data: nextNames };
    },
    [state.roles, state.userRoles],
  );

  // Admin: Batch set user roles (used by Kelola Role modal)
  const setUserRoles = useCallback(
    (
      userId: number,
      nextRoles: RoleName[],
      actorUserId?: number,
    ): ActionResult<RoleName[]> => {
      const uniqueRoles = Array.from(new Set(nextRoles));
      if (uniqueRoles.length === 0) {
        return {
          ok: false,
          error: 'Setiap pengguna minimal harus memiliki 1 peran aktif.',
        };
      }
      if (actorUserId === userId && !uniqueRoles.includes('admin')) {
        return {
          ok: false,
          error: 'Admin tidak dapat mencabut peran admin dari dirinya sendiri.',
        };
      }

      const roleRows = state.roles.filter((r) =>
        uniqueRoles.includes(r.role_name),
      );
      setState((prev) => ({
        ...prev,
        userRoles: [
          ...prev.userRoles.filter((ur) => ur.user_id !== userId),
          ...roleRows.map((r) => ({ user_id: userId, role_id: r.role_id })),
        ],
      }));
      return { ok: true, data: uniqueRoles };
    },
    [state.roles],
  );

  const updateUserProfile = useCallback(
    (
      userId: number,
      payload: { name: string; phone_number: string },
    ): ActionResult<User> => {
      const existing = state.users.find((u) => u.user_id === userId);
      if (!existing) {
        return { ok: false, error: 'Pengguna tidak ditemukan.' };
      }
      const trimmedName = payload.name.trim();
      const trimmedPhone = payload.phone_number.trim();
      if (!trimmedName) {
        return { ok: false, error: 'Nama lengkap tidak boleh kosong.' };
      }
      if (!trimmedPhone) {
        return { ok: false, error: 'Nomor telepon tidak boleh kosong.' };
      }

      const updated: User = {
        ...existing,
        name: trimmedName,
        phone_number: trimmedPhone,
      };
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.user_id === userId ? updated : u)),
      }));
      return { ok: true, data: updated };
    },
    [state.users],
  );

  const registerAccount = useCallback(
    (payload: {
      name: string;
      email: string;
      password: string;
      phone_number?: string;
    }): ActionResult<User> => {
      const trimmedName = payload.name.trim();
      const normalizedEmail = payload.email.trim().toLowerCase();
      if (!trimmedName) {
        return { ok: false, error: 'Nama lengkap wajib diisi.' };
      }
      if (!normalizedEmail) {
        return { ok: false, error: 'Alamat email wajib diisi.' };
      }
      // TODO: Hash password menggunakan bcrypt di backend API saat integrasi
      if (!payload.password.trim()) {
        return { ok: false, error: 'Password wajib diisi.' };
      }
      const alreadyExists = state.users.some(
        (u) => u.email.toLowerCase() === normalizedEmail,
      );
      if (alreadyExists) {
        return {
          ok: false,
          error: 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.',
        };
      }

      const playerRole = state.roles.find((r) => r.role_name === 'player');
      const nextUserId =
        state.users.reduce((max, u) => Math.max(max, u.user_id), 0) + 1;
      const newUser: User = {
        user_id: nextUserId,
        name: trimmedName,
        email: normalizedEmail,
        phone_number: payload.phone_number?.trim() || '081200000000',
        created_at: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
        userRoles: playerRole
          ? [...prev.userRoles, { user_id: nextUserId, role_id: playerRole.role_id }]
          : prev.userRoles,
      }));
      return { ok: true, data: newUser };
    },
    [state.roles, state.users],
  );

  const resetDemoData = useCallback(() => {
    const fresh = getInitialSeedState();
    setState(fresh);
    window.localStorage.setItem(STORE_STORAGE_KEY, JSON.stringify(fresh));
  }, []);

  const value = useMemo<RedigoContextValue>(
    () => ({
      ...state,
      getEventQuota,
      getPaymentStatus,
      getEventCostRecap,
      getPlayerRatingSummary,
      getEventListing,
      getCourtUsageHistory,
      submitPayment,
      addRating,
      registerPlayer,
      verifyPayment,
      createEvent,
      updateEventStatus,
      addCourt,
      updateCourt,
      addCourtSchedule,
      updateScheduleStatus,
      toggleUserRole,
      setUserRoles,
      updateUserProfile,
      registerAccount,
      resetDemoData,
    }),
    [
      state,
      getEventQuota,
      getPaymentStatus,
      getEventCostRecap,
      getPlayerRatingSummary,
      getEventListing,
      getCourtUsageHistory,
      submitPayment,
      addRating,
      registerPlayer,
      verifyPayment,
      createEvent,
      updateEventStatus,
      addCourt,
      updateCourt,
      addCourtSchedule,
      updateScheduleStatus,
      toggleUserRole,
      setUserRoles,
      updateUserProfile,
      registerAccount,
      resetDemoData,
    ],
  );

  return (
    <RedigoContext.Provider value={value}>{children}</RedigoContext.Provider>
  );
}

export function useRedigo(): RedigoContextValue {
  const ctx = useContext(RedigoContext);
  if (!ctx) {
    throw new Error('useRedigo must be used inside RedigoProvider');
  }
  return ctx;
}
