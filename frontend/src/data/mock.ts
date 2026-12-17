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
  // === mock tambahan untuk uji UI ===
  {
    user_id: 7,
    name: 'Fajar Nugroho',
    email: 'fajar@mail.com',
    phone_number: '081234567807',
    created_at: '2026-10-06T11:00:00',
  },
  {
    user_id: 8,
    name: 'Gita Maharani',
    email: 'gita@mail.com',
    phone_number: '081234567808',
    created_at: '2026-10-07T15:30:00',
  },
  {
    user_id: 9,
    name: 'Hendra Kusuma',
    email: 'hendra@mail.com',
    phone_number: '081234567809',
    created_at: '2026-10-08T18:10:00',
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
  // === mock tambahan untuk uji UI ===
  { user_id: 7, role_id: 1 }, // Fajar -> player
  { user_id: 8, role_id: 1 }, // Gita -> player
  { user_id: 9, role_id: 1 }, // Hendra -> player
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
  // === mock tambahan untuk uji UI (total 18 lapangan: A1–A6, B1–B6, C1–C6) ===
  { court_id: 4, gor_id: 1, court_number: 'A3', floor_type: 'Vinyl', hourly_price: 50000 },
  { court_id: 5, gor_id: 1, court_number: 'A4', floor_type: 'Vinyl', hourly_price: 50000 },
  { court_id: 6, gor_id: 1, court_number: 'A5', floor_type: 'Vinyl', hourly_price: 50000 },
  { court_id: 7, gor_id: 1, court_number: 'A6', floor_type: 'Vinyl', hourly_price: 50000 },
  { court_id: 8, gor_id: 1, court_number: 'B2', floor_type: 'Kayu', hourly_price: 45000 },
  { court_id: 9, gor_id: 1, court_number: 'B3', floor_type: 'Kayu', hourly_price: 45000 },
  { court_id: 10, gor_id: 1, court_number: 'B4', floor_type: 'Kayu', hourly_price: 45000 },
  { court_id: 11, gor_id: 1, court_number: 'B5', floor_type: 'Kayu', hourly_price: 45000 },
  { court_id: 12, gor_id: 1, court_number: 'B6', floor_type: 'Kayu', hourly_price: 45000 },
  { court_id: 13, gor_id: 1, court_number: 'C1', floor_type: 'Karpet Sintetis', hourly_price: 55000 },
  { court_id: 14, gor_id: 1, court_number: 'C2', floor_type: 'Karpet Sintetis', hourly_price: 55000 },
  { court_id: 15, gor_id: 1, court_number: 'C3', floor_type: 'Karpet Sintetis', hourly_price: 55000 },
  { court_id: 16, gor_id: 1, court_number: 'C4', floor_type: 'Karpet Sintetis', hourly_price: 55000 },
  { court_id: 17, gor_id: 1, court_number: 'C5', floor_type: 'Karpet Sintetis', hourly_price: 55000 },
  { court_id: 18, gor_id: 1, court_number: 'C6', floor_type: 'Karpet Sintetis', hourly_price: 55000 },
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
    court_fee: 0,
    shuttlecock_fee: 0,
    other_fee: 0,
    registration_fee: 300000,
    status: 'open',
    created_at: '2026-11-10T11:00:00',
  },
  // === mock tambahan untuk uji UI ===
  {
    event_id: 3,
    host_id: 2,
    gor_id: 1,
    title: 'Sparring Santai Pemula',
    event_type: 'sparring',
    description: 'Sparring ganda putra khusus pemula dengan rotasi pasangan santai',
    rules: 'Bawa raket sendiri, sepatu non-marking wajib dipakai',
    max_participants: 8,
    court_fee: 100000,
    shuttlecock_fee: 60000,
    other_fee: 0,
    status: 'open',
    created_at: '2026-12-01T09:00:00',
  },
  {
    event_id: 4,
    host_id: 2,
    gor_id: 1,
    title: 'Mabar Ganda Campuran Malam',
    event_type: 'sparring',
    description: 'Sparring kompetitif ganda campuran untuk pemain menengah',
    rules: 'Sistem reli 21 poin, minimal 2 game per peserta',
    max_participants: 8,
    court_fee: 120000,
    shuttlecock_fee: 80000,
    other_fee: 0,
    status: 'open',
    created_at: '2026-12-02T10:30:00',
  },
  {
    event_id: 5,
    host_id: 2,
    gor_id: 1,
    title: 'Singles Fun Rally Pagi',
    event_type: 'sparring',
    description: 'Latihan tunggal putra terbuka semua level di pagi hari',
    rules: 'Reli cepat 15 poin, rotasi otomatis setiap game',
    max_participants: 6,
    court_fee: 90000,
    shuttlecock_fee: 45000,
    other_fee: 15000,
    status: 'open',
    created_at: '2026-12-03T08:00:00',
  },
  {
    event_id: 6,
    host_id: 2,
    gor_id: 1,
    title: 'Malang Mixed Open Series',
    event_type: 'tournament',
    description: 'Turnamen ganda campuran terbuka sistem round robin',
    rules: 'Peserta wajib hadir 20 menit sebelum jadwal dimulai',
    max_participants: 12,
    court_fee: 0,
    shuttlecock_fee: 0,
    other_fee: 0,
    registration_fee: 350000,
    status: 'open',
    created_at: '2026-12-04T13:15:00',
  },
  {
    event_id: 7,
    host_id: 2,
    gor_id: 1,
    title: 'Sparring Minggu Lalu',
    event_type: 'sparring',
    description: 'Sesi sparring komunitas lintas level akhir pekan',
    rules: 'Main sportif, kok disediakan host',
    max_participants: 8,
    court_fee: 120000,
    shuttlecock_fee: 80000,
    other_fee: 0,
    status: 'completed',
    created_at: '2026-11-28T10:00:00',
  },
];

export const MOCK_COURT_SCHEDULES: CourtSchedule[] = [
  { schedule_id: 1, court_id: 1, event_id: 1, date: '2026-11-14', start_time: '19:00', end_time: '21:00', status: 'booked' },
  { schedule_id: 2, court_id: 2, event_id: null, date: '2026-12-13', start_time: '08:00', end_time: '10:00', status: 'available' },
  { schedule_id: 3, court_id: 1, event_id: 2, date: '2026-12-12', start_time: '08:00', end_time: '09:00', status: 'booked' },
  { schedule_id: 4, court_id: 1, event_id: 2, date: '2026-12-12', start_time: '09:00', end_time: '10:00', status: 'booked' },
  { schedule_id: 5, court_id: 1, event_id: 2, date: '2026-12-12', start_time: '10:00', end_time: '11:00', status: 'booked' },
  { schedule_id: 6, court_id: 1, event_id: 2, date: '2026-12-12', start_time: '11:00', end_time: '12:00', status: 'booked' },
  // === mock tambahan untuk uji UI ===
  { schedule_id: 7, court_id: 2, event_id: 3, date: '2026-12-19', start_time: '18:00', end_time: '20:00', status: 'booked' },
  { schedule_id: 8, court_id: 1, event_id: 4, date: '2026-12-20', start_time: '19:00', end_time: '21:00', status: 'booked' },
  { schedule_id: 9, court_id: 3, event_id: 5, date: '2026-12-21', start_time: '07:00', end_time: '09:00', status: 'booked' },
  { schedule_id: 10, court_id: 2, event_id: 6, date: '2026-12-26', start_time: '08:00', end_time: '12:00', status: 'booked' },
  { schedule_id: 11, court_id: 3, event_id: 7, date: '2026-12-06', start_time: '16:00', end_time: '18:00', status: 'booked' },
];

export const MOCK_SPARRING_DETAILS: SparringDetail[] = [
  {
    sparring_id: 1,
    event_id: 1,
    match_format: 'Ganda Campuran',
    target_skill_level: 'Intermediate',
    rally_point_system: 21,
  },
  // === mock tambahan untuk uji UI ===
  {
    sparring_id: 2,
    event_id: 3,
    match_format: 'Ganda Putra',
    target_skill_level: 'Beginner',
    rally_point_system: 21,
  },
  {
    sparring_id: 3,
    event_id: 4,
    match_format: 'Ganda Campuran',
    target_skill_level: 'Intermediate',
    rally_point_system: 21,
  },
  {
    sparring_id: 4,
    event_id: 5,
    match_format: 'Tunggal Putra',
    target_skill_level: 'All Level',
    rally_point_system: 15,
  },
  {
    sparring_id: 5,
    event_id: 7,
    match_format: 'Ganda Campuran',
    target_skill_level: 'All Level',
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
  // === mock tambahan untuk uji UI ===
  {
    tournament_id: 2,
    event_id: 6,
    category: 'Ganda Campuran Terbuka',
    bracket_type: 'round_robin',
    prize_pool: 1500000,
  },
];

export const MOCK_REGISTRATIONS: Registration[] = [
  { registration_id: 1, event_id: 1, player_id: 1, registration_date: '2026-11-02T08:10:00', registration_status: 'confirmed' },
  { registration_id: 2, event_id: 1, player_id: 3, registration_date: '2026-11-02T09:30:00', registration_status: 'confirmed' },
  { registration_id: 3, event_id: 1, player_id: 5, registration_date: '2026-11-03T13:00:00', registration_status: 'confirmed' },
  // === mock tambahan untuk uji UI ===
  // Peserta event completed tambahan (event 7: Sparring Minggu Lalu)
  { registration_id: 4, event_id: 7, player_id: 1, registration_date: '2026-11-29T09:00:00', registration_status: 'confirmed' },
  { registration_id: 5, event_id: 7, player_id: 2, registration_date: '2026-11-29T09:15:00', registration_status: 'confirmed' },
  { registration_id: 6, event_id: 7, player_id: 3, registration_date: '2026-11-29T10:00:00', registration_status: 'confirmed' },
  { registration_id: 7, event_id: 7, player_id: 5, registration_date: '2026-11-29T11:20:00', registration_status: 'confirmed' },
  { registration_id: 8, event_id: 7, player_id: 7, registration_date: '2026-11-30T08:30:00', registration_status: 'confirmed' },
  { registration_id: 9, event_id: 7, player_id: 8, registration_date: '2026-11-30T14:00:00', registration_status: 'confirmed' },
  { registration_id: 10, event_id: 7, player_id: 9, registration_date: '2026-12-01T16:45:00', registration_status: 'confirmed' },
  // Pendaftaran event open baru untuk Upcoming & Payments (Andi, Citra, Gita, Fajar)
  { registration_id: 11, event_id: 4, player_id: 1, registration_date: '2026-12-05T09:00:00', registration_status: 'registered' },
  { registration_id: 12, event_id: 6, player_id: 1, registration_date: '2026-12-06T10:30:00', registration_status: 'registered' },
  { registration_id: 13, event_id: 4, player_id: 3, registration_date: '2026-12-05T11:15:00', registration_status: 'confirmed' },
  { registration_id: 14, event_id: 3, player_id: 3, registration_date: '2026-12-06T12:00:00', registration_status: 'registered' },
  { registration_id: 15, event_id: 3, player_id: 8, registration_date: '2026-12-06T14:10:00', registration_status: 'confirmed' },
  { registration_id: 16, event_id: 5, player_id: 7, registration_date: '2026-12-07T08:20:00', registration_status: 'registered' },
];

export const MOCK_COST_SPLITS: CostSplit[] = [
  { split_id: 1, registration_id: 1, amount_due: 35000, created_at: '2026-11-02T08:10:00' },
  { split_id: 2, registration_id: 2, amount_due: 35000, created_at: '2026-11-02T09:30:00' },
  { split_id: 3, registration_id: 3, amount_due: 35000, created_at: '2026-11-03T13:00:00' },
  // === mock tambahan untuk uji UI ===
  { split_id: 4, registration_id: 4, amount_due: 25000, created_at: '2026-11-29T09:00:00' },
  { split_id: 5, registration_id: 5, amount_due: 25000, created_at: '2026-11-29T09:15:00' },
  { split_id: 6, registration_id: 6, amount_due: 25000, created_at: '2026-11-29T10:00:00' },
  { split_id: 7, registration_id: 7, amount_due: 25000, created_at: '2026-11-29T11:20:00' },
  { split_id: 8, registration_id: 8, amount_due: 25000, created_at: '2026-11-30T08:30:00' },
  { split_id: 9, registration_id: 9, amount_due: 25000, created_at: '2026-11-30T14:00:00' },
  { split_id: 10, registration_id: 10, amount_due: 25000, created_at: '2026-12-01T16:45:00' },
  { split_id: 11, registration_id: 11, amount_due: 25000, created_at: '2026-12-05T09:00:00' },
  { split_id: 12, registration_id: 12, amount_due: 350000, created_at: '2026-12-06T10:30:00' },
  { split_id: 13, registration_id: 13, amount_due: 25000, created_at: '2026-12-05T11:15:00' },
  { split_id: 14, registration_id: 14, amount_due: 20000, created_at: '2026-12-06T12:00:00' },
  { split_id: 15, registration_id: 15, amount_due: 20000, created_at: '2026-12-06T14:10:00' },
  { split_id: 16, registration_id: 16, amount_due: 25000, created_at: '2026-12-07T08:20:00' },
];

export const MOCK_PAYMENTS: Payment[] = [
  { payment_id: 1, registration_id: 1, amount_paid: 35000, payment_method: 'QRIS', payment_status: 'verified', payment_date: '2026-11-12T19:05:00' },
  { payment_id: 2, registration_id: 2, amount_paid: 20000, payment_method: 'Tunai', payment_status: 'verified', payment_date: '2026-11-14T18:50:00' },
  { payment_id: 3, registration_id: 2, amount_paid: 10000, payment_method: 'QRIS', payment_status: 'pending', payment_date: '2026-11-15T09:20:00' },
  // === mock tambahan untuk uji UI ===
  { payment_id: 4, registration_id: 4, amount_paid: 25000, payment_method: 'QRIS', payment_status: 'verified', payment_date: '2026-12-04T19:00:00' },
  { payment_id: 5, registration_id: 5, amount_paid: 25000, payment_method: 'Tunai', payment_status: 'verified', payment_date: '2026-12-06T15:50:00' },
  { payment_id: 6, registration_id: 6, amount_paid: 25000, payment_method: 'Transfer Bank', payment_status: 'verified', payment_date: '2026-12-05T10:10:00' },
  { payment_id: 7, registration_id: 7, amount_paid: 25000, payment_method: 'QRIS', payment_status: 'verified', payment_date: '2026-12-05T14:25:00' },
  { payment_id: 8, registration_id: 8, amount_paid: 25000, payment_method: 'QRIS', payment_status: 'verified', payment_date: '2026-12-05T18:00:00' },
  { payment_id: 9, registration_id: 9, amount_paid: 25000, payment_method: 'Transfer Bank', payment_status: 'verified', payment_date: '2026-12-06T09:40:00' },
  { payment_id: 10, registration_id: 10, amount_paid: 25000, payment_method: 'Tunai', payment_status: 'verified', payment_date: '2026-12-06T16:00:00' },
  { payment_id: 11, registration_id: 12, amount_paid: 350000, payment_method: 'QRIS', payment_status: 'pending', payment_date: '2026-12-08T11:30:00' },
  { payment_id: 12, registration_id: 13, amount_paid: 25000, payment_method: 'QRIS', payment_status: 'verified', payment_date: '2026-12-06T08:15:00' },
  { payment_id: 13, registration_id: 15, amount_paid: 20000, payment_method: 'QRIS', payment_status: 'verified', payment_date: '2026-12-07T09:00:00' },
];

export const MOCK_LEVEL_RATINGS: LevelRating[] = [
  { rating_id: 1, rater_id: 1, rated_user_id: 3, event_id: 1, skill_score: 4, sportsmanship_score: 5, notes: 'Permainan rapi dan sopan', created_at: '2026-11-14T21:30:00' },
  { rating_id: 2, rater_id: 3, rated_user_id: 1, event_id: 1, skill_score: 4, sportsmanship_score: 4, notes: 'Smash kuat, perlu perbaikan footwork', created_at: '2026-11-14T21:35:00' },
  { rating_id: 3, rater_id: 5, rated_user_id: 1, event_id: 1, skill_score: 3, sportsmanship_score: 4, notes: 'Konsisten di reli panjang', created_at: '2026-11-14T21:40:00' },
  // === mock tambahan untuk uji UI ===
  { rating_id: 4, rater_id: 2, rated_user_id: 7, event_id: 7, skill_score: 5, sportsmanship_score: 5, notes: 'Drive cepat dan sangat suportif di lapangan', created_at: '2026-12-06T18:30:00' },
  { rating_id: 5, rater_id: 1, rated_user_id: 7, event_id: 7, skill_score: 5, sportsmanship_score: 4, notes: 'Penempatan dropshot tajam dan akurat', created_at: '2026-12-06T18:35:00' },
  { rating_id: 6, rater_id: 7, rated_user_id: 3, event_id: 7, skill_score: 4, sportsmanship_score: 5, notes: 'Net play sangat tenang dan komunikasi bagus', created_at: '2026-12-06T18:40:00' },
  { rating_id: 7, rater_id: 2, rated_user_id: 3, event_id: 7, skill_score: 5, sportsmanship_score: 5, notes: 'Pertahanan solid dan selalu tepat waktu', created_at: '2026-12-06T18:45:00' },
  { rating_id: 8, rater_id: 3, rated_user_id: 2, event_id: 7, skill_score: 4, sportsmanship_score: 5, notes: 'Koordinasi ganda mantap dan sangat fair play', created_at: '2026-12-06T18:50:00' },
  { rating_id: 9, rater_id: 5, rated_user_id: 2, event_id: 7, skill_score: 4, sportsmanship_score: 4, notes: 'Servis dan lob konsisten sepanjang game', created_at: '2026-12-06T18:55:00' },
  { rating_id: 10, rater_id: 7, rated_user_id: 1, event_id: 7, skill_score: 4, sportsmanship_score: 5, notes: 'Rotasi depan-belakang makin rapi', created_at: '2026-12-06T19:00:00' },
  { rating_id: 11, rater_id: 3, rated_user_id: 5, event_id: 7, skill_score: 3, sportsmanship_score: 4, notes: 'Stamina bagus dan enak diajak mabar', created_at: '2026-12-06T19:05:00' },
  { rating_id: 12, rater_id: 8, rated_user_id: 5, event_id: 7, skill_score: 3, sportsmanship_score: 5, notes: 'Sabar membimbing rekan saat rotasi', created_at: '2026-12-06T19:10:00' },
  { rating_id: 13, rater_id: 2, rated_user_id: 8, event_id: 7, skill_score: 2, sportsmanship_score: 5, notes: 'Semangat tinggi dan progres servis makin baik', created_at: '2026-12-06T19:15:00' },
  { rating_id: 14, rater_id: 3, rated_user_id: 8, event_id: 7, skill_score: 2, sportsmanship_score: 4, notes: 'Antusias belajar footwork dasar', created_at: '2026-12-06T19:20:00' },
  { rating_id: 15, rater_id: 7, rated_user_id: 9, event_id: 7, skill_score: 2, sportsmanship_score: 4, notes: 'Ramah dan kooperatif di lapangan', created_at: '2026-12-06T19:25:00' },
  { rating_id: 16, rater_id: 5, rated_user_id: 9, event_id: 7, skill_score: 2, sportsmanship_score: 5, notes: 'Sportif dan enak diajak sparring santai', created_at: '2026-12-06T19:30:00' },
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
