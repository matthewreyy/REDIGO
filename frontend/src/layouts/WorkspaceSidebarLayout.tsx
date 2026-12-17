import type { ReactNode } from 'react';
import { ArrowLeftRight, LogOut } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS, ROLE_ROUTES } from '../data/mock';
import type { RoleName } from '../types/redigo';

export interface SidebarNavItem {
  id?: string;
  to?: string;
  label: string;
  end?: boolean;
  badgeCount?: number;
}

interface WorkspaceSidebarLayoutProps {
  workspaceTitle: string;
  contextSubtitle: string;
  navItems: SidebarNavItem[];
  activeTabId?: string;
  onSelectTab?: (id: string) => void;
  children: ReactNode;
}

export function WorkspaceSidebarLayout({
  workspaceTitle,
  contextSubtitle,
  navItems,
  activeTabId,
  onSelectTab,
  children,
}: WorkspaceSidebarLayoutProps) {
  const navigate = useNavigate();
  const { session, switchActiveRole, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const handleSwitchRole = (role: RoleName) => {
    if (switchActiveRole(role)) {
      navigate(ROLE_ROUTES[role]);
    }
  };

  const otherRoles = session
    ? session.roles.filter((r) => r !== session.active_role)
    : [];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F6F8F6] text-zinc-900">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-[#EDF4F0] border-r border-zinc-200/80 p-6 flex-col justify-between sticky top-0 h-screen">
        <div className="flex flex-col gap-8">
          <BrandLogo
            variant="full"
            size="sm"
            to={session ? ROLE_ROUTES[session.active_role] : '/'}
          />

          <nav aria-label={workspaceTitle} className="flex flex-col gap-1">
            {navItems.map((item) => {
              const key = item.id ?? item.to ?? item.label;

              if (item.id && onSelectTab) {
                const isActive = activeTabId === item.id;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectTab(item.id!)}
                    className={`py-2.5 border-l-2 pl-3 pr-2 text-left text-sm font-semibold transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isActive
                        ? 'border-emerald-brand text-emerald-brand bg-white/60 rounded-r-lg'
                        : 'border-transparent text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <span>{item.label}</span>
                    {typeof item.badgeCount === 'number' &&
                      item.badgeCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold tabular-nums">
                          {item.badgeCount}
                        </span>
                      )}
                  </button>
                );
              }

              return (
                <NavLink
                  key={key}
                  to={item.to ?? '#'}
                  end={item.end}
                  className={({ isActive }) =>
                    `py-2.5 border-l-2 pl-3 pr-2 text-sm font-semibold transition-colors flex items-center justify-between gap-2 ${
                      isActive
                        ? 'border-emerald-brand text-emerald-brand bg-white/60 rounded-r-lg'
                        : 'border-transparent text-zinc-600 hover:text-zinc-900'
                    }`
                  }
                >
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="pt-5 border-t border-zinc-200/80 flex flex-col gap-3">
          <div>
            <p className="text-sm font-semibold text-zinc-900 truncate">
              {session?.name ?? 'User'}
            </p>
            <p className="text-xs text-zinc-500 truncate">{contextSubtitle}</p>
          </div>

          {otherRoles.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => handleSwitchRole(role)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-brand hover:underline cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Beralih ke {ROLE_LABELS[role]}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (Desktop minimal workspace bar; Tablet/Mobile holds logo + horizontal tabs) */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-zinc-200/80 px-4 sm:px-6 lg:px-8">
          <div className="h-14 lg:h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="lg:hidden flex items-center gap-2">
                <BrandLogo
                  variant="mark"
                  size="sm"
                  to={session ? ROLE_ROUTES[session.active_role] : '/'}
                />
                <span className="font-display text-sm font-bold text-zinc-900 truncate">
                  {workspaceTitle}
                </span>
              </div>
              <span className="hidden lg:inline text-sm font-semibold text-zinc-700 truncate">
                {workspaceTitle}
              </span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              {otherRoles.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleSwitchRole(role)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EEF4F0] border border-[#C7DBCF] text-xs font-semibold text-emerald-brand hover:bg-emerald-brand hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    Beralih ke {ROLE_LABELS[role]}
                  </span>
                  <span className="sm:hidden">{ROLE_LABELS[role]}</span>
                </button>
              ))}
              {session && (
                <span className="text-xs font-medium text-zinc-500 hidden md:inline">
                  {session.name}
                </span>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="lg:hidden inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>

          {/* Horizontal Tab Strip on Tablet / Mobile */}
          <nav
            aria-label={`${workspaceTitle} mobile navigation`}
            className="lg:hidden flex items-center gap-5 overflow-x-auto pb-0 -mb-px"
          >
            {navItems.map((item) => {
              const key = item.id ?? item.to ?? item.label;
              if (item.id && onSelectTab) {
                const isActive = activeTabId === item.id;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectTab(item.id!)}
                    className={`relative pb-2.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      isActive
                        ? 'text-emerald-brand'
                        : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    <span>{item.label}</span>
                    {typeof item.badgeCount === 'number' &&
                      item.badgeCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold tabular-nums">
                          {item.badgeCount}
                        </span>
                      )}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-emerald-brand"
                      />
                    )}
                  </button>
                );
              }
              return (
                <NavLink
                  key={key}
                  to={item.to ?? '#'}
                  end={item.end}
                  className={({ isActive }) =>
                    `pb-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                      isActive
                        ? 'border-emerald-brand text-emerald-brand'
                        : 'border-transparent text-zinc-500 hover:text-zinc-900'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </header>

        <main className="flex-1 flex flex-col">{children}</main>
      </div>
    </div>
  );
}
