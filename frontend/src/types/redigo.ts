// Domain types & enums aligned directly with database/redigo.sql

export type RoleName = 'player' | 'host' | 'gor_manager' | 'admin';

export type EventType = 'sparring' | 'tournament';

export type EventStatus = 'open' | 'full' | 'completed' | 'cancelled';

export type CourtScheduleStatus = 'available' | 'booked' | 'maintenance';

export type MatchFormat =
  | 'Tunggal Putra'
  | 'Tunggal Putri'
  | 'Ganda Putra'
  | 'Ganda Putri'
  | 'Ganda Campuran';

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'All Level';

export type SuggestedLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type RallyPointSystem = 15 | 21 | 30;

export type BracketType =
  | 'single_elimination'
  | 'round_robin'
  | 'double_elimination';

export type RegistrationStatus = 'registered' | 'confirmed' | 'cancelled';

export type PaymentMethod = 'QRIS' | 'Transfer Bank' | 'Tunai';

export type PaymentStatus = 'pending' | 'verified' | 'rejected';

export type PaymentState = 'Lunas' | 'Belum lunas';

export type HostRequestStatus = 'pending' | 'approved' | 'rejected';

export interface HostRequest {
  request_id: number;
  user_id: number;
  reason: string | null;
  status: HostRequestStatus;
  reviewed_by: number | null;
  created_at: string;
  reviewed_at: string | null;
  user_name?: string;
  user_email?: string;
  user_phone?: string;
}

// --- Core Tables ---

export interface User {
  user_id: number;
  name: string;
  email: string;
  phone_number: string;
  created_at: string;
  roles: RoleName[];
}

export interface Gor {
  gor_id: number;
  manager_id: number;
  gor_name: string;
  address: string;
  city: string;
  phone_contact: string | null;
  manager_name?: string;
  total_courts?: number;
}

export interface Court {
  court_id: number;
  gor_id: number;
  court_number: string;
  floor_type: string | null;
  hourly_price: number;
}

export interface RedigoEvent {
  event_id: number;
  host_id: number;
  gor_id: number;
  title: string;
  event_type: EventType;
  description: string;
  rules: string | null;
  max_participants: number;
  court_fee: number;
  shuttlecock_fee: number;
  other_fee: number;
  registration_fee?: number;
  status: EventStatus;
  created_at: string;
  host_name?: string;
  gor_name?: string;
  city?: string;
}

export interface CourtSchedule {
  schedule_id: number;
  court_id: number;
  event_id: number | null;
  date: string;
  start_time: string;
  end_time: string;
  status: CourtScheduleStatus;
}

export interface SparringDetail {
  sparring_id: number;
  event_id: number;
  match_format: MatchFormat;
  target_skill_level: SkillLevel | null;
  rally_point_system: RallyPointSystem;
}

export interface TournamentDetail {
  tournament_id: number;
  event_id: number;
  category: string;
  bracket_type: BracketType;
  registration_fee?: number;
  prize_pool: number | null;
}

export interface Registration {
  registration_id: number;
  event_id: number;
  player_id: number;
  registration_date: string;
  registration_status: RegistrationStatus;
}

export interface CostSplit {
  split_id: number;
  registration_id: number;
  amount_due: number;
  created_at: string;
}

export interface Payment {
  payment_id: number;
  registration_id: number;
  amount_paid: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_date: string;
}

export interface LevelRating {
  rating_id: number;
  rater_id: number;
  rated_user_id: number;
  event_id: number;
  skill_score: number;
  sportsmanship_score: number;
  notes: string | null;
  created_at: string;
  rater_name?: string;
  rated_user_name?: string;
  event_title?: string;
}

export interface RatingCandidateItem {
  key: string;
  eventId: number;
  eventTitle: string;
  eventDate: string;
  targetUserId: number;
  targetUserName: string;
  existingRating?: {
    rating_id: number;
    skill_score: number;
    sportsmanship_score: number;
    notes: string | null;
  };
}

export interface CommunityStats {
  total_users: number;
  total_gors: number;
  total_courts: number;
  open_events: number;
}

// --- SQL Views ---

export interface EventQuotaView {
  event_id: number;
  title: string;
  event_type: EventType;
  max_participants: number;
  total_registered: number;
  remaining_quota: number;
}

export interface PaymentStatusView {
  registration_id: number;
  event_id: number;
  player_id: number;
  title: string;
  player_name: string;
  amount_due: number;
  total_verified: number;
  pending_amount: number;
  remaining_due: number;
  payment_state: PaymentState;
  registration_status?: RegistrationStatus;
}

export interface EventCostRecapView {
  event_id: number;
  title: string;
  event_type?: EventType;
  total_cost: number;
  total_participants: number;
  total_billed: number;
  total_collected: number;
  total_outstanding: number;
}

export interface EventListingView {
  event_id: number;
  title: string;
  event_type: EventType;
  gor_name: string;
  city: string;
  event_date: string;
  start_time: string;
  end_time: string;
  target_skill_level: SkillLevel | null;
  remaining_quota: number;
  fee_per_player: number;
}

export interface PlayerRatingSummaryView {
  user_id: number;
  name: string;
  total_ratings: number;
  avg_skill: number;
  avg_sportsmanship: number;
  suggested_level: SuggestedLevel;
}

export interface CourtUsageHistoryView {
  schedule_id: number;
  gor_id: number;
  gor_name: string;
  court_id: number;
  court_number: string;
  date: string;
  start_time: string;
  end_time: string;
  status: CourtScheduleStatus;
  event_id: number | null;
  event_title: string | null;
  event_type: EventType | null;
}

export interface CourtPayload {
  gor_id: number;
  court_number: string;
  floor_type: string;
  hourly_price: number;
}

export interface CourtSchedulePayload {
  court_id: number;
  date: string;
  start_time: string;
  end_time: string;
  status: CourtScheduleStatus;
  event_id?: number | null;
}

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface CreateEventPayload {
  host_id: number;
  gor_id: number;
  court_id: number;
  date: string;
  start_time: string;
  end_time: string;
  title: string;
  event_type: EventType;
  description: string;
  rules?: string;
  max_participants: number;
  court_fee: number;
  shuttlecock_fee: number;
  other_fee: number;
  // Sparring-specific
  match_format?: MatchFormat;
  target_skill_level?: SkillLevel;
  rally_point_system?: RallyPointSystem;
  // Tournament-specific
  registration_fee?: number;
  category?: string;
  bracket_type?: BracketType;
  prize_pool?: number | null;
}

// --- Frontend Auth Session ---

export interface AuthSession {
  user_id: number;
  name: string;
  email: string;
  phone_number: string;
  created_at?: string;
  active_role: RoleName;
  roles: RoleName[];
}
