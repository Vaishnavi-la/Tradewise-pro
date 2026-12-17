import { describe, expect, it } from 'vitest';
import { formatCurrency, formatNumber, formatPercent } from './formatters';

describe('Financial formatters distinguish missing values from zero', () => {
  it('renders null and undefined as em-dash instead of zero', () => {
    expect(formatCurrency(null)).toBe('—');
    expect(formatCurrency(undefined)).toBe('—');
    expect(formatNumber(null)).toBe('—');
    expect(formatPercent(undefined)).toBe('—');
  });

  it('formats zero accurately as zero', () => {
    expect(formatNumber(0)).toBe('0.00');
    expect(formatPercent(0)).toBe('0.00%');
    expect(formatCurrency(0, 'INR')).toContain('0.00');
  });

  it('adds plus sign to positive percentages', () => {
    expect(formatPercent(2.345)).toBe('+2.35%');
    expect(formatPercent(-1.2)).toBe('-1.20%');
  });
});
