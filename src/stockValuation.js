import { useEffect, useMemo, useState } from 'react';
import { normalizeSymbol } from './psxLogos.js';

const ENDPOINT = '/.netlify/functions/psx-valuation';

/** How a stock's P/E compares with the median P/E of its sector peers. */
export function peVerdict(v) {
  if (!v) return null;
  if (!(v.pe > 0)) return { tone: 'muted', label: 'No P/E', note: 'Loss-making or no earnings reported' };
  if (!(v.peerMedianPe > 0)) return null;
  const ratio = v.pe / v.peerMedianPe;
  const note = `P/E ${v.pe.toFixed(1)} vs ${v.sector} median ${v.peerMedianPe.toFixed(1)} (${v.peerCount} peers)`;
  if (ratio <= 0.8) return { tone: 'positive', label: 'Cheap', note };
  if (ratio >= 1.2) return { tone: 'negative', label: 'Pricey', note };
  return { tone: 'neutral', label: 'Fair', note };
}

export function usePsxValuations(symbols) {
  const key = useMemo(
    () => [...new Set(symbols.map(normalizeSymbol).filter((s) => s.length >= 2))].sort().join(','),
    [symbols]
  );
  const [valuations, setValuations] = useState({});

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    fetch(`${ENDPOINT}?symbols=${encodeURIComponent(key)}`)
      .then((res) => (res.ok ? res.json() : { data: {} }))
      .then((res) => !cancelled && setValuations(res.data || {}))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [key]);

  return valuations;
}
