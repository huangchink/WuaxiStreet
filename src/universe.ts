import { UNIVERSE_TUPLES } from './universe-data.ts'

export type InstrumentKind = 'stock' | 'etf'
export type WatchCategory = 'popular' | 'etf' | 'stocks' | 'rivals' | 'all'

export interface InstrumentInfo {
  symbol: string
  name: string
  price: number
  changePct: number
  capBillions: number
  kind: InstrumentKind
  rank: number
}

export const ALL_INSTRUMENTS: readonly InstrumentInfo[] = UNIVERSE_TUPLES.map(
  ([symbol, name, price, changePct, capBillions, kind, rank]) => ({
    symbol,
    name,
    price,
    changePct,
    capBillions,
    kind,
    rank,
  }),
)

export const US_ETFS: readonly InstrumentInfo[] = ALL_INSTRUMENTS.filter(item => item.kind === 'etf')
export const TOP_10_ETFS = US_ETFS.filter(item => item.rank >= 1 && item.rank <= 10)
export const TOP_3000_STOCKS: readonly InstrumentInfo[] = ALL_INSTRUMENTS.filter(item => item.kind === 'stock')

export const INSTRUMENT_MAP: ReadonlyMap<string, InstrumentInfo> = new Map([
  ...ALL_INSTRUMENTS.map(item => [item.symbol, item] as const),
  ['VT', { symbol: 'VT', name: 'Vanguard Total World Stock ETF', price: 126.4, changePct: 0.48, capBillions: 56, kind: 'etf', rank: 11 }],
  ['COIN', { symbol: 'COIN', name: 'Coinbase Global Inc.', price: 268.5, changePct: 2.15, capBillions: 67, kind: 'stock', rank: 3001 }],
  ['HOOD', { symbol: 'HOOD', name: 'Robinhood Markets Inc.', price: 46.8, changePct: 1.92, capBillions: 41, kind: 'stock', rank: 3002 }],
  ['RDDT', { symbol: 'RDDT', name: 'Reddit Inc.', price: 162.3, changePct: 2.4, capBillions: 29, kind: 'stock', rank: 3003 }],
  ['RKLB', { symbol: 'RKLB', name: 'Rocket Lab USA Inc.', price: 24.6, changePct: 3.1, capBillions: 12, kind: 'stock', rank: 3004 }],
])

export const POPULAR_SYMBOLS: readonly string[] = [
  'AAPL', 'MSFT', 'NVDA', 'VOO', 'SPY', 'QQQ', 'VTI',
  'TSLA', 'GOOGL', 'AMZN', 'META', 'KO', 'AXP', 'GME', 'MSTR',
]

export const RIVAL_FEATURED_SYMBOLS: readonly string[] = [
  'AAPL', 'AXP', 'KO', 'BAC', 'CVX', 'OXY', 'MCO', 'CB', 'KHC', 'DVA',
  'VTI', 'VOO', 'VEA', 'QQQ',
  'GME', 'AMC', 'MSTR', 'SMCI', 'CVNA', 'MARA', 'RIOT', 'IONQ', 'SOUN', 'TSLA', 'PLTR',
]

const POPULAR_SET = new Set(POPULAR_SYMBOLS)
const RIVAL_SET = new Set(RIVAL_FEATURED_SYMBOLS)

export function getInstrument(symbol: string): InstrumentInfo | undefined {
  return INSTRUMENT_MAP.get(symbol.trim().toUpperCase())
}

export function isKnownInstrument(symbol: string): boolean {
  return INSTRUMENT_MAP.has(symbol.trim().toUpperCase())
}

export function searchInstruments(
  query: string,
  category: WatchCategory = 'all',
  limit = 50,
): InstrumentInfo[] {
  const q = query.trim().toUpperCase()
  const maxItems = Math.max(1, Math.min(200, limit))

  let pool: readonly InstrumentInfo[]
  if (q.length > 0 && category === 'popular') {
    // Searching from the default "featured" tab searches across the full catalog.
    pool = ALL_INSTRUMENTS
  } else if (category === 'etf') {
    pool = US_ETFS
  } else if (category === 'stocks') {
    pool = TOP_3000_STOCKS
  } else if (category === 'rivals') {
    pool = ALL_INSTRUMENTS.filter(item => RIVAL_SET.has(item.symbol))
  } else if (category === 'popular') {
    const ordered: InstrumentInfo[] = []
    for (const sym of POPULAR_SYMBOLS) {
      const info = INSTRUMENT_MAP.get(sym)
      if (info) ordered.push(info)
    }
    pool = ordered.length > 0 ? ordered : ALL_INSTRUMENTS.filter(item => POPULAR_SET.has(item.symbol))
  } else {
    pool = ALL_INSTRUMENTS
  }

  if (!q) {
    return pool.slice(0, maxItems)
  }

  const exactMatches: InstrumentInfo[] = []
  const prefixMatches: InstrumentInfo[] = []
  const tickerSubMatches: InstrumentInfo[] = []
  const nameSubMatches: InstrumentInfo[] = []

  for (const item of pool) {
    if (item.symbol === q) {
      exactMatches.push(item)
    } else if (item.symbol.startsWith(q)) {
      prefixMatches.push(item)
    } else if (item.symbol.includes(q)) {
      tickerSubMatches.push(item)
    } else if (item.name.toUpperCase().includes(q)) {
      nameSubMatches.push(item)
    }
  }

  return [...exactMatches, ...prefixMatches, ...tickerSubMatches, ...nameSubMatches].slice(0, maxItems)
}
