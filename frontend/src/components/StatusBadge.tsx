import type {
  CourtScheduleStatus,
  EventStatus,
  EventType,
  PaymentState,
  PaymentStatus,
  RegistrationStatus,
  RoleName,
  SkillLevel,
} from '../types/redigo';

export type StatusValue =
  | EventStatus
  | EventType
  | RegistrationStatus
  | PaymentStatus
  | PaymentState
  | CourtScheduleStatus
  | RoleName
  | SkillLevel
  | 'pending_verification';

interface BadgeSpec {
  label: string;
  className: string;
  dotClass?: string;
}

const BADGE_MAP: Record<StatusValue, BadgeSpec> = {
  // Event status
  open: {
    label: 'Open',
    className: 'bg-[#EEF6F1] text-[#006633]',
    dotClass: 'bg-[#007A3D]',
  },
  full: {
    label: 'Full',
    className: 'bg-amber-50 text-amber-800',
    dotClass: 'bg-amber-500',
  },
  completed: {
    label: 'Selesai',
    className: 'bg-zinc-100 text-zinc-700',
    dotClass: 'bg-zinc-400',
  },
  cancelled: {
    label: 'Dibatalkan',
    className: 'bg-rose-50 text-rose-700',
    dotClass: 'bg-rose-500',
  },

  // Event type
  sparring: {
    label: 'Sparring',
    className: 'bg-zinc-100 text-zinc-700',
  },
  tournament: {
    label: 'Tournament',
    className: 'bg-[#EEF6F1] text-[#006633]',
  },

  // Registration status
  registered: {
    label: 'Terdaftar',
    className: 'bg-zinc-100 text-zinc-700',
  },
  confirmed: {
    label: 'Terkonfirmasi',
    className: 'bg-[#EEF6F1] text-[#006633]',
  },

  // Payment status & state
  verified: {
    label: 'Verified',
    className: 'bg-[#EEF6F1] text-[#006633]',
    dotClass: 'bg-[#007A3D]',
  },
  pending: {
    label: 'Pending',
    className: 'bg-amber-50 text-amber-800',
    dotClass: 'bg-amber-500',
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-rose-50 text-rose-700',
    dotClass: 'bg-rose-500',
  },
  Lunas: {
    label: 'Lunas',
    className: 'bg-[#EEF6F1] text-[#006633]',
    dotClass: 'bg-[#007A3D]',
  },
  'Belum lunas': {
    label: 'Belum lunas',
    className: 'bg-rose-50 text-rose-700',
    dotClass: 'bg-rose-500',
  },
  pending_verification: {
    label: 'Pending verifikasi',
    className: 'bg-amber-50 text-amber-800',
    dotClass: 'bg-amber-500',
  },

  // Court schedule status
  available: {
    label: 'Available',
    className: 'bg-zinc-100 text-zinc-700',
    dotClass: 'bg-zinc-400',
  },
  booked: {
    label: 'Booked',
    className: 'bg-[#EEF6F1] text-[#006633]',
    dotClass: 'bg-[#007A3D]',
  },
  maintenance: {
    label: 'Maintenance',
    className: 'bg-amber-50 text-amber-800',
    dotClass: 'bg-amber-500',
  },

  // Roles
  player: {
    label: 'Player',
    className: 'bg-[#EEF6F1] text-[#006633]',
  },
  host: {
    label: 'Host',
    className: 'bg-zinc-100 text-zinc-800',
  },
  gor_manager: {
    label: 'GOR Manager',
    className: 'bg-zinc-100 text-zinc-800',
  },
  admin: {
    label: 'Admin',
    className: 'bg-zinc-900 text-white',
  },

  // Skill levels
  Beginner: {
    label: 'Beginner',
    className: 'bg-zinc-100 text-zinc-700',
  },
  Intermediate: {
    label: 'Intermediate',
    className: 'bg-[#EEF6F1] text-[#006633]',
  },
  Advanced: {
    label: 'Advanced',
    className: 'bg-zinc-900 text-white',
  },
  'All Level': {
    label: 'All Level',
    className: 'bg-zinc-100 text-zinc-700',
  },
};

interface StatusBadgeProps {
  status: StatusValue;
  label?: string;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, label, size = 'md' }: StatusBadgeProps) {
  const spec = BADGE_MAP[status];
  const sizeClass =
    size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ${sizeClass} ${spec.className}`}
    >
      {spec.dotClass && (
        <span
          className={`h-1.5 w-1.5 rounded-full shrink-0 ${spec.dotClass}`}
          aria-hidden="true"
        />
      )}
      <span>{label ?? spec.label}</span>
    </span>
  );
}
