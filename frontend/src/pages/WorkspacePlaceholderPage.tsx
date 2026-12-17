import { ArrowLeftRight, LogOut, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AuthFooter } from '../components/AuthFooter';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS, ROLE_ROUTES } from '../data/mock';
import type { RoleName } from '../types/redigo';

interface WorkspacePlaceholderPageProps {
  expectedRole: RoleName;
}

const WORKSPACE_DESCRIPTION: Record<RoleName, string> = {
  player: 'Temukan sparring & turnamen terbuka, daftar sesi, dan kelola pembayaran split-bill Anda.',
  host: 'Buat kegiatan sparring atau turnamen, verifikasi pembayaran peserta, dan pantau rekap biaya.',
  gor_manager: 'Kelola lapangan GOR Platinum, jadwal slot anti-bentrok, dan riwayat penggunaan lapangan.',
  admin: 'Kelola peran pengguna multi-role, moderasi kegiatan lintas GOR, dan pengawasan platform.',
};

export function WorkspacePlaceholderPage({
  expectedRole,
}: WorkspacePlaceholderPageProps) {
  const navigate = useNavigate();
  const { session, switchActiveRole, logout } = useAuth();

  if (!session) return null;

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const handleSwitchRole = (targetRole: RoleName) => {
    if (switchActiveRole(targetRole)) {
      navigate(ROLE_ROUTES[targetRole], { replace: true });
    }
  };

  const otherRoles = session.roles.filter((r) => r !== expectedRole);

  return (
    <div className="min-h-screen flex flex-col justify-between bg-canvas">
      <header className="sticky top-4 z-30 max-w-[1280px] w-full mx-auto px-5 sm:px-8 pt-4">
        <div className="px-5 sm:px-6 py-3 rounded-full bg-surface/85 backdrop-blur-xl shadow-badge flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" />
            <span className="hidden sm:inline-flex px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-bold whitespace-nowrap">
              {ROLE_LABELS[expectedRole]} Workspace
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {otherRoles.map((targetRole) => (
              <button
                key={targetRole}
                type="button"
                onClick={() => handleSwitchRole(targetRole)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-volt text-ink text-xs font-bold hover:brightness-95 transition-all cursor-pointer whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Switch to {ROLE_LABELS[targetRole]}</span>
              </button>
            ))}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ink/5 hover:bg-coral/15 text-xs font-bold text-ink transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[960px] w-full mx-auto px-5 sm:px-10 py-14">
        <div className="p-8 sm:p-10 rounded-[32px] bg-surface shadow-card flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-volt text-ink text-xs font-extrabold uppercase tracking-wide">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Active Role: {ROLE_LABELS[session.active_role]}
            </span>
            <span className="px-3.5 py-1 rounded-full bg-mint/15 text-ink text-xs font-bold">
              Route: {ROLE_ROUTES[expectedRole]}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
              Halo, {session.name}
            </h1>
            <p className="text-sm sm:text-base text-ink/65 max-w-2xl leading-relaxed">
              {WORKSPACE_DESCRIPTION[expectedRole]}
            </p>
          </div>

          <div className="pt-5 border-t border-outline-variant/60 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-ink/45 block">
                Email Terdaftar
              </span>
              <span className="font-semibold text-ink mt-1 block">
                {session.email}
              </span>
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-ink/45 block">
                User ID (SQL)
              </span>
              <span className="font-semibold text-ink tabular-nums mt-1 block">
                #{session.user_id}
              </span>
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-ink/45 block">
                Role Dimiliki
              </span>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {session.roles.map((r) => (
                  <span
                    key={r}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      r === session.active_role
                        ? 'bg-ink text-white'
                        : 'bg-surface-mid text-deep-navy'
                    }`}
                  >
                    {r}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <p className="text-xs text-ink/50">
            Placeholder dashboard ini siap dikembangkan pada tahap halaman berikutnya.
          </p>
        </div>
      </main>

      <AuthFooter />
    </div>
  );
}
