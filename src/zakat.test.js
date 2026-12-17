import { describe, expect, it } from 'vitest';
import { hijriParts, zakatDates, zakatDue } from './zakat.js';

describe('zakatDue', () => {
  it('takes 2.5% of assets minus liabilities', () => {
    expect(zakatDue(1000, 200, true)).toEqual({ wealth: 800, due: 20 });
  });

  it('ignores liabilities when not deducted', () => {
    expect(zakatDue(1000, 200, false)).toEqual({ wealth: 1000, due: 25 });
  });

  it('never goes negative', () => {
    expect(zakatDue(100, 500, true)).toEqual({ wealth: 0, due: 0 });
  });
});

describe('zakatDates', () => {
  const today = new Date(2026, 11, 17, 12);

  it('finds the 1st of Ramadan before and after today', () => {
    const { last, next } = zakatDates({ month: 9, day: 1 }, today);
    expect(hijriParts(last)).toMatchObject({ month: 9, day: 1 });
    expect(hijriParts(next)).toMatchObject({ month: 9, day: 1 });
    expect(last < today && next > today).toBe(true);
    expect(hijriParts(next).year - hijriParts(last).year).toBe(1);
  });

  it('treats today as the next zakat day when it matches', () => {
    const { next } = zakatDates({ month: 9, day: 1 }, today);
    const again = zakatDates({ month: 9, day: 1 }, next);
    expect(again.next.getTime()).toBe(next.getTime());
    expect(again.last < next).toBe(true);
  });
});
