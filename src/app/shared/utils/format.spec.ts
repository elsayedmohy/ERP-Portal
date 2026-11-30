import { formatDate, formatDateTime, formatMoney, formatNumber, todayDateOnly } from './format';

describe('format helpers', () => {
  it('keeps API DateOnly values unchanged', () => {
    expect(formatDate('2026-12-01')).toBe('2026-12-01');
  });

  it('returns an em dash for empty dates', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDateTime(undefined)).toBe('—');
  });

  it('formats a date-time with a Cairo business date', () => {
    expect(formatDateTime('2026-12-01T10:15:00Z')).toMatch(
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/,
    );
  });

  it('formats money as EGP with two decimals', () => {
    const money = formatMoney(1234.5);
    expect(money).toContain('EGP');
    expect(money).toContain('1,234.50');
  });

  it('formats numbers with the requested precision', () => {
    expect(formatNumber(1234)).toBe('1,234');
    expect(formatNumber(1.5, 2)).toBe('1.50');
  });

  it('produces a DateOnly value for today', () => {
    expect(todayDateOnly()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
