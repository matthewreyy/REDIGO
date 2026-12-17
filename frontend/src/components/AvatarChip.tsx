import { getInitials } from '../utils/format';

interface AvatarChipProps {
  userId?: number;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'neutral' | 'dark';
}

const SIZE_CLASSES: Record<NonNullable<AvatarChipProps['size']>, string> = {
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-12 w-12 text-sm',
};

export function AvatarChip({
  name,
  size = 'sm',
  tone = 'neutral',
}: AvatarChipProps) {
  const toneClass =
    tone === 'dark'
      ? 'bg-white/15 text-white border border-white/15'
      : 'bg-[#EEF5F0] text-[#0F241D] border border-zinc-200/80';

  return (
    <span
      className={`${SIZE_CLASSES[size]} ${toneClass} rounded-full inline-flex items-center justify-center font-display font-bold shrink-0 select-none`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
