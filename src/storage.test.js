import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  assetTotals,
  growthStats,
  hydrateData,
  mergeHistories,
  pickRicherData,
  portfolioInvested,
  stocksInsightsMarketValue,
  syncGoldCategoriesFromRate,
  syncStocksCategoryFromInsights,
  syncValuationHistory,
} from './storage.js';

const TODAY = '2026-12-08';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(`${TODAY}T12:00:00`));
});

afterEach(() => {
  vi.useRealTimers();
});

const holding = (name, shares, avgBuy) => ({ id: name, name, shares, avgBuy });
const portfolio = (holdings, cash = 0) => ({ id: 'p1', name: 'P', cash, holdings });

describe('stocksInsightsMarketValue', () => {
  it('uses live price × shares, falls back to avg buy, and adds cash', () => {
    const portfolios = [
      portfolio([holding('EFERT', 100, 150), holding('MLCF', 200, 40)], 5000),
    ];
    const quotes = { EFERT: { price: 200 } };
    // EFERT live 200×100 + MLCF cost 40×200 + cash 5000
    expect(stocksInsightsMarketValue(portfolios, quotes)).toBe(20000 + 8000 + 5000);
  });

  it('matches quotes on normalized symbols (case, .PK suffix, spaces)', () => {
    const portfolios = [portfolio([holding(' efert.pk ', 10, 100)])];
    expect(stocksInsightsMarketValue(portfolios, { EFERT: { price: 150 } })).toBe(1500);
  });

  it('sums across multiple portfolios', () => {
    const portfolios = [
      portfolio([holding('A', 1, 10)], 5),
      { ...portfolio([holding('B', 2, 10)], 5), id: 'p2' },
    ];
    expect(stocksInsightsMarketValue(portfolios, {})).toBe(10 + 5 + 20 + 5);
  });
});

describe('portfolioInvested', () => {
  it('is cost basis of holdings plus cash', () => {
    expect(portfolioInvested([portfolio([holding('A', 10, 50)], 1000)])).toBe(1500);
  });
});

describe('assetTotals', () => {
  const categories = [
    { id: 'gold', name: 'Gold', invested: 1000, currentValue: 1200 },
    { id: 'stocks', name: 'Stocks', invested: 5000, currentValue: 999999 },
  ];

  it('uses category values when there are no stock holdings', () => {
    const totals = assetTotals({ categories, portfolios: [portfolio([])] });
    expect(totals).toMatchObject({
      invested: 6000,
      valuation: 1200 + 999999,
      stocksFromInsights: false,
    });
  });

  it('replaces the Stocks category value with the live holdings value (no double count)', () => {
    const portfolios = [portfolio([holding('EFERT', 100, 40)], 500)];
    const totals = assetTotals({ categories, portfolios }, { EFERT: { price: 60 } });
    expect(totals.stocksValue).toBe(6000 + 500);
    expect(totals.valuation).toBe(1200 + 6500);
    // invested keeps the Stocks category's own invested figure
    expect(totals.invested).toBe(1000 + 5000);
    expect(totals.stocksFromInsights).toBe(true);
  });

  it('uses holdings cost as invested when there is no Stocks category', () => {
    const portfolios = [portfolio([holding('EFERT', 100, 40)], 500)];
    const totals = assetTotals({ categories: [categories[0]], portfolios });
    expect(totals.invested).toBe(1000 + 4000 + 500);
  });
});

describe('syncStocksCategoryFromInsights', () => {
  const base = {
    categories: [{ id: 'stocks', name: 'Stock', invested: 100, currentValue: 0 }],
    portfolios: [portfolio([holding('EFERT', 10, 10)])],
  };

  it('writes the rounded market value into the Stock category', () => {
    const next = syncStocksCategoryFromInsights(base, { EFERT: { price: 12.34 } });
    expect(next.categories[0].currentValue).toBe(123);
  });

  it('returns the same object when nothing changes (avoids render loops)', () => {
    const once = syncStocksCategoryFromInsights(base, {});
    expect(syncStocksCategoryFromInsights(once, {})).toBe(once);
  });
});

describe('syncGoldCategoriesFromRate', () => {
  const rates = { perTola24kPkr: 300000, perGram24kPkr: 25000 };

  it('values tola and gram quantities from the live rate', () => {
    const data = {
      categories: [
        { id: 'g1', name: 'Gold', goldQuantity: 2, goldUnit: 'tola' },
        { id: 'g2', name: 'gold', goldQuantity: 10, goldUnit: 'gram' },
        { id: 'x', name: 'Cash', currentValue: 5 },
      ],
    };
    const next = syncGoldCategoriesFromRate(data, rates);
    expect(next.categories[0]).toMatchObject({ currentValue: 600000, invested: 600000 });
    expect(next.categories[1]).toMatchObject({ currentValue: 250000, invested: 250000 });
    expect(next.categories[2]).toBe(data.categories[2]);
  });

  it('ignores missing or invalid rates', () => {
    const data = { categories: [{ id: 'g1', name: 'Gold', goldQuantity: 1 }] };
    expect(syncGoldCategoriesFromRate(data, {})).toBe(data);
    expect(syncGoldCategoriesFromRate(data, { perTola24kPkr: 0, perGram24kPkr: 1 })).toBe(data);
  });
});

describe('syncValuationHistory', () => {
  const data = (history, invested = 1000, value = 1100) => ({
    categories: [{ id: 'c', name: 'Savings', invested, currentValue: value }],
    portfolios: [],
    valuationHistory: history,
  });

  it("creates today's point for an empty history", () => {
    const next = syncValuationHistory(data([]));
    expect(next.valuationHistory).toEqual([{ date: TODAY, valuation: 1100, invested: 1000 }]);
  });

  it("overwrites today's valuation but never lowers today's invested", () => {
    const history = [
      { date: '2026-12-01', valuation: 900, invested: 900 },
      { date: TODAY, valuation: 1050, invested: 1500 },
    ];
    const next = syncValuationHistory(data(history, 1000, 1100));
    expect(next.valuationHistory).toEqual([
      { date: '2026-12-01', valuation: 900, invested: 900 },
      { date: TODAY, valuation: 1100, invested: 1500 },
    ]);
  });

  it('returns the same object when already up to date', () => {
    const once = syncValuationHistory(data([]));
    expect(syncValuationHistory(once)).toBe(once);
  });
});

describe('mergeHistories', () => {
  it('merges by date, keeping the higher figures, sorted by date', () => {
    const merged = mergeHistories(
      [{ date: '2026-02-01', valuation: 10, invested: 5 }],
      [
        { date: '2026-01-01', valuation: 1, invested: 1 },
        { date: '2026-02-01', valuation: 8, invested: 7 },
      ]
    );
    expect(merged).toEqual([
      { date: '2026-01-01', valuation: 1, invested: 1 },
      { date: '2026-02-01', valuation: 10, invested: 7 },
    ]);
  });
});

describe('growthStats', () => {
  it('computes change, percent, high and low', () => {
    const stats = growthStats([
      { date: '2026-01-01', valuation: 100 },
      { date: '2026-03-01', valuation: 90 },
      { date: '2026-02-01', valuation: 150 },
    ]);
    expect(stats).toMatchObject({ start: 100, end: 90, change: -10, changePct: -10, high: 150, low: 90, up: false });
  });

  it('handles an empty history', () => {
    expect(growthStats([])).toMatchObject({ start: 0, end: 0, changePct: 0 });
  });
});

describe('hydrateData', () => {
  it('swaps avgBuy/shares once for legacy saves', () => {
    const legacy = { portfolios: [portfolio([holding('EFERT', 150, 100)])] };
    const h = hydrateData(legacy).portfolios[0].holdings[0];
    expect(h).toMatchObject({ shares: 100, avgBuy: 150 });
  });

  it('leaves holdings alone once holdingFieldsFixed is set', () => {
    const fixed = { holdingFieldsFixed: true, portfolios: [portfolio([holding('EFERT', 150, 100)])] };
    const h = hydrateData(fixed).portfolios[0].holdings[0];
    expect(h).toMatchObject({ shares: 150, avgBuy: 100 });
  });
});

describe('pickRicherData', () => {
  const snapshot = (holdings, history = []) => ({
    holdingFieldsFixed: true,
    categories: [],
    portfolios: [portfolio(holdings)],
    valuationHistory: history,
  });

  it('keeps the copy with more invested and merges histories', () => {
    const cloud = snapshot([holding('A', 10, 10)], [{ date: '2026-01-01', valuation: 1, invested: 1 }]);
    const local = snapshot(
      [holding('A', 10, 10), holding('B', 10, 10)],
      [{ date: '2026-02-01', valuation: 2, invested: 2 }]
    );
    const merged = pickRicherData(cloud, local);
    expect(merged.portfolios[0].holdings.map((h) => h.name)).toEqual(['A', 'B']);
    expect(merged.valuationHistory.map((p) => p.date)).toEqual(['2026-01-01', '2026-02-01', TODAY]);
  });

  it('ignores missing sources', () => {
    const only = snapshot([holding('A', 1, 1)]);
    expect(pickRicherData(null, only, undefined).portfolios[0].holdings).toHaveLength(1);
  });

  // Documents current behaviour: the merge has no notion of "newer", so a holding
  // deleted in one copy comes back if another copy still has it (and more invested).
  it('restores a holding that was deleted in the newer copy', () => {
    const newerAfterDelete = snapshot([holding('A', 10, 10)]);
    const olderWithB = snapshot([holding('A', 10, 10), holding('B', 10, 10)]);
    const merged = pickRicherData(newerAfterDelete, olderWithB);
    expect(merged.portfolios[0].holdings.map((h) => h.name)).toContain('B');
  });
});
