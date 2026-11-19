export const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');

export const ksh = (n: number): string => `KSh ${fmt(n)}`;

/** Digits only, capped, for number inputs held as strings. */
export const digits = (v: string, max = 7): string => v.replace(/[^0-9]/g, '').slice(0, max);

export const num = (v: string | number | undefined | null): number => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  return parseInt(String(v ?? '').replace(/[^0-9]/g, ''), 10) || 0;
};

export const uid = (prefix = ''): string =>
  prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const slugify = (s: string): string =>
  s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const monthKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-KE', { hour: 'numeric', minute: '2-digit' });
}
