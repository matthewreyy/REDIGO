import { ArrowRight } from 'lucide-react';
import type { DemoAccountPreset } from '../types/redigo';

interface DemoAccountCardProps {
  account: DemoAccountPreset;
  isHighlighted: boolean;
  onQuickLogin: (account: DemoAccountPreset) => void;
}

const AVATAR_STYLES: Record<DemoAccountPreset['avatarTone'], string> = {
  mint: 'bg-primary-container text-on-primary-container ring-1 ring-primary-green/25',
  volt: 'bg-electric-lime/70 text-deep-navy ring-1 ring-ink/10',
  sky: 'bg-supporting-accent/25 text-deep-navy ring-1 ring-supporting-accent/40',
  dark: 'bg-ink text-volt',
};

const HOVER_SHADOW: Record<DemoAccountPreset['avatarTone'], string> = {
  mint: 'hover:shadow-card-volt',
  volt: 'hover:shadow-card-volt',
  sky: 'hover:shadow-card-mint',
  dark: 'hover:shadow-card-ink',
};

export function DemoAccountCard({
  account,
  isHighlighted,
  onQuickLogin,
}: DemoAccountCardProps) {
  return (
    <button
      type="button"
      onClick={() => onQuickLogin(account)}
      className={`group w-full text-left px-4 sm:px-6 py-3.5 sm:py-4 rounded-3xl sm:rounded-full bg-surface/90 backdrop-blur-md shadow-card ${HOVER_SHADOW[account.avatarTone]} flex items-center justify-between gap-3 sm:gap-4 transition-all cursor-pointer ${
        isHighlighted
          ? 'ring-2 ring-volt/85 shadow-card-volt'
          : 'ring-1 ring-ink/[0.04]'
      }`}
    >
      <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
        <span
          className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full flex items-center justify-center font-display font-extrabold text-xs sm:text-sm tracking-tight shrink-0 ${AVATAR_STYLES[account.avatarTone]}`}
          aria-hidden="true"
        >
          {account.initials}
        </span>
        <div className="min-w-0">
          <p className="font-display font-bold text-sm sm:text-base text-ink truncate">
            {account.headline}
          </p>
          <p className="text-xs text-ink/60 truncate mt-0.5">
            {account.subtitle}
          </p>
        </div>
      </div>

      <span
        className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition-colors ${
          isHighlighted
            ? 'bg-volt text-ink shadow-[0_8px_20px_-6px_rgba(200,250,0,0.7)]'
            : 'bg-mint/15 text-ink group-hover:bg-mint/25'
        }`}
      >
        <span>Enter</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </button>
  );
}
