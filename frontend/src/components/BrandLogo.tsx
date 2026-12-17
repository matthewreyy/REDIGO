interface BrandLogoProps {
  size?: 'sm' | 'md';
}

export function BrandLogo({ size = 'md' }: BrandLogoProps) {
  const iconBox = size === 'sm' ? 'h-9 w-9' : 'h-10 w-10';
  const svgSize = size === 'sm' ? 18 : 20;
  const wordmark = size === 'sm' ? 'text-xl' : 'text-2xl';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <span
        className={`${iconBox} rounded-full bg-ink text-volt flex items-center justify-center shrink-0 shadow-[0_6px_18px_-6px_rgba(15,23,42,0.45)]`}
        aria-hidden="true"
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 3L7.5 13H16.5L12 3Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M9 13L10 17.5H14L15 13"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="19.5" r="2" fill="currentColor" />
        </svg>
      </span>
      <span
        className={`font-display ${wordmark} font-extrabold tracking-tight text-ink`}
      >
        REDIGO
      </span>
    </div>
  );
}
