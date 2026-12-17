import type { ReactNode } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

interface CheckoutLayoutProps {
  backTo: string;
  backLabel?: string;
  children: ReactNode;
}

export function CheckoutLayout({
  backTo,
  backLabel = 'Back',
  children,
}: CheckoutLayoutProps) {
  const { session } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-surface text-deep-navy pb-24 md:pb-0">
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-sm border-b border-outline-variant/70">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-20 flex items-center justify-between gap-4">
          <Link
            to={backTo}
            className="inline-flex items-center gap-1.5 text-xs md:text-sm font-semibold text-text-secondary hover:text-deep-navy transition-colors"
          >
            <ArrowLeft className="h-4 w-4 md:h-5 md:w-5" aria-hidden="true" />
            <span>{backLabel}</span>
          </Link>

          <div className="hidden sm:inline-flex">
            <BrandLogo variant="full" size="sm" to="/player" />
          </div>
          <div className="sm:hidden inline-flex">
            <BrandLogo variant="mark" size="sm" to="/player" />
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
            <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="hidden sm:inline max-w-[140px] truncate">
              {session?.name ?? 'Secure Checkout'}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">{children}</main>
    </div>
  );
}
