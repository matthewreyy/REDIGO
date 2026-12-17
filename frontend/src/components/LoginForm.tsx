import type { FormEvent } from 'react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import type { RoleName } from '../types/redigo';
import { RoleSelector } from './RoleSelector';

interface LoginFormProps {
  email: string;
  password: string;
  selectedRole: RoleName;
  errorMessage: string | null;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSelectRole: (role: RoleName) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function LoginForm({
  email,
  password,
  selectedRole,
  errorMessage,
  onEmailChange,
  onPasswordChange,
  onSelectRole,
  onSubmit,
}: LoginFormProps) {
  return (
    <div className="flex flex-col gap-6 sm:gap-7">
      <div className="flex flex-col gap-3">
        <span className="self-start px-3.5 py-1 rounded-full bg-mint/15 text-ink text-xs font-bold uppercase tracking-wider">
          Instant Role Routing
        </span>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-ink leading-[1.08]">
          Play. Host.
          <br />
          Manage Courts.
        </h1>
        <p className="text-sm sm:text-base text-ink/65 max-w-md leading-relaxed">
          Matchmaking bulu tangkis cepat, split-bill transparan, dan penjadwalan
          lapangan anti-bentrok di Malang.
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4 sm:gap-5 max-w-md">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-email"
            className="text-xs font-bold uppercase tracking-wider text-ink/50"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder="andi@mail.com"
            className="w-full px-5 py-3.5 rounded-full bg-surface shadow-pill border border-transparent focus:border-volt focus:outline-none focus:ring-2 focus:ring-volt text-sm font-medium text-ink placeholder:text-ink/35 transition-shadow"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-password"
            className="text-xs font-bold uppercase tracking-wider text-ink/50"
          >
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder="••••••••••••"
            className="w-full px-5 py-3.5 rounded-full bg-surface shadow-pill border border-transparent focus:border-volt focus:outline-none focus:ring-2 focus:ring-volt text-sm font-medium text-ink placeholder:text-ink/35 transition-shadow"
          />
        </div>

        <RoleSelector
          selectedRole={selectedRole}
          onSelectRole={onSelectRole}
        />

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-error-container text-on-error-container text-xs font-semibold"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <button
          type="submit"
          className="mt-1 w-full inline-flex items-center justify-center gap-2 px-7 py-4 rounded-full bg-volt text-ink font-display font-bold text-sm sm:text-base shadow-volt-cta hover:brightness-95 active:scale-[0.99] transition-all cursor-pointer"
        >
          <span>Sign In &amp; Enter Workspace</span>
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
