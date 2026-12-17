import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  CalendarCheck,
  ChevronDown,
  Compass,
  CreditCard,
  Home,
  LogOut,
  RotateCcw,
  User as UserIcon,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useRedigo } from '../context/RedigoContext';
import { ROLE_LABELS, ROLE_ROUTES } from '../data/mock';
import type { RoleName } from '../types/redigo';
import { getInitials } from '../utils/format';

interface PlayerTopNavLayoutProps {
  mobileTitle?: string;
  children: ReactNode;
}

const DESKTOP_NAV_ITEMS = [
  { to: '/player', label: 'Home', end: true },
  { to: '/player/events', label: 'Find Events', end: false },
  { to: '/player/rankings', label: 'Player Rankings', end: false },
  { to: '/player/activities', label: 'My Activities', end: false },
];

const MOBILE_BOTTOM_NAV = [
  { to: '/player', label: 'Home', icon: Home, end: true },
  { to: '/player/events', label: 'Events', icon: Compass, end: false },
  { to: '/player/activities', label: 'Activities', icon: CalendarCheck, end: false },
  { to: '/player/profile', label: 'Profile', icon: UserIcon, end: false },
];

const QUICK_DEMO_PLAYERS = [
  { userId: 1, name: 'Andi Pratama', note: 'Lunas Rp 35.000' },
  { userId: 3, name: 'Citra Lestari', note: 'Cicilan & Pending' },
  { userId: 5, name: 'Eko Wijaya', note: 'Belum bayar Rp 35.000' },
  { userId: 2, name: 'Budi Santoso', note: 'Multi-Role Player + Host' },
];

export function PlayerTopNavLayout({
  mobileTitle = 'REDIGO',
  children,
}: PlayerTopNavLayoutProps) {
  const navigate = useNavigate();
  const { session, switchActiveRole, switchDemoUser, logout } = useAuth();
  const { resetDemoData } = useRedigo();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/', { replace: true });
  };

  const handleSwitchRole = (role: RoleName) => {
    setMenuOpen(false);
    if (switchActiveRole(role)) {
      navigate(ROLE_ROUTES[role]);
    }
  };

  const handleSwitchDemoPlayer = (userId: number) => {
    setMenuOpen(false);
    switchDemoUser(userId, 'player');
  };

  const otherRoles = session
    ? session.roles.filter((r) => r !== session.active_role)
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7F5] text-zinc-900 pb-16 md:pb-0">
      {/* Desktop & Tablet Top Navbar */}
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-sm border-b border-outline-variant/70">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 lg:h-18 flex items-center justify-between gap-4 lg:gap-8">
          {/* Left: Full Logo on md+, Compact Mark + Page Title on mobile */}
          <div className="flex items-center gap-2.5">
            <div className="hidden md:inline-flex items-center">
              <BrandLogo variant="full" size="md" to="/player" />
            </div>
            <div className="md:hidden inline-flex items-center gap-2">
              <BrandLogo variant="mark" size="sm" to="/player" />
              <span className="font-display text-base font-extrabold text-deep-navy tracking-tight">
                {mobileTitle}
              </span>
            </div>
          </div>

          {/* Center: Horizontal Underline Nav (flush bottom indicator) */}
          <nav
            aria-label="Player navigation"
            className="hidden md:flex items-center gap-5 lg:gap-8 h-full"
          >
            {DESKTOP_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative h-full inline-flex items-center text-xs lg:text-sm font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-primary'
                      : 'text-text-secondary hover:text-deep-navy'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-[-1px] h-[2.5px] rounded-t-full bg-primary-green"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right: User Profile + Switch Role / Demo User Menu */}
          {session && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                className="inline-flex items-center gap-2 py-1.5 px-2.5 rounded-full hover:bg-surface-low transition-colors cursor-pointer"
              >
                <span className="h-8 w-8 rounded-full bg-primary-container text-on-primary-container border border-primary-green/40 flex items-center justify-center text-xs font-bold shrink-0">
                  {getInitials(session.name)}
                </span>
                <span className="hidden sm:inline text-sm font-semibold text-deep-navy max-w-[130px] truncate">
                  {session.name}
                </span>
                <span className="hidden lg:inline text-xs font-semibold text-primary">
                  • {ROLE_LABELS[session.active_role]}
                </span>
                <ChevronDown className="h-4 w-4 text-text-secondary" aria-hidden="true" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-surface border border-outline-variant shadow-[0_14px_36px_-12px_rgba(20,43,53,0.18)] py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-outline-variant">
                    <p className="text-sm font-bold text-deep-navy truncate">
                      {session.name}
                    </p>
                    <p className="text-xs text-text-secondary truncate">
                      {session.email} • {ROLE_LABELS[session.active_role]}
                    </p>
                  </div>

                  {otherRoles.length > 0 && (
                    <div className="py-1.5 border-b border-outline-variant">
                      <p className="px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                        Switch Workspace
                      </p>
                      {otherRoles.map((role) => (
                        <button
                          key={role}
                          type="button"
                          onClick={() => handleSwitchRole(role)}
                          className="w-full px-4 py-2 text-left text-xs font-semibold text-primary hover:bg-surface-low flex items-center gap-2 cursor-pointer"
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Masuk ke {ROLE_LABELS[role]} Dashboard</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Quick Switch Demo Player for testing Lunas / Cicilan / Belum Bayar */}
                  <div className="py-1.5 border-b border-outline-variant">
                    <p className="px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                      Switch Demo Player
                    </p>
                    {QUICK_DEMO_PLAYERS.map((demo) => {
                      const isCurrent = session.user_id === demo.userId;
                      return (
                        <button
                          key={demo.userId}
                          type="button"
                          onClick={() => handleSwitchDemoPlayer(demo.userId)}
                          className={`w-full px-4 py-2 text-left flex items-center justify-between gap-2 hover:bg-surface-low transition-colors cursor-pointer ${
                            isCurrent ? 'bg-surface-low/80' : ''
                          }`}
                        >
                          <div>
                            <p className="text-xs font-semibold text-deep-navy">
                              {demo.name}
                            </p>
                            <p className="text-[11px] text-text-secondary">
                              {demo.note}
                            </p>
                          </div>
                          {isCurrent && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container">
                              Aktif
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="py-1.5 border-b border-outline-variant">
                    <Link
                      to="/player/checkout/event/2"
                      onClick={() => setMenuOpen(false)}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-deep-navy hover:bg-surface-low flex items-center gap-2"
                    >
                      <CreditCard className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>Daftar Platinum Cup (Rp 21.875)</span>
                    </Link>
                    <Link
                      to="/player/profile"
                      onClick={() => setMenuOpen(false)}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-deep-navy hover:bg-surface-low flex items-center gap-2"
                    >
                      <UserIcon className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                      <span>Lihat Profil</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setMenuOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-text-secondary hover:bg-surface-low flex items-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset Data Mock SQL</span>
                    </button>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-error hover:bg-error-container/50 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">{children}</main>

      {/* Mobile Bottom Navigation Bar (4 Tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-outline-variant h-16 grid grid-cols-4"
      >
        {MOBILE_BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-primary' : 'text-text-secondary'
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
