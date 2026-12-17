import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { AuthFooter } from '../components/AuthFooter';
import { BrandLogo } from '../components/BrandLogo';
import { DemoAccountCard } from '../components/DemoAccountCard';
import { LoginForm } from '../components/LoginForm';
import { useAuth } from '../context/AuthContext';
import {
  DEMO_ACCOUNT_PRESETS,
  DEMO_EMAIL_BY_ROLE,
  ROLE_ROUTES,
} from '../data/mock';
import type { DemoAccountPreset, RoleName } from '../types/redigo';

export function LoginPage() {
  const navigate = useNavigate();
  const { loginWithRole } = useAuth();

  const [selectedRole, setSelectedRole] = useState<RoleName>('player');
  const [email, setEmail] = useState<string>(DEMO_EMAIL_BY_ROLE.player);
  const [password, setPassword] = useState<string>('redigo-demo-2026');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSelectRole = (role: RoleName) => {
    setSelectedRole(role);
    setEmail(DEMO_EMAIL_BY_ROLE[role]);
    setErrorMessage(null);
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (errorMessage) setErrorMessage(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = loginWithRole(email, selectedRole);
    if (!result.ok) {
      setErrorMessage(result.error ?? 'Gagal masuk ke workspace.');
      return;
    }
    navigate(ROLE_ROUTES[selectedRole], { replace: true });
  };

  const handleQuickLogin = (account: DemoAccountPreset) => {
    setSelectedRole(account.defaultRole);
    setEmail(account.email);
    setErrorMessage(null);

    const result = loginWithRole(account.email, account.defaultRole);
    if (!result.ok) {
      setErrorMessage(result.error ?? 'Gagal masuk ke akun demo.');
      return;
    }
    navigate(ROLE_ROUTES[account.defaultRole], { replace: true });
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex flex-col justify-between bg-canvas">
      <AmbientBackdrop />

      {/* Top Brand Header */}
      <header className="relative z-10 max-w-[1280px] w-full mx-auto px-5 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between gap-4">
        <BrandLogo />
        <span className="px-3.5 sm:px-4 py-1.5 rounded-full bg-surface/80 backdrop-blur-md text-[11px] sm:text-xs font-semibold tracking-wide text-ink/70 shadow-badge truncate">
          Malang Badminton Network • GOR Platinum
        </span>
      </header>

      {/* Main Split 2-Column Content (Vertical Stack on Mobile) */}
      <main className="relative z-10 max-w-[1280px] w-full mx-auto px-5 sm:px-10 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
        {/* Left Column: Login Form */}
        <section aria-label="Sign in" className="lg:col-span-6">
          <LoginForm
            email={email}
            password={password}
            selectedRole={selectedRole}
            errorMessage={errorMessage}
            onEmailChange={handleEmailChange}
            onPasswordChange={setPassword}
            onSelectRole={handleSelectRole}
            onSubmit={handleSubmit}
          />
        </section>

        {/* Right Column: One-Tap Demo Accounts */}
        <section
          aria-label="One-tap demo accounts"
          className="lg:col-span-6 flex flex-col gap-4 sm:gap-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-ink/50">
              One-Tap Demo Accounts
            </span>
            <span className="text-xs font-semibold text-primary-green">
              Instant Workspace Jump
            </span>
          </div>

          <div className="flex flex-col gap-3 sm:gap-3.5">
            {DEMO_ACCOUNT_PRESETS.map((account) => {
              const isHighlighted = selectedRole === account.defaultRole;
              return (
                <DemoAccountCard
                  key={account.user_id}
                  account={account}
                  isHighlighted={isHighlighted}
                  onQuickLogin={handleQuickLogin}
                />
              );
            })}
          </div>
        </section>
      </main>

      <AuthFooter />
    </div>
  );
}
