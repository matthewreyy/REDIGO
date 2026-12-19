import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, api, getAuthToken } from '../lib/api';
import type {
  ActionResult,
  CommunityStats,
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
  RatingCandidateItem,
  RedigoEvent,
  Registration,
  RoleName,
  SkillLevel,
  SparringDetail,
  SuggestedLevel,
  TournamentDetail,
  User,
} from '../types/redigo';
import { useAuth } from './AuthContext';

const VALID_SKILL_LEVELS: SkillLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'All Level',
];

function normalizeSqlDate(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.length >= 10 ? value.slice(0, 10) : value;
}

function normalizeSqlTime(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.length >= 5 ? value.slice(0, 5) : value;
}

function mapEventListingRow(row: Record<string, unknown>): EventListingView {
  const rawLevel = row.target_skill_level;
  const targetSkillLevel =
    typeof rawLevel === 'string' &&
    VALID_SKILL_LEVELS.includes(rawLevel as SkillLevel)
      ? (rawLevel as SkillLevel)
      : null;

  return {
    event_id: Number(row.event_id),
    title: String(row.title ?? ''),
    event_type: row.event_type === 'tournament' ? 'tournament' : 'sparring',
    gor_name: String(row.gor_name ?? ''),
    city: String(row.city ?? ''),
    event_date: normalizeSqlDate(row.event_date),
    start_time: normalizeSqlTime(row.start_time),
    end_time: normalizeSqlTime(row.end_time),
    target_skill_level: targetSkillLevel,
    remaining_quota: Number(row.remaining_quota ?? 0),
    fee_per_player: Number(row.fee_per_player ?? 0),
  };
}

function mapEventRow(row: Record<string, unknown>): RedigoEvent {
  return {
    event_id: Number(row.event_id),
    host_id: Number(row.host_id),
    gor_id: Number(row.gor_id),
    title: String(row.title ?? ''),
    event_type: row.event_type === 'tournament' ? 'tournament' : 'sparring',
    description: String(row.description ?? ''),
    rules: row.rules ? String(row.rules) : null,
    max_participants: Number(row.max_participants ?? 0),
    court_fee: Number(row.court_fee ?? 0),
    shuttlecock_fee: Number(row.shuttlecock_fee ?? 0),
    other_fee: Number(row.other_fee ?? 0),
    registration_fee:
      row.registration_fee !== undefined && row.registration_fee !== null
        ? Number(row.registration_fee)
        : undefined,
    status: (row.status as EventStatus) ?? 'open',
    created_at: String(row.created_at ?? ''),
    host_name: row.host_name ? String(row.host_name) : undefined,
    gor_name: row.gor_name ? String(row.gor_name) : undefined,
    city: row.city ? String(row.city) : undefined,
  };
}

function mapSparringRow(row: Record<string, unknown>): SparringDetail {
  const rawLevel = row.target_skill_level;
  const targetSkillLevel =
    typeof rawLevel === 'string' &&
    VALID_SKILL_LEVELS.includes(rawLevel as SkillLevel)
      ? (rawLevel as SkillLevel)
      : null;

  return {
    sparring_id: Number(row.sparring_id),
    event_id: Number(row.event_id),
    match_format: row.match_format as SparringDetail['match_format'],
    target_skill_level: targetSkillLevel,
    rally_point_system: Number(
      row.rally_point_system,
    ) as SparringDetail['rally_point_system'],
  };
}

function mapTournamentRow(row: Record<string, unknown>): TournamentDetail {
  return {
    tournament_id: Number(row.tournament_id),
    event_id: Number(row.event_id),
    category: String(row.category ?? ''),
    bracket_type: row.bracket_type as TournamentDetail['bracket_type'],
    registration_fee:
      row.registration_fee !== undefined && row.registration_fee !== null
        ? Number(row.registration_fee)
        : undefined,
    prize_pool:
      row.prize_pool !== undefined && row.prize_pool !== null
        ? Number(row.prize_pool)
        : null,
  };
}

function mapQuotaRow(row: Record<string, unknown>): EventQuotaView {
  return {
    event_id: Number(row.event_id),
    title: String(row.title ?? ''),
    event_type: row.event_type === 'tournament' ? 'tournament' : 'sparring',
    max_participants: Number(row.max_participants ?? 0),
    total_registered: Number(row.total_registered ?? 0),
    remaining_quota: Number(row.remaining_quota ?? 0),
  };
}

function mapCostRecapRow(row: Record<string, unknown>): EventCostRecapView {
  return {
    event_id: Number(row.event_id),
    title: String(row.title ?? ''),
    event_type: row.event_type === 'tournament' ? 'tournament' : 'sparring',
    total_cost: Number(row.total_cost ?? 0),
    total_participants: Number(row.total_participants ?? 0),
    total_billed: Number(row.total_billed ?? 0),
    total_collected: Number(row.total_collected ?? 0),
    total_outstanding: Number(row.total_outstanding ?? 0),
  };
}

function mapPaymentStatusRow(row: Record<string, unknown>): PaymentStatusView {
  return {
    registration_id: Number(row.registration_id),
    event_id: Number(row.event_id),
    player_id: Number(row.player_id),
    title: String(row.title ?? ''),
    player_name: String(row.player_name ?? ''),
    amount_due: Number(row.amount_due ?? 0),
    total_verified: Number(row.total_verified ?? 0),
    pending_amount: Number(row.pending_amount ?? 0),
    remaining_due: Number(row.remaining_due ?? 0),
    payment_state: row.payment_state === 'Lunas' ? 'Lunas' : 'Belum lunas',
    registration_status: row.registration_status as
      | PaymentStatusView['registration_status']
      | undefined,
  };
}

function mapScheduleRow(row: Record<string, unknown>): CourtSchedule {
  return {
    schedule_id: Number(row.schedule_id),
    court_id: Number(row.court_id),
    event_id:
      row.event_id !== undefined && row.event_id !== null
        ? Number(row.event_id)
        : null,
    date: normalizeSqlDate(row.date),
    start_time: normalizeSqlTime(row.start_time),
    end_time: normalizeSqlTime(row.end_time),
    status: (row.status as CourtScheduleStatus) ?? 'available',
  };
}

function mapCourtUsageRow(row: Record<string, unknown>): CourtUsageHistoryView {
  return {
    schedule_id: Number(row.schedule_id),
    gor_id: Number(row.gor_id),
    gor_name: String(row.gor_name ?? ''),
    court_id: Number(row.court_id),
    court_number: String(row.court_number ?? ''),
    date: normalizeSqlDate(row.date),
    start_time: normalizeSqlTime(row.start_time),
    end_time: normalizeSqlTime(row.end_time),
    status: (row.status as CourtScheduleStatus) ?? 'available',
    event_id:
      row.event_id !== undefined && row.event_id !== null
        ? Number(row.event_id)
        : null,
    event_title: row.event_title ? String(row.event_title) : null,
    event_type:
      row.event_type === 'tournament' || row.event_type === 'sparring'
        ? row.event_type
        : null,
  };
}

function mapRankingRow(row: Record<string, unknown>): PlayerRatingSummaryView {
  const rawLvl = row.suggested_level;
  const lvl: SuggestedLevel =
    rawLvl === 'Beginner' || rawLvl === 'Intermediate' || rawLvl === 'Advanced'
      ? rawLvl
      : 'Intermediate';

  return {
    user_id: Number(row.user_id),
    name: String(row.name ?? ''),
    total_ratings: Number(row.total_ratings ?? 0),
    avg_skill: Number(row.avg_skill ?? 0),
    avg_sportsmanship: Number(row.avg_sportsmanship ?? 0),
    suggested_level: lvl,
  };
}

function mapPaymentRow(row: Record<string, unknown>): Payment {
  return {
    payment_id: Number(row.payment_id),
    registration_id: Number(row.registration_id),
    amount_paid: Number(row.amount_paid ?? 0),
    payment_method: row.payment_method as PaymentMethod,
    payment_status: row.payment_status as Payment['payment_status'],
    payment_date: String(row.payment_date ?? ''),
  };
}

function mapRatingRow(row: Record<string, unknown>): LevelRating {
  return {
    rating_id: Number(row.rating_id),
    rater_id: Number(row.rater_id),
    rated_user_id: Number(row.rated_user_id),
    event_id: Number(row.event_id),
    skill_score: Number(row.skill_score),
    sportsmanship_score: Number(row.sportsmanship_score),
    notes: row.notes ? String(row.notes) : null,
    created_at: String(row.created_at ?? ''),
    rater_name: row.rater_name ? String(row.rater_name) : undefined,
    rated_user_name: row.rated_user_name
      ? String(row.rated_user_name)
      : undefined,
    event_title: row.event_title ? String(row.event_title) : undefined,
  };
}

function mapUserRow(row: Record<string, unknown>): User {
  const rawRoles = Array.isArray(row.roles) ? row.roles : [];
  return {
    user_id: Number(row.user_id),
    name: String(row.name ?? ''),
    email: String(row.email ?? ''),
    phone_number: String(row.phone_number ?? ''),
    created_at: String(row.created_at ?? ''),
    roles: rawRoles as RoleName[],
  };
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export interface ResourceErrors {
  events: string | null;
  gors: string | null;
  courts: string | null;
  rankings: string | null;
  stats: string | null;
  registrations: string | null;
  ratings: string | null;
  manageEvents: string | null;
  schedules: string | null;
  users: string | null;
}

const EMPTY_RESOURCE_ERRORS: ResourceErrors = {
  events: null,
  gors: null,
  courts: null,
  rankings: null,
  stats: null,
  registrations: null,
  ratings: null,
  manageEvents: null,
  schedules: null,
  users: null,
};

function isValidPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

interface RedigoContextValue {
  // Live database state
  users: User[];
  gors: Gor[];
  courts: Court[];
  events: RedigoEvent[];
  courtSchedules: CourtSchedule[];
  sparringDetails: SparringDetail[];
  tournamentDetails: TournamentDetail[];
  registrations: Registration[];
  payments: Payment[];
  receivedRatings: LevelRating[];
  givenRatings: LevelRating[];
  ratingCandidates: RatingCandidateItem[];
  communityStats: CommunityStats | null;
  // Loading & contextual per-resource error states
  loading: boolean;
  errors: ResourceErrors;
  refreshAll: () => Promise<void>;
  refreshEvents: () => Promise<void>;
  refreshUsers: () => Promise<void>;
  // DB View Selectors
  getEventQuota: () => EventQuotaView[];
  getPaymentStatus: () => PaymentStatusView[];
  getEventCostRecap: () => EventCostRecapView[];
  getPlayerRatingSummary: () => PlayerRatingSummaryView[];
  getEventListing: () => EventListingView[];
  getCourtUsageHistory: (gorId?: number) => CourtUsageHistoryView[];
  // Live API CRUD Actions (zero mock fallback)
  submitPayment: (
    registrationId: number,
    amountPaid: number,
    paymentMethod: PaymentMethod,
  ) => Promise<ActionResult<Payment>>;
  addRating: (
    ratedUserId: number,
    eventId: number,
    skillScore: number,
    sportsmanshipScore: number,
    notes?: string,
  ) => Promise<ActionResult<LevelRating>>;
  registerPlayer: (eventId: number) => Promise<ActionResult<Registration>>;
  cancelRegistration: (
    registrationId: number,
  ) => Promise<ActionResult<Registration>>;
  verifyPayment: (
    paymentId: number,
    status: 'verified' | 'rejected',
  ) => Promise<ActionResult<Payment>>;
  createEvent: (
    payload: CreateEventPayload,
  ) => Promise<ActionResult<RedigoEvent>>;
  updateEventStatus: (
    eventId: number,
    status: EventStatus,
  ) => Promise<ActionResult<RedigoEvent>>;
  addCourt: (payload: CourtPayload) => Promise<ActionResult<Court>>;
  updateCourt: (
    courtId: number,
    payload: Omit<CourtPayload, 'gor_id'>,
  ) => Promise<ActionResult<Court>>;
  addCourtSchedule: (
    payload: CourtSchedulePayload,
  ) => Promise<ActionResult<CourtSchedule>>;
  updateScheduleStatus: (
    scheduleId: number,
    status: CourtScheduleStatus,
  ) => Promise<ActionResult<CourtSchedule>>;
  setUserRoles: (
    userId: number,
    nextRoles: RoleName[],
  ) => Promise<ActionResult<RoleName[]>>;
}

const RedigoContext = createContext<RedigoContextValue | null>(null);

export function RedigoProvider({ children }: { children: ReactNode }) {
  const { session, refreshSession } = useAuth();

  // Public state
  const [eventListings, setEventListings] = useState<EventListingView[]>([]);
  const [catalogEvents, setCatalogEvents] = useState<RedigoEvent[]>([]);
  const [catalogSparring, setCatalogSparring] = useState<SparringDetail[]>([]);
  const [catalogTournament, setCatalogTournament] = useState<TournamentDetail[]>(
    [],
  );
  const [catalogQuotas, setCatalogQuotas] = useState<EventQuotaView[]>([]);
  const [catalogSchedules, setCatalogSchedules] = useState<CourtSchedule[]>([]);
  const [gors, setGors] = useState<Gor[]>([]);
  const [courts, setCourts] = useState<Court[]>([]);
  const [rankings, setRankings] = useState<PlayerRatingSummaryView[]>([]);
  const [communityStats, setCommunityStats] = useState<CommunityStats | null>(
    null,
  );

  // Authenticated player state
  const [myRegistrations, setMyRegistrations] = useState<Registration[]>([]);
  const [myPaymentStatuses, setMyPaymentStatuses] = useState<
    PaymentStatusView[]
  >([]);
  const [myRegisteredEvents, setMyRegisteredEvents] = useState<RedigoEvent[]>(
    [],
  );
  const [receivedRatings, setReceivedRatings] = useState<LevelRating[]>([]);
  const [givenRatings, setGivenRatings] = useState<LevelRating[]>([]);
  const [ratingCandidates, setRatingCandidates] = useState<
    RatingCandidateItem[]
  >([]);

  // Management state (host / gor_manager / admin)
  const [managedEvents, setManagedEvents] = useState<RedigoEvent[]>([]);
  const [managedSparring, setManagedSparring] = useState<SparringDetail[]>([]);
  const [managedTournament, setManagedTournament] = useState<
    TournamentDetail[]
  >([]);
  const [managedQuotas, setManagedQuotas] = useState<EventQuotaView[]>([]);
  const [managedCostRecaps, setManagedCostRecaps] = useState<
    EventCostRecapView[]
  >([]);
  const [managedPaymentStatuses, setManagedPaymentStatuses] = useState<
    PaymentStatusView[]
  >([]);
  const [managedRegistrations, setManagedRegistrations] = useState<
    Registration[]
  >([]);
  const [managedPayments, setManagedPayments] = useState<Payment[]>([]);
  const [courtUsageHistory, setCourtUsageHistory] = useState<
    CourtUsageHistoryView[]
  >([]);

  // Admin state
  const [users, setUsers] = useState<User[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [errors, setErrors] = useState<ResourceErrors>(EMPTY_RESOURCE_ERRORS);

  const userRolesKey = session?.roles.join(',') ?? '';
  const hasManagementRole = Boolean(
    session?.roles.some(
      (r) => r === 'host' || r === 'gor_manager' || r === 'admin',
    ),
  );
  const isAdmin = Boolean(session?.roles.includes('admin'));

  const fetchPublicData = useCallback(async (): Promise<Partial<ResourceErrors>> => {
    const [catalogRes, gorsRes, courtsRes, rankingsRes, statsRes] =
      await Promise.allSettled([
        api.get<{
          listings: Record<string, unknown>[];
          events: Record<string, unknown>[];
          sparring_details: Record<string, unknown>[];
          tournament_details: Record<string, unknown>[];
          quotas: Record<string, unknown>[];
          court_schedules: Record<string, unknown>[];
        }>('/api/events/catalog'),
        api.get<Record<string, unknown>[]>('/api/gors'),
        api.get<{ courts: Record<string, unknown>[] }>('/api/courts'),
        api.get<Record<string, unknown>[]>('/api/rankings'),
        api.get<CommunityStats>('/api/stats'),
      ]);

    const nextErrors: Partial<ResourceErrors> = {
      events: null,
      gors: null,
      courts: null,
      rankings: null,
      stats: null,
    };

    if (catalogRes.status === 'fulfilled' && catalogRes.value) {
      setEventListings(
        (catalogRes.value.listings ?? []).map(mapEventListingRow),
      );
      setCatalogEvents((catalogRes.value.events ?? []).map(mapEventRow));
      setCatalogSparring(
        (catalogRes.value.sparring_details ?? []).map(mapSparringRow),
      );
      setCatalogTournament(
        (catalogRes.value.tournament_details ?? []).map(mapTournamentRow),
      );
      setCatalogQuotas((catalogRes.value.quotas ?? []).map(mapQuotaRow));
      setCatalogSchedules(
        (catalogRes.value.court_schedules ?? []).map(mapScheduleRow),
      );
    } else if (catalogRes.status === 'rejected') {
      nextErrors.events = getApiErrorMessage(
        catalogRes.reason,
        'Gagal memuat daftar event.',
      );
    }

    if (gorsRes.status === 'fulfilled' && Array.isArray(gorsRes.value)) {
      setGors(
        gorsRes.value.map((g) => ({
          gor_id: Number(g.gor_id),
          manager_id: Number(g.manager_id),
          gor_name: String(g.gor_name ?? ''),
          address: String(g.address ?? ''),
          city: String(g.city ?? ''),
          phone_contact: g.phone_contact ? String(g.phone_contact) : null,
          manager_name: g.manager_name ? String(g.manager_name) : undefined,
          total_courts:
            g.total_courts !== undefined ? Number(g.total_courts) : undefined,
        })),
      );
    } else if (gorsRes.status === 'rejected') {
      nextErrors.gors = getApiErrorMessage(
        gorsRes.reason,
        'Gagal memuat data GOR.',
      );
    }

    if (
      courtsRes.status === 'fulfilled' &&
      Array.isArray(courtsRes.value?.courts)
    ) {
      setCourts(
        courtsRes.value.courts.map((c) => ({
          court_id: Number(c.court_id),
          gor_id: Number(c.gor_id),
          court_number: String(c.court_number ?? ''),
          floor_type: c.floor_type ? String(c.floor_type) : null,
          hourly_price: Number(c.hourly_price ?? 0),
        })),
      );
    } else if (courtsRes.status === 'rejected') {
      nextErrors.courts = getApiErrorMessage(
        courtsRes.reason,
        'Gagal memuat data lapangan.',
      );
    }

    if (rankingsRes.status === 'fulfilled' && Array.isArray(rankingsRes.value)) {
      setRankings(rankingsRes.value.map(mapRankingRow));
    } else if (rankingsRes.status === 'rejected') {
      nextErrors.rankings = getApiErrorMessage(
        rankingsRes.reason,
        'Gagal memuat peringkat pemain.',
      );
    }

    if (statsRes.status === 'fulfilled' && statsRes.value) {
      setCommunityStats({
        total_users: Number(statsRes.value.total_users ?? 0),
        total_gors: Number(statsRes.value.total_gors ?? 0),
        total_courts: Number(statsRes.value.total_courts ?? 0),
        open_events: Number(statsRes.value.open_events ?? 0),
      });
    } else if (statsRes.status === 'rejected') {
      nextErrors.stats = getApiErrorMessage(
        statsRes.reason,
        'Gagal memuat statistik komunitas.',
      );
    }

    return nextErrors;
  }, []);

  const fetchAuthenticatedData = useCallback(async (): Promise<
    Partial<ResourceErrors>
  > => {
    const nextErrors: Partial<ResourceErrors> = {
      registrations: null,
      ratings: null,
      manageEvents: null,
      schedules: null,
      users: null,
    };

    if (!session || !getAuthToken()) {
      setMyRegistrations([]);
      setMyPaymentStatuses([]);
      setMyRegisteredEvents([]);
      setReceivedRatings([]);
      setGivenRatings([]);
      setRatingCandidates([]);
      setManagedEvents([]);
      setManagedSparring([]);
      setManagedTournament([]);
      setManagedQuotas([]);
      setManagedCostRecaps([]);
      setManagedPaymentStatuses([]);
      setManagedRegistrations([]);
      setManagedPayments([]);
      setCourtUsageHistory([]);
      setUsers([]);
      return nextErrors;
    }

    const tasks: Promise<void>[] = [
      api
        .get<Record<string, unknown>[]>('/api/registrations/my')
        .then((rows) => {
          if (!Array.isArray(rows)) return;
          setMyRegistrations(
            rows.map((r) => ({
              registration_id: Number(r.registration_id),
              event_id: Number(r.event_id),
              player_id: Number(r.player_id),
              registration_date: String(r.registration_date ?? ''),
              registration_status: r.registration_status as Registration['registration_status'],
            })),
          );
          setMyPaymentStatuses(rows.map(mapPaymentStatusRow));
          setMyRegisteredEvents(
            rows.map((r) => ({
              event_id: Number(r.event_id),
              host_id: Number(r.host_id ?? 0),
              gor_id: Number(r.gor_id ?? 0),
              title: String(r.title ?? ''),
              event_type:
                r.event_type === 'tournament' ? 'tournament' : 'sparring',
              description: String(r.description ?? ''),
              rules: r.rules ? String(r.rules) : null,
              max_participants: Number(r.max_participants ?? 0),
              court_fee: Number(r.court_fee ?? 0),
              shuttlecock_fee: Number(r.shuttlecock_fee ?? 0),
              other_fee: Number(r.other_fee ?? 0),
              registration_fee:
                r.registration_fee !== undefined && r.registration_fee !== null
                  ? Number(r.registration_fee)
                  : undefined,
              status: (r.event_status as EventStatus) ?? 'open',
              created_at: String(r.event_created_at ?? ''),
              gor_name: r.gor_name ? String(r.gor_name) : undefined,
              city: r.city ? String(r.city) : undefined,
            })),
          );
        })
        .catch((err) => {
          nextErrors.registrations = getApiErrorMessage(
            err,
            'Gagal memuat data pendaftaran Anda.',
          );
        }),

      api
        .get<{
          received: Record<string, unknown>[];
          given: Record<string, unknown>[];
          candidates: Record<string, unknown>[];
        }>('/api/ratings/my')
        .then((res) => {
          setReceivedRatings((res.received ?? []).map(mapRatingRow));
          setGivenRatings((res.given ?? []).map(mapRatingRow));
          setRatingCandidates(
            (res.candidates ?? []).map((c) => ({
              key: `${Number(c.event_id)}-${Number(c.target_user_id)}`,
              eventId: Number(c.event_id),
              eventTitle: String(c.event_title ?? ''),
              eventDate: normalizeSqlDate(c.event_date),
              targetUserId: Number(c.target_user_id),
              targetUserName: String(c.target_user_name ?? ''),
              existingRating:
                c.rating_id !== null && c.rating_id !== undefined
                  ? {
                      rating_id: Number(c.rating_id),
                      skill_score: Number(c.skill_score),
                      sportsmanship_score: Number(c.sportsmanship_score),
                      notes: c.notes ? String(c.notes) : null,
                    }
                  : undefined,
            })),
          );
        })
        .catch((err) => {
          nextErrors.ratings = getApiErrorMessage(
            err,
            'Gagal memuat data rating Anda.',
          );
        }),
    ];

    if (hasManagementRole) {
      tasks.push(
        api
          .get<{
            events: Record<string, unknown>[];
            sparring_details: Record<string, unknown>[];
            tournament_details: Record<string, unknown>[];
            quotas: Record<string, unknown>[];
            cost_recaps: Record<string, unknown>[];
            payment_statuses: Record<string, unknown>[];
            registrations: Record<string, unknown>[];
            payments: Record<string, unknown>[];
            court_schedules: Record<string, unknown>[];
          }>('/api/events/manage')
          .then((res) => {
            setManagedEvents((res.events ?? []).map(mapEventRow));
            setManagedSparring(
              (res.sparring_details ?? []).map(mapSparringRow),
            );
            setManagedTournament(
              (res.tournament_details ?? []).map(mapTournamentRow),
            );
            setManagedQuotas((res.quotas ?? []).map(mapQuotaRow));
            setManagedCostRecaps((res.cost_recaps ?? []).map(mapCostRecapRow));
            setManagedPaymentStatuses(
              (res.payment_statuses ?? []).map(mapPaymentStatusRow),
            );
            setManagedRegistrations(
              (res.registrations ?? []).map((r) => ({
                registration_id: Number(r.registration_id),
                event_id: Number(r.event_id),
                player_id: Number(r.player_id),
                registration_date: String(r.registration_date ?? ''),
                registration_status: r.registration_status as Registration['registration_status'],
              })),
            );
            setManagedPayments((res.payments ?? []).map(mapPaymentRow));
            if (Array.isArray(res.court_schedules)) {
              setCatalogSchedules(res.court_schedules.map(mapScheduleRow));
            }
          })
          .catch((err) => {
            nextErrors.manageEvents = getApiErrorMessage(
              err,
              'Gagal memuat data manajemen event.',
            );
          }),

        api
          .get<Record<string, unknown>[]>('/api/court-schedules')
          .then((rows) => {
            if (Array.isArray(rows)) {
              setCourtUsageHistory(rows.map(mapCourtUsageRow));
            }
          })
          .catch((err) => {
            nextErrors.schedules = getApiErrorMessage(
              err,
              'Gagal memuat jadwal lapangan.',
            );
          }),
      );
    } else {
      setManagedEvents([]);
      setManagedSparring([]);
      setManagedTournament([]);
      setManagedQuotas([]);
      setManagedCostRecaps([]);
      setManagedPaymentStatuses([]);
      setManagedRegistrations([]);
      setManagedPayments([]);
      setCourtUsageHistory([]);
    }

    if (isAdmin) {
      tasks.push(
        api
          .get<Record<string, unknown>[]>('/api/users')
          .then((rows) => {
            if (Array.isArray(rows)) {
              setUsers(rows.map(mapUserRow));
            }
          })
          .catch((err) => {
            nextErrors.users = getApiErrorMessage(
              err,
              'Gagal memuat daftar pengguna.',
            );
          }),
      );
    } else {
      setUsers([]);
    }

    await Promise.all(tasks);
    return nextErrors;
  }, [hasManagementRole, isAdmin, session]);

  const refreshUsers = useCallback(async () => {
    if (!isAdmin || !getAuthToken()) return;
    try {
      const rows = await api.get<Record<string, unknown>[]>('/api/users');
      if (Array.isArray(rows)) {
        setUsers(rows.map(mapUserRow));
      }
      setErrors((prev) => ({ ...prev, users: null }));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        users: getApiErrorMessage(err, 'Gagal memuat daftar pengguna.'),
      }));
    }
  }, [isAdmin]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [publicErrors, authErrors] = await Promise.all([
        fetchPublicData(),
        fetchAuthenticatedData(),
      ]);
      setErrors({
        ...EMPTY_RESOURCE_ERRORS,
        ...publicErrors,
        ...authErrors,
      });
    } finally {
      setLoading(false);
    }
  }, [fetchAuthenticatedData, fetchPublicData]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll, session?.user_id, userRolesKey]);

  // Merged views from live DB data
  const events = useMemo<RedigoEvent[]>(() => {
    const byId = new Map<number, RedigoEvent>();
    for (const ev of catalogEvents) byId.set(ev.event_id, ev);
    for (const ev of myRegisteredEvents) {
      if (!byId.has(ev.event_id)) byId.set(ev.event_id, ev);
    }
    for (const ev of managedEvents) byId.set(ev.event_id, ev);
    return Array.from(byId.values());
  }, [catalogEvents, managedEvents, myRegisteredEvents]);

  const sparringDetails = useMemo<SparringDetail[]>(() => {
    const byId = new Map<number, SparringDetail>();
    for (const item of catalogSparring) byId.set(item.event_id, item);
    for (const item of managedSparring) byId.set(item.event_id, item);
    return Array.from(byId.values());
  }, [catalogSparring, managedSparring]);

  const tournamentDetails = useMemo<TournamentDetail[]>(() => {
    const byId = new Map<number, TournamentDetail>();
    for (const item of catalogTournament) byId.set(item.event_id, item);
    for (const item of managedTournament) byId.set(item.event_id, item);
    return Array.from(byId.values());
  }, [catalogTournament, managedTournament]);

  const registrations = useMemo<Registration[]>(() => {
    const byId = new Map<number, Registration>();
    for (const r of managedRegistrations) byId.set(r.registration_id, r);
    for (const r of myRegistrations) byId.set(r.registration_id, r);
    return Array.from(byId.values());
  }, [managedRegistrations, myRegistrations]);

  const getEventQuota = useCallback((): EventQuotaView[] => {
    const byId = new Map<number, EventQuotaView>();
    for (const q of catalogQuotas) byId.set(q.event_id, q);
    for (const q of managedQuotas) byId.set(q.event_id, q);
    return Array.from(byId.values());
  }, [catalogQuotas, managedQuotas]);

  const getPaymentStatus = useCallback((): PaymentStatusView[] => {
    const byRegId = new Map<number, PaymentStatusView>();
    for (const ps of managedPaymentStatuses) byRegId.set(ps.registration_id, ps);
    for (const ps of myPaymentStatuses) byRegId.set(ps.registration_id, ps);
    return Array.from(byRegId.values());
  }, [managedPaymentStatuses, myPaymentStatuses]);

  const getEventCostRecap = useCallback((): EventCostRecapView[] => {
    return managedCostRecaps;
  }, [managedCostRecaps]);

  const getPlayerRatingSummary = useCallback((): PlayerRatingSummaryView[] => {
    return rankings;
  }, [rankings]);

  const getEventListing = useCallback((): EventListingView[] => {
    return eventListings;
  }, [eventListings]);

  const getCourtUsageHistory = useCallback(
    (gorId?: number): CourtUsageHistoryView[] => {
      if (gorId === undefined) return courtUsageHistory;
      return courtUsageHistory.filter((row) => row.gor_id === gorId);
    },
    [courtUsageHistory],
  );

  // --- Live CRUD Mutations (ZERO mock/localStorage fallbacks) ---

  const submitPayment = useCallback(
    async (
      registrationId: number,
      amountPaid: number,
      paymentMethod: PaymentMethod,
    ): Promise<ActionResult<Payment>> => {
      try {
        const res = await api.post<{ payment: Record<string, unknown> }>(
          '/api/payments',
          {
            registration_id: registrationId,
            amount_paid: amountPaid,
            payment_method: paymentMethod,
          },
        );
        const created = mapPaymentRow(res.payment);
        await refreshAll();
        return { ok: true, data: created };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal mencatat pembayaran.'),
        };
      }
    },
    [refreshAll],
  );

  const addRating = useCallback(
    async (
      ratedUserId: number,
      eventId: number,
      skillScore: number,
      sportsmanshipScore: number,
      notes?: string,
    ): Promise<ActionResult<LevelRating>> => {
      try {
        const res = await api.post<{ rating?: Record<string, unknown> }>(
          '/api/ratings',
          {
            rated_user_id: ratedUserId,
            event_id: eventId,
            skill_score: skillScore,
            sportsmanship_score: sportsmanshipScore,
            notes: notes?.trim() ? notes.trim() : null,
          },
        );
        const created = res.rating ? mapRatingRow(res.rating) : undefined;
        await refreshAll();
        return { ok: true, data: created };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal mengirim rating pemain.'),
        };
      }
    },
    [refreshAll],
  );

  const registerPlayer = useCallback(
    async (eventId: number): Promise<ActionResult<Registration>> => {
      if (!isValidPositiveInt(eventId)) {
        return { ok: false, error: 'ID event tidak valid.' };
      }
      try {
        const res = await api.post<{
          registration?: Record<string, unknown>;
        }>('/api/registrations', { event_id: eventId });
        if (!res.registration) {
          return { ok: false, error: 'Gagal memproses data pendaftaran.' };
        }
        const created: Registration = {
          registration_id: Number(res.registration.registration_id),
          event_id: Number(res.registration.event_id),
          player_id: Number(res.registration.player_id),
          registration_date: String(res.registration.registration_date ?? ''),
          registration_status: res.registration
            .registration_status as Registration['registration_status'],
        };
        await refreshAll();
        return { ok: true, data: created };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal mendaftar ke kegiatan.'),
        };
      }
    },
    [refreshAll],
  );

  const cancelRegistration = useCallback(
    async (registrationId: number): Promise<ActionResult<Registration>> => {
      if (!isValidPositiveInt(registrationId)) {
        return { ok: false, error: 'ID pendaftaran tidak valid.' };
      }
      try {
        const res = await api.patch<{
          registration?: Record<string, unknown>;
        }>(`/api/registrations/${registrationId}/cancel`);
        const updated = res.registration
          ? {
              registration_id: Number(res.registration.registration_id),
              event_id: Number(res.registration.event_id),
              player_id: Number(res.registration.player_id),
              registration_date: String(
                res.registration.registration_date ?? '',
              ),
              registration_status: res.registration
                .registration_status as Registration['registration_status'],
            }
          : undefined;
        await refreshAll();
        return { ok: true, data: updated };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal membatalkan pendaftaran.'),
        };
      }
    },
    [refreshAll],
  );

  const verifyPayment = useCallback(
    async (
      paymentId: number,
      status: 'verified' | 'rejected',
    ): Promise<ActionResult<Payment>> => {
      if (!isValidPositiveInt(paymentId)) {
        return { ok: false, error: 'ID pembayaran tidak valid.' };
      }
      try {
        const endpoint =
          status === 'verified'
            ? `/api/payments/${paymentId}/verify`
            : `/api/payments/${paymentId}/reject`;
        const res = await api.patch<{ payment?: Record<string, unknown> }>(
          endpoint,
        );
        const updated = res.payment ? mapPaymentRow(res.payment) : undefined;
        await refreshAll();
        return { ok: true, data: updated };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal memproses verifikasi pembayaran.'),
        };
      }
    },
    [refreshAll],
  );

  const createEvent = useCallback(
    async (payload: CreateEventPayload): Promise<ActionResult<RedigoEvent>> => {
      try {
        const endpoint =
          payload.event_type === 'tournament'
            ? '/api/events/tournament'
            : '/api/events/sparring';

        const body =
          payload.event_type === 'tournament'
            ? {
                gor_id: payload.gor_id,
                court_id: payload.court_id,
                date: payload.date,
                start_time: payload.start_time,
                end_time: payload.end_time,
                title: payload.title,
                description: payload.description,
                rules: payload.rules,
                max_participants: payload.max_participants,
                category: payload.category,
                bracket_type: payload.bracket_type,
                registration_fee: payload.registration_fee,
                prize_pool: payload.prize_pool,
              }
            : {
                gor_id: payload.gor_id,
                court_id: payload.court_id,
                date: payload.date,
                start_time: payload.start_time,
                end_time: payload.end_time,
                title: payload.title,
                description: payload.description,
                rules: payload.rules,
                max_participants: payload.max_participants,
                match_format: payload.match_format,
                target_skill_level: payload.target_skill_level,
                rally_point_system: payload.rally_point_system,
                court_fee: payload.court_fee,
                shuttlecock_fee: payload.shuttlecock_fee,
                other_fee: payload.other_fee,
              };

        const res = await api.post<{ event?: Record<string, unknown> }>(
          endpoint,
          body,
        );
        const createdEv = res.event ? mapEventRow(res.event) : undefined;
        await refreshAll();
        return { ok: true, data: createdEv };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal membuat event baru.'),
        };
      }
    },
    [refreshAll],
  );

  const updateEventStatus = useCallback(
    async (
      eventId: number,
      status: EventStatus,
    ): Promise<ActionResult<RedigoEvent>> => {
      if (!isValidPositiveInt(eventId)) {
        return { ok: false, error: 'ID event tidak valid.' };
      }
      try {
        const res = await api.patch<{ event?: Record<string, unknown> }>(
          `/api/events/${eventId}/status`,
          { status },
        );
        const updated = res.event ? mapEventRow(res.event) : undefined;
        await refreshAll();
        return { ok: true, data: updated };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal memperbarui status event.'),
        };
      }
    },
    [refreshAll],
  );

  const addCourt = useCallback(
    async (payload: CourtPayload): Promise<ActionResult<Court>> => {
      try {
        const res = await api.post<{ court: Record<string, unknown> }>(
          '/api/courts',
          {
            gor_id: payload.gor_id,
            court_number: payload.court_number,
            floor_type: payload.floor_type,
            hourly_price: payload.hourly_price,
          },
        );
        const created: Court = {
          court_id: Number(res.court.court_id),
          gor_id: Number(res.court.gor_id),
          court_number: String(res.court.court_number ?? ''),
          floor_type: res.court.floor_type
            ? String(res.court.floor_type)
            : null,
          hourly_price: Number(res.court.hourly_price ?? 0),
        };
        await refreshAll();
        return { ok: true, data: created };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal menambahkan lapangan.'),
        };
      }
    },
    [refreshAll],
  );

  const updateCourt = useCallback(
    async (
      courtId: number,
      payload: Omit<CourtPayload, 'gor_id'>,
    ): Promise<ActionResult<Court>> => {
      if (!isValidPositiveInt(courtId)) {
        return { ok: false, error: 'ID lapangan tidak valid.' };
      }
      try {
        const res = await api.put<{ court: Record<string, unknown> }>(
          `/api/courts/${courtId}`,
          {
            court_number: payload.court_number,
            floor_type: payload.floor_type,
            hourly_price: payload.hourly_price,
          },
        );
        const updated: Court = {
          court_id: Number(res.court.court_id),
          gor_id: Number(res.court.gor_id),
          court_number: String(res.court.court_number ?? ''),
          floor_type: res.court.floor_type
            ? String(res.court.floor_type)
            : null,
          hourly_price: Number(res.court.hourly_price ?? 0),
        };
        await refreshAll();
        return { ok: true, data: updated };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal memperbarui data lapangan.'),
        };
      }
    },
    [refreshAll],
  );

  const addCourtSchedule = useCallback(
    async (
      payload: CourtSchedulePayload,
    ): Promise<ActionResult<CourtSchedule>> => {
      if (!isValidPositiveInt(payload.court_id)) {
        return { ok: false, error: 'ID lapangan tidak valid.' };
      }
      try {
        const res = await api.post<{ schedule: Record<string, unknown> }>(
          `/api/courts/${payload.court_id}/schedules`,
          {
            date: payload.date,
            start_time: payload.start_time,
            end_time: payload.end_time,
            status: payload.status,
          },
        );
        const created = mapScheduleRow(res.schedule);
        await refreshAll();
        return { ok: true, data: created };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal menambahkan slot jadwal.'),
        };
      }
    },
    [refreshAll],
  );

  const updateScheduleStatus = useCallback(
    async (
      scheduleId: number,
      status: CourtScheduleStatus,
    ): Promise<ActionResult<CourtSchedule>> => {
      if (!isValidPositiveInt(scheduleId)) {
        return { ok: false, error: 'ID jadwal tidak valid.' };
      }
      try {
        const res = await api.patch<{ schedule: Record<string, unknown> }>(
          `/api/court-schedules/${scheduleId}/status`,
          { status },
        );
        const updated = mapScheduleRow(res.schedule);
        await refreshAll();
        return { ok: true, data: updated };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal memperbarui status slot.'),
        };
      }
    },
    [refreshAll],
  );

  const setUserRoles = useCallback(
    async (
      userId: number,
      nextRoles: RoleName[],
    ): Promise<ActionResult<RoleName[]>> => {
      if (!isValidPositiveInt(userId)) {
        return { ok: false, error: 'ID pengguna tidak valid.' };
      }
      try {
        const res = await api.put<{ user: Record<string, unknown> }>(
          `/api/users/${userId}/roles`,
          { roles: nextRoles },
        );
        const assigned = Array.isArray(res.user?.roles)
          ? (res.user.roles as RoleName[])
          : nextRoles;
        await refreshUsers();
        if (session && session.user_id === userId) {
          await refreshSession();
        }
        return { ok: true, data: assigned };
      } catch (err) {
        return {
          ok: false,
          error: getApiErrorMessage(err, 'Gagal memperbarui role pengguna.'),
        };
      }
    },
    [refreshSession, refreshUsers, session],
  );

  const value = useMemo<RedigoContextValue>(
    () => ({
      users,
      gors,
      courts,
      events,
      courtSchedules: catalogSchedules,
      sparringDetails,
      tournamentDetails,
      registrations,
      payments: managedPayments,
      receivedRatings,
      givenRatings,
      ratingCandidates,
      communityStats,
      loading,
      errors,
      refreshAll,
      refreshEvents: refreshAll,
      refreshUsers,
      getEventQuota,
      getPaymentStatus,
      getEventCostRecap,
      getPlayerRatingSummary,
      getEventListing,
      getCourtUsageHistory,
      submitPayment,
      addRating,
      registerPlayer,
      cancelRegistration,
      verifyPayment,
      createEvent,
      updateEventStatus,
      addCourt,
      updateCourt,
      addCourtSchedule,
      updateScheduleStatus,
      setUserRoles,
    }),
    [
      users,
      gors,
      courts,
      events,
      catalogSchedules,
      sparringDetails,
      tournamentDetails,
      registrations,
      managedPayments,
      receivedRatings,
      givenRatings,
      ratingCandidates,
      communityStats,
      loading,
      errors,
      refreshAll,
      refreshUsers,
      getEventQuota,
      getPaymentStatus,
      getEventCostRecap,
      getPlayerRatingSummary,
      getEventListing,
      getCourtUsageHistory,
      submitPayment,
      addRating,
      registerPlayer,
      cancelRegistration,
      verifyPayment,
      createEvent,
      updateEventStatus,
      addCourt,
      updateCourt,
      addCourtSchedule,
      updateScheduleStatus,
      setUserRoles,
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
