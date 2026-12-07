import type { BillItem, DiscountType } from './types';

export function discountAmount(item: Pick<BillItem, 'billedPrice' | 'qty' | 'discountType' | 'discountValue'>): number {
  const gross = item.billedPrice * item.qty;
  if (item.discountType === 'percent') return Math.round((gross * item.discountValue) / 100);
  if (item.discountType === 'fixed') return Math.min(gross, Math.round(item.discountValue));
  return 0;
}

export function lineTotal(item: Pick<BillItem, 'billedPrice' | 'qty' | 'discountType' | 'discountValue'>): number {
  return Math.max(0, item.billedPrice * item.qty - discountAmount(item));
}

export function billTotals(items: BillItem[]): { subtotal: number; totalDiscount: number; total: number } {
  const subtotal = items.reduce((s, i) => s + i.billedPrice * i.qty, 0);
  const totalDiscount = items.reduce((s, i) => s + discountAmount(i), 0);
  return { subtotal, totalDiscount, total: Math.max(0, subtotal - totalDiscount) };
}

export function inr(n: number): string {
  return '₹' + Number(n || 0).toLocaleString('en-IN');
}

// ---------------------------------------------------------------------------
// Dates are LOCAL dates, not UTC. Bill dates are stored as ISO strings
// (UTC), but "today" for the shop means midnight to midnight in the
// shop's local time. Using toISOString() here used to count a bill made
// at, say, 2am IST as the previous day, because 2am IST is 8:30pm UTC
// the day before — and Today's Sales then reset at 5:30am IST instead
// of midnight. All helpers below use the local calendar day, so
// Today's Sales / Bills Generated today reset to 0 at local midnight
// automatically: tomorrow there are simply no bills dated tomorrow yet,
// so the totals are 0. No stored counter and no manual reset is needed.
// This works the same in localStorage mode and Supabase shared mode,
// because both store the same ISO bill date and compare it the same way.
// ---------------------------------------------------------------------------

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Local YYYY-MM-DD for a Date, e.g. 2026-12-07. */
export function localDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Today's date in the shop's local time, YYYY-MM-DD. */
export function todayISO(): string {
  return localDateString(new Date());
}

/** This month in the shop's local time, YYYY-MM. */
export function currentMonthISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** True when the bill's ISO date falls on the given local day (YYYY-MM-DD). */
export function isSameDay(iso: string, day: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return localDateString(d) === day;
}

/** True when the bill's ISO date falls in the given local month (YYYY-MM). */
export function isSameMonth(iso: string, yearMonth: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}` === yearMonth;
}

export function discountLabel(type: DiscountType, value: number): string {
  if (type === 'percent') return `${value}% off`;
  if (type === 'fixed') return `₹${value} off`;
  return 'No discount';
}
