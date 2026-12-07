export interface DateRangeValue {
  start: Date;
  end: Date;
}

const DAY_MS = 86_400_000;

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function monthStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function monthEnd(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

export function addDays(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

export function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export function shiftMonthsClamped(date: Date, amount: number): Date {
  const targetYear = date.getFullYear();
  const targetMonth = date.getMonth() + amount;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  return new Date(targetYear, targetMonth, Math.min(date.getDate(), lastDay));
}

export function dayDiff(a: Date, b: Date): number {
  return Math.round(
    (startOfLocalDay(a).getTime() - startOfLocalDay(b).getTime()) / DAY_MS
  );
}

export function monthDiff(a: Date, b: Date): number {
  return (a.getFullYear() - b.getFullYear()) * 12 + a.getMonth() - b.getMonth();
}

export function sameDay(a?: Date | null, b?: Date | null): boolean {
  return Boolean(a && b && dayDiff(a, b) === 0);
}

export function orderedDateRange(a: Date, b: Date): DateRangeValue {
  return dayDiff(a, b) <= 0
    ? { start: startOfLocalDay(a), end: startOfLocalDay(b) }
    : { start: startOfLocalDay(b), end: startOfLocalDay(a) };
}

export function clampDateToBounds(
  date: Date,
  minDate?: Date,
  maxDate?: Date
): Date {
  if (minDate && dayDiff(date, minDate) < 0) return startOfLocalDay(minDate);
  if (maxDate && dayDiff(date, maxDate) > 0) return startOfLocalDay(maxDate);
  return startOfLocalDay(date);
}

export function formatIsoDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDateLocal(iso: string | null | undefined): Date | undefined {
  if (!iso) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return undefined;
  }
  return parsed;
}

export function parseIsoRangePair(
  fromIso: string | null | undefined,
  toIso: string | null | undefined
): DateRangeValue | null {
  const fromDate = parseIsoDateLocal(fromIso);
  const toDate = parseIsoDateLocal(toIso);
  if (fromDate && toDate) return orderedDateRange(fromDate, toDate);
  if (fromDate) return { start: fromDate, end: fromDate };
  if (toDate) return { start: toDate, end: toDate };
  return null;
}

export function formatIsoRangePair(range: DateRangeValue | null): {
  from: string;
  to: string;
} {
  if (!range) return { from: '', to: '' };
  const norm = orderedDateRange(range.start, range.end);
  return {
    from: formatIsoDateLocal(norm.start),
    to: formatIsoDateLocal(norm.end),
  };
}
