import { describe, expect, it } from 'vitest';
import { peVerdict } from './stockValuation.js';

const v = (pe, peerMedianPe) => ({ pe, peerMedianPe, sector: 'CEMENT', peerCount: 7 });

describe('peVerdict', () => {
  it('marks stocks well below the peer median as cheap', () => {
    expect(peVerdict(v(6, 10)).label).toBe('Cheap');
  });

  it('marks stocks well above the peer median as pricey', () => {
    expect(peVerdict(v(13, 8)).label).toBe('Pricey');
  });

  it('marks stocks near the peer median as fair', () => {
    expect(peVerdict(v(10.5, 10)).label).toBe('Fair');
  });

  it('flags loss-making stocks with no P/E', () => {
    expect(peVerdict(v(null, 10)).label).toBe('No P/E');
  });

  it('returns nothing without data or peers', () => {
    expect(peVerdict(undefined)).toBeNull();
    expect(peVerdict(v(10, null))).toBeNull();
  });
});
