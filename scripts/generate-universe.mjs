import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const BASE_ETFS = [
  { symbol: 'VOO', name: 'Vanguard S&P 500 ETF (標普500)', price: 672.60, changePct: 0.42, capBillions: 1350, rank: 1 },
  { symbol: 'IVV', name: 'iShares Core S&P 500 ETF (核心標普500)', price: 734.93, changePct: 0.41, capBillions: 610, rank: 2 },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust (標普500)', price: 731.65, changePct: 0.40, capBillions: 605, rank: 3 },
  { symbol: 'VTI', name: 'Vanguard Total Stock Market ETF (全美股市)', price: 360.79, changePct: 0.38, capBillions: 495, rank: 4 },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust (那斯達克100)', price: 657.12, changePct: 0.65, capBillions: 345, rank: 5 },
  { symbol: 'VEA', name: 'Vanguard FTSE Developed Markets ETF (已開發市場)', price: 66.99, changePct: 0.25, capBillions: 155, rank: 6 },
  { symbol: 'VUG', name: 'Vanguard Growth ETF (大型成長股)', price: 81.58, changePct: 0.58, capBillions: 165, rank: 7 },
  { symbol: 'IEFA', name: 'iShares Core MSCI EAFE ETF (歐澳遠東)', price: 93.30, changePct: 0.22, capBillions: 130, rank: 8 },
  { symbol: 'VTV', name: 'Vanguard Value ETF (大型價值股)', price: 223.42, changePct: 0.19, capBillions: 138, rank: 9 },
  { symbol: 'BND', name: 'Vanguard Total Bond Market ETF (全美總體債券)', price: 71.26, changePct: 0.08, capBillions: 125, rank: 10 },
  // Additional watchlist ETFs. Zero denotes an unranked fund with no AUM snapshot.
  { symbol: 'BUG', name: 'Global X Cybersecurity ETF（網路資安）', price: 51.06, changePct: 3.68, capBillions: 0, rank: 0 },
  { symbol: 'EWT', name: 'iShares MSCI Taiwan ETF（台灣）', price: 90.91, changePct: 4.87, capBillions: 0, rank: 0 },
  { symbol: 'TSMX', name: 'Direxion Daily TSM Bull 2X Shares（台積電單日正向兩倍）', price: 52.58, changePct: 6.48, capBillions: 0, rank: 0 },
  { symbol: 'SOXQ', name: 'Invesco PHLX Semiconductor ETF（費城半導體）', price: 74.28, changePct: 2.58, capBillions: 0, rank: 0 },
  { symbol: 'IEF', name: 'iShares 7-10 Year Treasury Bond ETF（美國 7 至 10 年期公債）', price: 91.63, changePct: -0.03, capBillions: 0, rank: 0 },
  { symbol: 'EWY', name: 'iShares MSCI South Korea ETF（韓國）', price: 144.75, changePct: 6.54, capBillions: 0, rank: 0 },
];

const ETF_SET = new Set(BASE_ETFS.map(e => e.symbol));
const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  Accept: 'application/json',
};

function cleanCompanyName(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .replace(/\s+(Common Stock|Class [A-Z] Common Stock|Ordinary Shares|American Depositary Shares|Depositary Shares|Common Shares|Shares of Beneficial Interest|Units)$/i, '')
    .replace(/\s+-\s+$/, '')
    .trim();
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

async function fetchEtfs() {
  const results = await Promise.allSettled(
    BASE_ETFS.map(async item => {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${item.symbol}?interval=1d&range=5d`;
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(7000) });
      if (!res.ok) return item;
      const payload = await res.json();
      const meta = payload?.chart?.result?.[0]?.meta;
      const price = Number(meta?.regularMarketPrice);
      const prev = Number(meta?.chartPreviousClose || meta?.previousClose);
      const changePct = Number.isFinite(price) && Number.isFinite(prev) && prev > 0
        ? round2(((price / prev) - 1) * 100)
        : item.changePct;
      return {
        ...item,
        price: Number.isFinite(price) && price > 0 ? round2(price) : item.price,
        changePct,
      };
    }),
  );
  return results.map((r, i) => (r.status === 'fulfilled' ? r.value : BASE_ETFS[i]));
}

async function fetchTop3000Stocks() {
  const url = 'https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=6500&offset=0';
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Nasdaq screener HTTP ${res.status}`);
  const payload = await res.json();
  const rows = payload?.data?.table?.rows || [];

  const dedup = new Map();
  for (const row of rows) {
    const symbol = String(row.symbol || '').trim().replace(/\//g, '-').toUpperCase();
    if (!/^[A-Z]{1,5}(?:-[A-Z])?$/.test(symbol)) continue;
    if (ETF_SET.has(symbol)) continue;
    const capRaw = Number(String(row.marketCap || '0').replace(/,/g, ''));
    const priceRaw = Number(String(row.lastsale || '').replace(/[^0-9.]/g, ''));
    const pctRaw = Number(String(row.pctchange || '0').replace(/[^0-9.-]/g, ''));
    if (!Number.isFinite(capRaw) || capRaw <= 0 || !Number.isFinite(priceRaw) || priceRaw <= 0) continue;

    const prev = dedup.get(symbol);
    if (!prev || capRaw > prev.capRaw) {
      dedup.set(symbol, {
        symbol,
        name: cleanCompanyName(row.name) || symbol,
        price: round2(priceRaw),
        changePct: Number.isFinite(pctRaw) ? round2(pctRaw) : 0,
        capRaw,
        capBillions: Math.round((capRaw / 1e9) * 100) / 100,
      });
    }
  }

  const sorted = Array.from(dedup.values()).sort((a, b) => b.capRaw - a.capRaw);
  if (sorted.length < 3000) {
    throw new Error(`Expected >= 3000 clean stocks, got ${sorted.length}`);
  }
  return sorted.slice(0, 3000).map((item, idx) => ({
    symbol: item.symbol,
    name: item.name,
    price: item.price,
    changePct: item.changePct,
    capBillions: item.capBillions,
    rank: idx + 1,
  }));
}

async function main() {
  const [etfs, stocks] = await Promise.all([fetchEtfs(), fetchTop3000Stocks()]);
  const tuples = [
    ...etfs.map(e => [e.symbol, e.name, e.price, e.changePct, e.capBillions, 'etf', e.rank]),
    ...stocks.map(s => [s.symbol, s.name, s.price, s.changePct, s.capBillions, 'stock', s.rank]),
  ];

  const lines = [
    '// Auto-generated US Top 3,000 Market-Cap Stocks + ETFs',
    '// Tuple: [symbol, name, price, changePct, capBillions, kind, rank]',
    "export type RawInstrumentTuple = readonly [string, string, number, number, number, 'stock' | 'etf', number]",
    'export const UNIVERSE_TUPLES: readonly RawInstrumentTuple[] = [',
    ...tuples.map(t => `  ${JSON.stringify(t)},`),
    ']',
    '',
  ];

  const outPath = path.join(rootDir, 'src', 'universe-data.ts');
  await fs.writeFile(outPath, lines.join('\n'), 'utf8');
  console.log(`Generated ${outPath}: ${etfs.length} ETFs + ${stocks.length} stocks = ${tuples.length} instruments.`);
}

await main();
