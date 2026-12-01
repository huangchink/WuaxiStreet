import { TW_RAW_ROWS } from './tw-universe-data.ts';
import type { InstrumentInfo, WatchCategory } from './universe.ts';

export type TwExchange = 'TWSE' | 'TPEX';

export interface TwInstrumentInfo extends InstrumentInfo {
  code: string;
  exchange: TwExchange;
  basePrice: number;
}

export const TW_POPULAR_SYMBOLS = ['2330.TW', '0050.TW', '00713.TW'] as const;

const TW_FEATURED_CODES = new Set([
  '2330', '0050', '00713', '2317', '2454', '2308', '2382', '2881', '2882', '2412',
  '2891', '3711', '0056', '00878', '00919', '006208', '2327', '2603', '3231', '1216',
]);

export const TW_ALL_INSTRUMENTS: readonly TwInstrumentInfo[] = TW_RAW_ROWS.map(
  ([symbol, name, basePrice, isEtf, isTpex], index) => {
    const dot = symbol.indexOf('.');
    const code = dot > 0 ? symbol.slice(0, dot) : symbol;
    return {
      symbol,
      code,
      name,
      price: basePrice,
      basePrice,
      changePct: 0,
      capBillions: 0,
      kind: isEtf === 1 ? 'etf' : 'stock',
      exchange: isTpex === 1 ? 'TPEX' : 'TWSE',
      rank: index + 1,
    };
  },
);

export const TW_ETFS: readonly TwInstrumentInfo[] = TW_ALL_INSTRUMENTS.filter(
  (inst) => inst.kind === 'etf',
);

export const TW_TWSE_STOCKS: readonly TwInstrumentInfo[] = TW_ALL_INSTRUMENTS.filter(
  (inst) => inst.kind === 'stock' && inst.exchange === 'TWSE',
);

export const TW_TPEX_STOCKS: readonly TwInstrumentInfo[] = TW_ALL_INSTRUMENTS.filter(
  (inst) => inst.kind === 'stock' && inst.exchange === 'TPEX',
);

const bySymbol = new Map<string, TwInstrumentInfo>();
for (const inst of TW_ALL_INSTRUMENTS) {
  bySymbol.set(inst.symbol, inst);
}

/**
 * 去除 .TW / .TWO 後綴以顯示精簡台股代號（美股代號與指數則原樣回傳）
 */
export function displaySymbol(symbol: string): string {
  if (symbol.endsWith('.TWO')) return symbol.slice(0, -4);
  if (symbol.endsWith('.TW')) return symbol.slice(0, -3);
  return symbol;
}

export function isTwSymbol(symbol: string): boolean {
  return symbol.endsWith('.TW') || symbol.endsWith('.TWO') || symbol === '^TWII';
}

export function getTwInstrument(symbol: string): TwInstrumentInfo | undefined {
  const upper = symbol.trim().toUpperCase();
  return (
    bySymbol.get(upper) ??
    bySymbol.get(`${upper}.TW`) ??
    bySymbol.get(`${upper}.TWO`)
  );
}

/**
 * 台股個股顯示股票中文名稱（如台積電），ETF 顯示精簡代號（如 0050、00713）；美股維持原代號
 */
export function formatTwLabel(symbol: string): string {
  if (!isTwSymbol(symbol) || symbol === '^TWII') return displaySymbol(symbol);
  const inst = getTwInstrument(symbol);
  if (!inst) return displaySymbol(symbol);
  return inst.kind === 'etf' ? inst.code : inst.name;
}

const DEFAULT_TW_RIVAL_SYMBOLS = [
  '0050.TW', '00713.TW', '2327.TW', '2603.TW', '3231.TW', '2330.TW', '2412.TW',
  '1216.TW', '2881.TW', '2882.TW', '2886.TW', '2891.TW', '2317.TW', '2454.TW',
];

export function searchTwInstruments(
  query: string,
  category: WatchCategory = 'all',
  limit = 60,
  extraRivalSymbols?: readonly string[],
): TwInstrumentInfo[] {
  const q = query.trim().toUpperCase();
  let pool: readonly TwInstrumentInfo[];

  if (category === 'etf') {
    pool = TW_ETFS;
  } else if (category === 'stocks') {
    pool = TW_ALL_INSTRUMENTS.filter((i) => i.kind === 'stock');
  } else if (category === 'popular') {
    pool = TW_ALL_INSTRUMENTS.filter((i) => TW_FEATURED_CODES.has(i.code) || i.rank <= 25);
  } else if (category === 'rivals') {
    const rivalSet = new Set([...(extraRivalSymbols ?? []), ...DEFAULT_TW_RIVAL_SYMBOLS]);
    pool = TW_ALL_INSTRUMENTS.filter((i) => rivalSet.has(i.symbol));
  } else {
    pool = TW_ALL_INSTRUMENTS;
  }

  if (!q) return pool.slice(0, limit);

  const exact: TwInstrumentInfo[] = [];
  const prefix: TwInstrumentInfo[] = [];
  const contains: TwInstrumentInfo[] = [];

  for (const inst of pool) {
    const upperName = inst.name.toUpperCase();
    if (inst.code === q || inst.symbol === q) {
      exact.push(inst);
    } else if (inst.code.startsWith(q) || inst.symbol.startsWith(q)) {
      prefix.push(inst);
    } else if (upperName.includes(q) || inst.code.includes(q)) {
      contains.push(inst);
    }
    if (exact.length + prefix.length >= limit && exact.length >= 10) break;
  }

  return [...exact, ...prefix, ...contains].slice(0, limit);
}
