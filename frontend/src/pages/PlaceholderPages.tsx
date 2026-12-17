import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import { PlayerTopNavLayout } from '../layouts/PlayerTopNavLayout';
import {
  WorkspaceSidebarLayout,
  type SidebarNavItem,
} from '../layouts/WorkspaceSidebarLayout';
import type { RoleName } from '../types/redigo';
import { formatDateWithDayId, formatRupiah } from '../utils/format';

interface PlayerPlaceholderProps {
  title: string;
  subtitle: string;
  showQuickEvents?: boolean;
}

export function PlayerPlaceholderPage({
  title,
  subtitle,
  showQuickEvents = false,
}: PlayerPlaceholderProps) {
  const { session } = useAuth();
  const { getEventListing, getPaymentStatus } = useRedigo();
  const openEvents = getEventListing();
  const myPayments = session
    ? getPaymentStatus().filter((p) => p.player_id === session.user_id)
    : [];

  return (
    <PlayerTopNavLayout mobileTitle={title}>
      <section className="w-full bg-surface-low border-b border-outline-variant py-8 lg:py-10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-2">
          <span className="self-start px-2.5 py-0.5 rounded-full bg-electric-lime text-on-electric-lime text-xs font-semibold">
            Batch Berikutnya • Preview Shell
          </span>
          <h1 className="font-display text-2xl lg:text-4xl font-bold text-deep-navy tracking-tight">
            {title}
          </h1>
          <p className="text-sm lg:text-base text-text-secondary max-w-2xl">
            {subtitle}
          </p>
        </div>
      </section>

      <section className="w-full bg-surface py-8 lg:py-10 flex-1">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/player/activities"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-sm bg-primary text-on-primary text-sm font-semibold hover:bg-primary-green hover:text-on-primary-green transition-colors"
            >
              Buka My Activities ({myPayments.length} tagihan)
            </Link>
            {openEvents[0] && (
              <Link
                to={`/player/checkout/event/${openEvents[0].event_id}`}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-sm border border-outline-variant text-deep-navy text-sm font-semibold hover:bg-surface-low transition-colors"
              >
                Daftar &amp; Checkout: {openEvents[0].title} (
                {formatRupiah(openEvents[0].fee_per_player)})
              </Link>
            )}
          </div>

          {showQuickEvents && openEvents.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="font-display text-lg font-bold text-deep-navy">
                Kegiatan Terbuka
              </h2>
              <div className="divide-y divide-outline-variant border-y border-outline-variant">
                {openEvents.map((ev) => (
                  <div
                    key={ev.event_id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <StatusBadge status={ev.event_type} size="sm" />
                        <span className="text-xs font-semibold text-primary">
                          Sisa {ev.remaining_quota} slot
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-deep-navy">
                        {ev.title}
                      </h3>
                      <p className="text-sm text-text-secondary">
                        {ev.gor_name}, {ev.city} •{' '}
                        {formatDateWithDayId(ev.event_date)} ({ev.start_time}–
                        {ev.end_time})
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-semibold text-deep-navy tabular-nums">
                        {formatRupiah(ev.fee_per_player)} / pemain
                      </span>
                      <Link
                        to={`/player/checkout/event/${ev.event_id}`}
                        className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-sm bg-primary text-on-primary text-xs font-semibold hover:bg-primary-green hover:text-on-primary-green transition-colors"
                      >
                        Daftar &amp; Bayar
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </PlayerTopNavLayout>
  );
}

const ROLE_SIDEBAR_CONFIG: Record<
  Exclude<RoleName, 'player'>,
  {
    workspaceTitle: string;
    contextSubtitle: string;
    navItems: SidebarNavItem[];
    description: string;
  }
> = {
  host: {
    workspaceTitle: 'Host Workspace',
    contextSubtitle: 'Event Host • REDIGO',
    navItems: [{ to: '/host', label: 'Overview', end: true }],
    description:
      'Kelola kegiatan sparring & turnamen, verifikasi pembayaran peserta, dan pantau rekap biaya pada batch berikutnya.',
  },
  gor_manager: {
    workspaceTitle: 'GOR Management — GOR Platinum',
    contextSubtitle: 'GOR Platinum, Malang',
    navItems: [{ to: '/gor', label: 'Courts & Schedule', end: true }],
    description:
      'Kelola lapangan A1/A2/B1, jadwal slot anti-bentrok, dan riwayat pemakaian lapangan pada batch berikutnya.',
  },
  admin: {
    workspaceTitle: 'Administration',
    contextSubtitle: 'Admin • Full Access',
    navItems: [{ to: '/admin', label: 'Manage Users & Roles', end: true }],
    description:
      'Kelola multi-role pengguna dan moderasi kegiatan lintas GOR pada batch berikutnya.',
  },
};

export function RoleWorkspacePlaceholderPage({
  role,
}: {
  role: Exclude<RoleName, 'player'>;
}) {
  const { session } = useAuth();
  const config = ROLE_SIDEBAR_CONFIG[role];

  return (
    <WorkspaceSidebarLayout
      workspaceTitle={config.workspaceTitle}
      contextSubtitle={config.contextSubtitle}
      navItems={config.navItems}
    >
      <section className="w-full bg-background px-4 sm:px-6 lg:px-8 py-10 border-b border-outline-variant">
        <div className="max-w-[1040px] flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <StatusBadge status={role} />
            <span className="text-xs font-semibold text-text-secondary">
              Workspace Shell Siap
            </span>
          </div>
          <h1 className="font-display text-2xl lg:text-4xl font-bold text-deep-navy tracking-tight">
            Halo, {session?.name ?? 'User'}
          </h1>
          <p className="text-sm lg:text-base text-text-secondary max-w-2xl">
            {config.description}
          </p>
        </div>
      </section>

      <section className="w-full bg-surface px-4 sm:px-6 lg:px-8 py-8 flex-1">
        <div className="max-w-[1040px] divide-y divide-outline-variant border-y border-outline-variant text-sm">
          <div className="py-3.5 flex justify-between gap-4">
            <span className="text-text-secondary">Email Terdaftar</span>
            <span className="font-semibold text-deep-navy">
              {session?.email}
            </span>
          </div>
          <div className="py-3.5 flex justify-between gap-4">
            <span className="text-text-secondary">Role Dimiliki</span>
            <div className="flex flex-wrap gap-1.5">
              {session?.roles.map((r) => (
                <StatusBadge key={r} status={r} size="sm" />
              ))}
            </div>
          </div>
        </div>
      </section>
    </WorkspaceSidebarLayout>
  );
}
