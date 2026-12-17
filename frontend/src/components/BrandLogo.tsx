import { Link } from 'react-router-dom';

interface BrandLogoProps {
  variant?: 'full' | 'mark';
  size?: 'sm' | 'md' | 'lg';
  to?: string;
  className?: string;
}

const FULL_HEIGHT: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-8',
  md: 'h-9',
  lg: 'h-10 sm:h-11',
};

const MARK_SIZE: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
};

export function BrandLogo({
  variant = 'full',
  size = 'md',
  to,
  className = '',
}: BrandLogoProps) {
  const src =
    variant === 'mark' ? '/images/redigo-mark.png' : '/images/redigo-logo.png';
  const sizeClass = variant === 'mark' ? MARK_SIZE[size] : `${FULL_HEIGHT[size]} w-auto`;

  const image = (
    <img
      src={src}
      alt="REDIGO"
      className={`${sizeClass} object-contain select-none ${className}`}
    />
  );

  if (to) {
    return (
      <Link
        to={to}
        aria-label="REDIGO Home"
        className="inline-flex items-center shrink-0 focus:outline-none"
      >
        {image}
      </Link>
    );
  }

  return <span className="inline-flex items-center shrink-0">{image}</span>;
}
