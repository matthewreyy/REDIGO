// Currency & Indonesian date formatting helpers

export function formatRupiah(amount: number): string {
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.005;
  const formatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(isWhole ? Math.round(amount) : amount);

  return `Rp ${formatted}`;
}

export function formatDateId(dateInput: string): string {
  if (!dateInput) return '-';
  const normalized =
    dateInput.length === 10 ? `${dateInput}T00:00:00` : dateInput;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return dateInput;

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateWithDayId(dateInput: string): string {
  if (!dateInput) return '-';
  const normalized =
    dateInput.length === 10 ? `${dateInput}T00:00:00` : dateInput;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return dateInput;

  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeId(dateInput: string): string {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return dateInput;

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getDatePartsId(dateInput: string): {
  weekday: string;
  day: string;
  month: string;
} {
  if (!dateInput) return { weekday: '---', day: '--', month: '---' };
  const normalized =
    dateInput.length === 10 ? `${dateInput}T00:00:00` : dateInput;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return { weekday: '---', day: '--', month: '---' };
  }

  const weekday = new Intl.DateTimeFormat('id-ID', { weekday: 'short' })
    .format(date)
    .replace('.', '')
    .toUpperCase();
  const day = new Intl.DateTimeFormat('id-ID', { day: '2-digit' }).format(date);
  const month = new Intl.DateTimeFormat('id-ID', { month: 'short' })
    .format(date)
    .replace('.', '')
    .toUpperCase();

  return { weekday, day, month };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
