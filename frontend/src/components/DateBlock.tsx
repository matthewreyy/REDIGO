import { getDatePartsId } from '../utils/format';

interface DateBlockProps {
  date: string;
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
}

export function DateBlock({
  date,
  variant = 'light',
  size = 'md',
}: DateBlockProps) {
  const { weekday, day, month } = getDatePartsId(date);
  const isDark = variant === 'dark';

  return (
    <div
      className={`inline-flex flex-col items-center justify-center leading-none shrink-0 select-none ${
        size === 'sm' ? 'w-11' : 'w-12'
      }`}
    >
      <span
        className={`text-[10px] font-semibold tracking-wider ${
          isDark ? 'text-zinc-400' : 'text-zinc-500'
        }`}
      >
        {weekday}
      </span>
      <span
        className={`font-display font-bold tabular-nums my-0.5 ${
          size === 'sm' ? 'text-lg' : 'text-xl'
        } ${isDark ? 'text-white' : 'text-zinc-900'}`}
      >
        {day}
      </span>
      <span
        className={`text-[10px] font-semibold tracking-wider ${
          isDark ? 'text-zinc-400' : 'text-zinc-500'
        }`}
      >
        {month}
      </span>
    </div>
  );
}
