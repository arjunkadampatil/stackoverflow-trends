const intFmt = new Intl.NumberFormat('en-US');
const compactFmt = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthLongFmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function int(n: number): string {
  return intFmt.format(Math.round(n));
}

export function compact(n: number): string {
  return compactFmt.format(n);
}

/** A share given in percent (0–100): adapts the decimals so tiny shares stay readable. */
export function pct(n: number): string {
  const abs = Math.abs(n);
  const digits = abs === 0 ? 0 : abs < 0.1 ? 3 : abs < 1 ? 2 : 1;
  return `${n.toFixed(digits)}%`;
}

/** A relative change in percent, with an explicit sign: +12.3%, −4.0%. */
export function change(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  const s = `${Math.abs(n) >= 100 ? Math.round(Math.abs(n)) : Math.abs(n).toFixed(1)}%`;
  return n > 0 ? `+${s}` : n < 0 ? `−${s}` : s;
}

function toDate(month: string) {
  return new Date(`${month}-01T00:00:00Z`);
}

export function month(m: string): string {
  return monthFmt.format(toDate(m));
}

export function monthLong(m: string): string {
  return monthLongFmt.format(toDate(m));
}

export function range([a, b]: [string, string]): string {
  return `${month(a)} – ${month(b)}`;
}
