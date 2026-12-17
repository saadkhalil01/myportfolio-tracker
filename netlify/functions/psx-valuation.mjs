/**
 * P/E ratio + sector peer median from PSX company pages.
 * GET /.netlify/functions/psx-valuation?symbols=EFERT,MLCF
 * PSX has no open peer list, so major listed names per sector are kept here;
 * the requested symbols are always added to their own sector's peer group.
 */
const SECTOR_PEERS = {
  FERTILIZER: ['FFC', 'EFERT', 'FATIMA'],
  CEMENT: ['LUCK', 'DGKC', 'MLCF', 'CHCC', 'KOHC', 'PIOC', 'ACPL', 'FCCL'],
  'COMMERCIAL BANKS': ['UBL', 'MCB', 'HBL', 'MEBL', 'FABL', 'NBP', 'AKBL', 'BAFL', 'ABL', 'BAHL', 'BOP'],
  'OIL & GAS EXPLORATION COMPANIES': ['OGDC', 'POL', 'MARI', 'PPL'],
  'OIL & GAS MARKETING COMPANIES': ['SNGP', 'SSGC', 'PSO', 'APL'],
  'POWER GENERATION & DISTRIBUTION': ['HUBC', 'NCPL', 'KEL', 'KAPCO'],
  'TECHNOLOGY & COMMUNICATION': ['TRG', 'AIRLINK', 'AVN', 'SYS', 'NETSOL'],
  'AUTOMOBILE ASSEMBLER': ['HCAR', 'PSMC', 'MTL', 'SAZEW', 'GHNI', 'INDU'],
  PHARMACEUTICALS: ['AGP', 'SEARL', 'FEROZ', 'ABOT', 'HINOON', 'GLAXO'],
  REFINERY: ['ATRL', 'NRL', 'PRL', 'CNERGY'],
  'FOOD & PERSONAL CARE PRODUCTS': ['NESTLE', 'FFL', 'UNITY', 'COLG'],
  CHEMICAL: ['LOTCHEM', 'EPCL', 'LCI'],
  'TEXTILE COMPOSITE': ['ILP', 'NML', 'GATM'],
  'GLASS & CERAMICS': ['GHGL', 'TGL'],
  ENGINEERING: ['ASTL', 'ISL', 'MUGHAL', 'INIL'],
  'INV. BANKS / INV. COS. / SECURITIES COS.': ['ENGROH', 'JSCL', 'DAWH'],
};

const cache = new Map();
const CACHE_MS = 6 * 60 * 60 * 1000; // P/E only moves with price and quarterly results

function normalizeSymbol(raw = '') {
  return String(raw).trim().toUpperCase().replace(/\.PK$/i, '').replace(/[^A-Z0-9]/g, '');
}

const decode = (s) => s.replace(/&amp;/g, '&').trim();

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function getCompany(symbol) {
  const hit = cache.get(symbol);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.info;

  let info = null;
  try {
    const res = await fetch(`https://dps.psx.com.pk/company/${symbol}`, {
      headers: { 'User-Agent': 'MyPortfolioQuoteBot/1.0' },
    });
    if (res.ok) {
      const html = await res.text();
      const sector = html.match(/quote__sector"><span>([^<]+)/)?.[1];
      const peRaw = html.match(/P\/E Ratio \(TTM\)[^<]*<\/div><div class="stats_value">([^<]*)/)?.[1];
      const pe = Number(String(peRaw ?? '').replace(/,/g, ''));
      // N/A (loss-making) or blank leaves pe null
      info = { sector: sector ? decode(sector) : null, pe: peRaw && Number.isFinite(pe) ? pe : null };
    }
  } catch {
    info = null;
  }

  cache.set(symbol, { at: Date.now(), info });
  return info;
}

export async function handler(event) {
  const symbols = [
    ...new Set(
      String(event.queryStringParameters?.symbols || '')
        .split(/[,|\s]+/)
        .map(normalizeSymbol)
        .filter((s) => s.length >= 2)
    ),
  ].slice(0, 40);

  if (!symbols.length) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Pass ?symbols=EFERT,MLCF' }),
    };
  }

  const own = Object.fromEntries(
    await Promise.all(symbols.map(async (s) => [s, await getCompany(s)]))
  );

  const peersBySector = {};
  for (const s of symbols) {
    const sector = own[s]?.sector;
    if (!sector) continue;
    peersBySector[sector] = [...new Set([...(peersBySector[sector] || SECTOR_PEERS[sector] || []), s])];
  }

  const peerInfo = Object.fromEntries(
    await Promise.all(
      [...new Set(Object.values(peersBySector).flat())].map(async (s) => [s, own[s] ?? (await getCompany(s))])
    )
  );

  const data = {};
  for (const s of symbols) {
    if (!own[s]) continue;
    const { sector, pe } = own[s];
    // Only profitable peers count; the stock itself is excluded from its own benchmark
    const peerPes = (peersBySector[sector] || [])
      .filter((p) => p !== s)
      .map((p) => peerInfo[p]?.pe)
      .filter((v) => v > 0);
    data[s] = { symbol: s, sector, pe, peerMedianPe: median(peerPes), peerCount: peerPes.length };
  }

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=21600',
      'Access-Control-Allow-Origin': '*',
    },
    body: JSON.stringify({ updatedAt: new Date().toISOString(), data }),
  };
}
