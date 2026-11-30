const CAIRO = 'Africa/Cairo';

const MONEY = new Intl.NumberFormat('en-EG', {
  style: 'currency',
  currency: 'EGP',
  currencyDisplay: 'code',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const NUMBER = new Intl.NumberFormat('en-EG');

const DATE_ONLY = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAIRO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const DATE_TIME = new Intl.DateTimeFormat('en-GB', {
  timeZone: CAIRO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** `EGP 1,234.56` (always two decimals). Returns an em dash for missing values. */
export function formatMoney(value: number | string | null | undefined): string {
  const amount = toNumber(value);
  return amount === null ? '—' : MONEY.format(amount);
}

/** `1,234` by default; pass `fractionDigits` for decimals. */
export function formatNumber(
  value: number | string | null | undefined,
  fractionDigits = 0,
): string {
  const amount = toNumber(value);
  if (amount === null) {
    return '—';
  }

  if (fractionDigits === 0) {
    return NUMBER.format(amount);
  }

  return new Intl.NumberFormat('en-EG', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount);
}

/**
 * Business date in Cairo as `yyyy-MM-dd`.
 * `DateOnly` strings from the API are already in that format and are returned
 * unchanged, so a `2026-12-01` never shifts to the previous day.
 */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) {
    return '—';
  }

  if (typeof value === 'string') {
    const dateOnly = /^(\d{4}-\d{2}-\d{2})$/.exec(value);
    if (dateOnly) {
      return dateOnly[1];
    }
  }

  const date = toDate(value);
  return date ? formatDateOnly(date) : '—';
}

/** `yyyy-MM-dd HH:mm` in Cairo (24-hour clock). */
export function formatDateTime(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) {
    return '—';
  }

  const parts = DATE_TIME.formatToParts(date);
  return `${part(parts, 'year')}-${part(parts, 'month')}-${part(parts, 'day')} ${part(
    parts,
    'hour',
  )}:${part(parts, 'minute')}`;
}

/** Today's business date (`yyyy-MM-dd`, Cairo). */
export function todayDateOnly(): string {
  return formatDateOnly(new Date());
}

/** Serialises a native `Date` to a Cairo business date (`yyyy-MM-dd`). */
export function formatDateOnly(value: Date): string {
  const parts = DATE_ONLY.formatToParts(value);
  const year = part(parts, 'year');
  const month = part(parts, 'month');
  const day = part(parts, 'day');
  return `${year}-${month}-${day}`;
}

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((item) => item.type === type)?.value ?? '';
}
