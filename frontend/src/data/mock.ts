import type {
  CostSplit,
  Court,
  CourtSchedule,
  DemoAccountPreset,
  Gor,
  LevelRating,
  Payment,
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

// Seed data mirrored from database/redigo.sql (no database credentials)

export const MOCK_ROLES: Role[] = [
  { role_id: 1, role_name: 'player' },
  { role_id: 2, role_name: 'host' },
  { role_id: 3, role_name: 'gor_manager' },
  { role_id: 4, role_name: 'admin' },
];

export const MOCK_USERS: User[] = [
  {
    user_id: 1,
    name: 'Andi Pratama',
    email: 'andi@mail.com',
    phone_number: '081234567801',
    created_at: '2026-10-01T09:00:00',
  },
  {
    user_id: 2,
    name: 'Budi Santoso',
    email: 'budi@mail.com',
    phone_number: '081234567802',
    created_at: '2026-10-02T10:15:00',
  },
  {
    user_id: 3,
    name: 'Citra Lestari',
    email: 'citra@mail.com',
    phone_number: '081234567803',
    created_at: '2026-10-03T14:30:00',
  },
  {
    user_id: 4,
    name: 'Dewi Anggraini',
    email: 'dewi@mail.com',
    phone_number: '081234567804',
    created_at: '2026-10-04T08:45:00',
  },
  {
    user_id: 5,
    name: 'Eko Wijaya',
    email: 'eko@mail.com',
    phone_number: '081234567805',
    created_at: '2026-10-05T16:20:00',
  },
  {
    user_id: 6,
    name: 'Admin Redigo',
    email: 'admin@redigo.id',
    phone_number: '081234567806',
    created_at: '2026-09-30T08:00:00',
  },
];

export const MOCK_USER_ROLES: UserRole[] = [
  { user_id: 1, role_id: 1 }, // Andi -> player
  { user_id: 2, role_id: 1 }, // Budi -> player
  { user_id: 2, role_id: 2 }, // Budi -> host (multi-role)
  { user_id: 3, role_id: 1 }, // Citra -> player
  { user_id: 4, role_id: 3 }, // Dewi -> gor_manager
  { user_id: 5, role_id: 1 }, // Eko -> player
  { user_id: 6, role_id: 4 }, // Admin Redigo -> admin
];

export const MOCK_GORS: Gor[] = [
  {
    gor_id: 1,
    manager_id: 4,
    gor_name: 'GOR Platinum',
    address: 'Araya Mansion',
    city: 'Malang',
    phone_contact: '0341000001',
  },
];

export const MOCK_COURTS: Court[] = [
  { court_id: 1, gor_id: 1, court_number: 'A1', floor_type: 'Vinyl', hourly_price: 50000 },
  { court_id: 2, gor_id: 1, court_number: 'A2', floor_type: 'Vinyl', hourly_price: 50000 },
  { court_id: 3, gor_id: 1, court_number: 'B1', floor_type: 'Kayu', hourly_price: 45000 },
];

export const MOCK_EVENTS: RedigoEvent[] = [
  {
    event_id: 1,
    host_id: 2,
    gor_id: 1,
    title: 'Sparring Sabtu Malam',
    event_type: 'sparring',
    description: 'Sparring ganda campuran level menengah',
    rules: 'Bawa raket sendiri, kok disediakan',
    max_participants: 4,
    court_fee: 100000,
    shuttlecock_fee: 40000,
    other_fee: 0,
    status: 'completed',
    created_at: '2026-11-01T10:00:00',
  },
  {
    event_id: 2,
    host_id: 2,
    gor_id: 1,
    title: 'Platinum Cup Pemula',
    event_type: 'tournament',
    description: 'Turnamen ganda putra untuk pemula',
    rules: 'Hanya pemain level pemula',
    max_participants: 16,
    court_fee: 200000,
    shuttlecock_fee: 100000,
    other_fee: 50000,
    status: 'open',
    created_at: '2026-11-10T11:00:00',
  },
];

export const MOCK_COURT_SCHEDULES: CourtSchedule[] = [
  { schedule_id: 1, court_id: 1, event_id: 1, date: '2026-11-14', start_time: '19:00', end_time: '21:00', status: 'booked' },
  { schedule_id: 2, court_id: 2, event_id: null, date: '2026-12-13', start_time: '08:00', end_time: '10:00', status: 'available' },
  { schedule_id: 3, court_id: 1, event_id: 2, date: '2026-12-12', start_time: '08:00', end_time: '09:00', status: 'booked' },
  { schedule_id: 4, court_id: 1, event_id: 2, date: '2026-12-12', start_time: '09:00', end_time: '10:00', status: 'booked' },
  { schedule_id: 5, court_id: 1, event_id: 2, date: '2026-12-12', start_time: '10:00', end_time: '11:00', status: 'booked' },
  { schedule_id: 6, court_id: 1, event_id: 2, date: '2026-12-12', start_time: '11:00', end_time: '12:00', status: 'booked' },
];

export const MOCK_SPARRING_DETAILS: SparringDetail[] = [
  {
    sparring_id: 1,
    event_id: 1,
    match_format: 'Ganda Campuran',
    target_skill_level: 'Intermediate',
    rally_point_system: 21,
  },
];

export const MOCK_TOURNAMENT_DETAILS: TournamentDetail[] = [
  {
    tournament_id: 1,
    event_id: 2,
    category: 'Ganda Putra Pemula',
    bracket_type: 'single_elimination',
    prize_pool: 1000000,
  },
];

export const MOCK_REGISTRATIONS: Registration[] = [
  { registration_id: 1, event_id: 1, player_id: 1, registration_date: '2026-11-02T08:10:00', registration_status: 'confirmed' },
  { registration_id: 2, event_id: 1, player_id: 3, registration_date: '2026-11-02T09:30:00', registration_status: 'confirmed' },
  { registration_id: 3, event_id: 1, player_id: 5, registration_date: '2026-11-03T13:00:00', registration_status: 'confirmed' },
];

export const MOCK_COST_SPLITS: CostSplit[] = [
  { split_id: 1, registration_id: 1, amount_due: 35000, created_at: '2026-11-02T08:10:00' },
  { split_id: 2, registration_id: 2, amount_due: 35000, created_at: '2026-11-02T09:30:00' },
  { split_id: 3, registration_id: 3, amount_due: 35000, created_at: '2026-11-03T13:00:00' },
];

export const MOCK_PAYMENTS: Payment[] = [
  { payment_id: 1, registration_id: 1, amount_paid: 35000, payment_method: 'QRIS', payment_status: 'verified', payment_date: '2026-11-12T19:05:00' },
  { payment_id: 2, registration_id: 2, amount_paid: 20000, payment_method: 'Tunai', payment_status: 'verified', payment_date: '2026-11-14T18:50:00' },
  { payment_id: 3, registration_id: 2, amount_paid: 10000, payment_method: 'QRIS', payment_status: 'pending', payment_date: '2026-11-15T09:20:00' },
];

export const MOCK_LEVEL_RATINGS: LevelRating[] = [
  { rating_id: 1, rater_id: 1, rated_user_id: 3, event_id: 1, skill_score: 4, sportsmanship_score: 5, notes: 'Permainan rapi dan sopan', created_at: '2026-11-14T21:30:00' },
  { rating_id: 2, rater_id: 3, rated_user_id: 1, event_id: 1, skill_score: 4, sportsmanship_score: 4, notes: 'Smash kuat, perlu perbaikan footwork', created_at: '2026-11-14T21:35:00' },
  { rating_id: 3, rater_id: 5, rated_user_id: 1, event_id: 1, skill_score: 3, sportsmanship_score: 4, notes: 'Konsisten di reli panjang', created_at: '2026-11-14T21:40:00' },
];

// --- Helper Queries (mirroring SQL views & joins) ---

export function getUserRoles(userId: number): RoleName[] {
  const roleIds = MOCK_USER_ROLES.filter((ur) => ur.user_id === userId).map(
    (ur) => ur.role_id,
  );
  return MOCK_ROLES.filter((r) => roleIds.includes(r.role_id)).map(
    (r) => r.role_name,
  );
}

export function findUserByEmail(email: string): User | undefined {
  const normalized = email.trim().toLowerCase();
  return MOCK_USERS.find((u) => u.email.toLowerCase() === normalized);
}

export function getPlayerRatingSummary(
  userId: number,
): PlayerRatingSummaryView | null {
  const ratings = MOCK_LEVEL_RATINGS.filter((r) => r.rated_user_id === userId);
  const user = MOCK_USERS.find((u) => u.user_id === userId);
  if (!user || ratings.length === 0) return null;

  const avgSkill =
    Math.round(
      (ratings.reduce((sum, r) => sum + r.skill_score, 0) / ratings.length) *
        100,
    ) / 100;
  const avgSport =
    Math.round(
      (ratings.reduce((sum, r) => sum + r.sportsmanship_score, 0) /
        ratings.length) *
        100,
    ) / 100;

  let suggestedLevel: SuggestedLevel = 'Advanced';
  if (avgSkill < 2.5) suggestedLevel = 'Beginner';
  else if (avgSkill < 4) suggestedLevel = 'Intermediate';

  return {
    user_id: user.user_id,
    name: user.name,
    total_ratings: ratings.length,
    avg_skill: avgSkill,
    avg_sportsmanship: avgSport,
    suggested_level: suggestedLevel,
  };
}

export const ROLE_LABELS: Record<RoleName, string> = {
  player: 'Player',
  host: 'Host',
  gor_manager: 'GOR Manager',
  admin: 'Admin',
};

export const ROLE_ROUTES: Record<RoleName, string> = {
  player: '/player',
  host: '/host',
  gor_manager: '/gor',
  admin: '/admin',
};

export const DEMO_EMAIL_BY_ROLE: Record<RoleName, string> = {
  player: 'andi@mail.com',
  host: 'budi@mail.com',
  gor_manager: 'dewi@mail.com',
  admin: 'admin@redigo.id',
};

export const DEMO_ACCOUNT_PRESETS: DemoAccountPreset[] = [
  {
    user_id: 1,
    name: 'Andi Pratama',
    email: 'andi@mail.com',
    defaultRole: 'player',
    roles: getUserRoles(1),
    headline: 'Andi Pratama — Player (Level 3.50)',
    subtitle: 'andi@mail.com • Player Workspace • Sparring & Split-Bill',
    initials: 'AP',
    avatarTone: 'mint',
  },
  {
    user_id: 2,
    name: 'Budi Santoso',
    email: 'budi@mail.com',
    defaultRole: 'host',
    roles: getUserRoles(2),
    headline: 'Budi Santoso — Host & Player (Multi-Role)',
    subtitle: 'budi@mail.com • Host Workspace • Switchable to Player',
    initials: 'BS',
    avatarTone: 'volt',
  },
  {
    user_id: 4,
    name: 'Dewi Anggraini',
    email: 'dewi@mail.com',
    defaultRole: 'gor_manager',
    roles: getUserRoles(4),
    headline: 'Dewi Anggraini — GOR Manager (GOR Platinum)',
    subtitle: 'dewi@mail.com • GOR Platinum • Courts A1, A2, B1',
    initials: 'DA',
    avatarTone: 'sky',
  },
  {
    user_id: 6,
    name: 'Admin Redigo',
    email: 'admin@redigo.id',
    defaultRole: 'admin',
    roles: getUserRoles(6),
    headline: 'Admin Redigo — System Admin',
    subtitle: 'admin@redigo.id • Admin Workspace • Roles & Moderation',
    initials: 'ADM',
    avatarTone: 'dark',
  },
];
