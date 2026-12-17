import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  CalendarCheck,
  ChevronDown,
  Compass,
  Home,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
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

const DEMO_ACCOUNTS = [
  { name: 'Andi Pratama', email: 'andi@mail.com', roleLabel: 'Player' },
  { name: 'Budi Santoso', email: 'budi@mail.com', roleLabel: 'Player + Host' },
  { name: 'Dewi Anggraini', email: 'dewi@mail.com', roleLabel: 'GOR Manager' },
  { name: 'Admin Redigo', email: 'admin@redigo.id', roleLabel: 'Admin' },
];

export function PlayerTopNavLayout({
  mobileTitle = 'REDIGO',
  children,
}: PlayerTopNavLayoutProps) {
  const navigate = useNavigate();
  const { session, switchActiveRole, switchDemoAccount, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [switchingEmail, setSwitchingEmail] = useState<string | null>(null);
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

  const handleSwitchDemoAccount = async (email: string) => {
    setSwitchingEmail(email);
    const res = await switchDemoAccount(email);
    setSwitchingEmail(null);
    setMenuOpen(false);
    if (res.ok && res.session) {
      navigate(ROLE_ROUTES[res.session.active_role], { replace: true });
    }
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

          {/* Center: Horizontal Nav with Underline directly below link text */}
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
                  `inline-flex items-center text-xs lg:text-sm font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-[#007A3D] underline underline-offset-[6px] decoration-2 decoration-[#007A3D]'
                      : 'text-text-secondary hover:text-deep-navy'
                  }`
                }
              >
                {item.label}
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

                  <div className="py-1.5 border-b border-outline-variant">
                    <p className="px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                      Switch Akun Demo
                    </p>
                    {DEMO_ACCOUNTS.map((demo) => {
                      const isCurrent =
                        session.email.toLowerCase() ===
                        demo.email.toLowerCase();
                      const isBusy = switchingEmail === demo.email;
                      return (
                        <button
                          key={demo.email}
                          type="button"
                          disabled={isCurrent || switchingEmail !== null}
                          onClick={() => void handleSwitchDemoAccount(demo.email)}
                          className={`w-full px-4 py-1.5 text-left flex items-center justify-between gap-2 transition-colors ${
                            isCurrent
                              ? 'bg-surface-low/80 cursor-default'
                              : 'hover:bg-surface-low cursor-pointer disabled:opacity-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-deep-navy truncate">
                              {demo.name}
                            </p>
                            <p className="text-[11px] text-text-secondary truncate">
                              {demo.roleLabel}
                            </p>
                          </div>
                          {isCurrent ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container shrink-0">
                              Aktif
                            </span>
                          ) : isBusy ? (
                            <span className="text-[10px] font-medium text-text-secondary shrink-0">
                              ...
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  <div className="py-1.5 border-b border-outline-variant">
                    <Link
                      to="/player/profile"
                      onClick={() => setMenuOpen(false)}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-deep-navy hover:bg-surface-low flex items-center gap-2"
                    >
                      <UserIcon className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                      <span>Lihat Profil</span>
                    </Link>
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
