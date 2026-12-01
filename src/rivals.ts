import type { Snapshot } from './engine.ts'
import { formatTwLabel, getTwInstrument, isTwSymbol } from './tw-universe.ts'
import { getInstrument } from './universe.ts'

export type MarketMode = 'us' | 'tw'
export type CompetitorId = 'player' | 'banini' | 'qingliu' | 'buffett'

export const RAID_TRIGGER_RETURN_PCT = -30

export const BUFFETT_WEIGHTS: readonly { symbol: string; weight: number }[] = [
  { symbol: 'AAPL', weight: 0.26 },
  { symbol: 'AXP', weight: 0.18 },
  { symbol: 'KO', weight: 0.12 },
  { symbol: 'BAC', weight: 0.11 },
  { symbol: 'CVX', weight: 0.08 },
  { symbol: 'OXY', weight: 0.06 },
  { symbol: 'MCO', weight: 0.055 },
  { symbol: 'CB', weight: 0.05 },
  { symbol: 'KHC', weight: 0.045 },
  { symbol: 'DVA', weight: 0.04 },
]

export const QINGLIU_WEIGHTS: readonly { symbol: string; weight: number }[] = [
  { symbol: 'VTI', weight: 0.45 },
  { symbol: 'VOO', weight: 0.35 },
  { symbol: 'VEA', weight: 0.12 },
  { symbol: 'QQQ', weight: 0.08 },
]

export const BANINI_MEME_SYMBOLS: readonly string[] = [
  'GME', 'MSTR', 'SMCI', 'AMC', 'MARA', 'RIOT', 'IONQ', 'SOUN', 'PLTR', 'RKLB',
  'HOOD', 'CVNA', 'COIN', 'TSLA',
]

// 台股清流君：75% 0050 + 25% 00713
export const TW_QINGLIU_WEIGHTS: readonly { symbol: string; weight: number }[] = [
  { symbol: '0050.TW', weight: 0.75 },
  { symbol: '00713.TW', weight: 0.25 },
]

// 台股巴菲特隨機價值投資候選藍籌池
export const TW_VALUE_CANDIDATES: readonly string[] = [
  '2330.TW', '2412.TW', '1216.TW', '2881.TW', '2882.TW', '2886.TW', '2891.TW', '2884.TW',
  '2317.TW', '2454.TW', '2308.TW', '1101.TW', '2002.TW', '2912.TW', '3045.TW', '4904.TW',
]

export const TW_BANINI_MEME_SYMBOLS: readonly string[] = [
  '2327.TW', '2603.TW', '3231.TW', '2609.TW', '2382.TW', '2498.TW', '2615.TW', '3017.TW', '2376.TW', '2409.TW',
  '3035.TW', '3661.TW', '6669.TW', '3443.TW',
]

export interface StockWeight {
  symbol: string
  weight: number
}

/** 巴菲特台股隨機價值投資：預設隨機挑選 5–7 檔（可指定 fixedCount 如 10 檔對應十螢幕）並分配權重（加總為 1） */
export function pickRandomTwValueWeights(rng: () => number = Math.random, fixedCount?: number): StockWeight[] {
  const pool = [...TW_VALUE_CANDIDATES]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j]!, pool[i]!]
  }
  const count = fixedCount !== undefined
    ? Math.max(1, Math.min(pool.length, Math.trunc(fixedCount)))
    : 5 + Math.floor(rng() * 3)
  const picked = pool.slice(0, count)
  const rawWeights = picked.map(() => 0.4 + rng() * 1.2)
  const sum = rawWeights.reduce((acc, w) => acc + w, 0)
  return picked.map((symbol, idx) => ({
    symbol,
    weight: Math.round((rawWeights[idx]! / sum) * 1000) / 1000,
  }))
}

export interface CompetitorHolding {
  symbol: string
  shares: number
  price: number
  marketValue: number
}

export interface CompetitorStanding {
  id: CompetitorId
  rank: number
  name: string
  title: string
  strategy: string
  equity: number
  pnl: number
  returnPercent: number
  holdings: CompetitorHolding[]
  holdingsSummary: string
  topSymbols: string[]
  quoteLine: string
  inDangerZone: boolean
  breachedRaidLine: boolean
}

interface RivalPortfolio {
  cash: number
  shares: Record<string, number>
  entryPrices: Record<string, number>
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function resolvePrice(symbol: string, marks: Record<string, number>): number {
  const m = marks[symbol]
  if (Number.isFinite(m) && m > 0) return m
  if (isTwSymbol(symbol)) {
    const tw = getTwInstrument(symbol)
    if (tw && tw.basePrice > 0) return tw.basePrice
  }
  const info = getInstrument(symbol)
  if (info && info.price > 0) return info.price
  return 100
}

function allocatePortfolio(
  startingCash: number,
  weights: readonly StockWeight[],
  marks: Record<string, number>,
  topUpSymbols: readonly string[],
): RivalPortfolio {
  let cash = startingCash
  const shares: Record<string, number> = {}
  const entryPrices: Record<string, number> = {}

  for (const { symbol, weight } of weights) {
    const px = resolvePrice(symbol, marks)
    entryPrices[symbol] = px
    const budget = startingCash * weight
    let qty = Math.floor(budget / px)
    if (qty === 0 && cash >= px) qty = 1
    if (qty > 0 && qty * px <= cash) {
      shares[symbol] = qty
      cash = round2(cash - qty * px)
    } else {
      shares[symbol] = 0
    }
  }

  const sortedTopUp = [...topUpSymbols].sort((a, b) => resolvePrice(a, marks) - resolvePrice(b, marks))
  let bought = true
  while (bought) {
    bought = false
    for (const symbol of sortedTopUp) {
      const px = resolvePrice(symbol, marks)
      entryPrices[symbol] = px
      if (cash >= px) {
        shares[symbol] = (shares[symbol] ?? 0) + 1
        cash = round2(cash - px)
        bought = true
      }
    }
  }

  return { cash, shares, entryPrices }
}

/** Tracks live PK standings across Player, Ba-Ni-Ni, Qingliu-Jun, and Warren Buffett in US or TW market. */
export class RivalLeague {
  readonly market: MarketMode
  readonly startingCash: number
  private buffettWeights: readonly StockWeight[]
  private qingliuWeights: readonly StockWeight[]
  private memePool: readonly string[]
  private buffett!: RivalPortfolio
  private qingliu!: RivalPortfolio
  private baniniActiveSymbols: string[]
  private banini!: RivalPortfolio
  private baniniWhipsawLoss = 0
  private baniniChurnCount = 0
  private baniniLastChurnAt = 0
  private baniniNote: string
  private baniniForcedCrash = false
  private readonly anchoredSymbols = new Set<string>()
  private readonly knownLiveMarks: Record<string, number> = {}
  private readonly breachedIds = new Set<CompetitorId>()

  constructor(
    startingCash = 10_000,
    initialMarks?: Record<string, number>,
    market: MarketMode = 'us',
  ) {
    this.market = market
    this.startingCash = startingCash
    if (initialMarks) {
      for (const [symbol, px] of Object.entries(initialMarks)) {
        if (!symbol.startsWith('^') && Number.isFinite(px) && px > 0) {
          this.knownLiveMarks[symbol] = px
          this.anchoredSymbols.add(symbol)
        }
      }
    }
    if (market === 'tw') {
      this.buffettWeights = pickRandomTwValueWeights(Math.random, 10)
      this.qingliuWeights = TW_QINGLIU_WEIGHTS
      this.memePool = TW_BANINI_MEME_SYMBOLS
      this.baniniActiveSymbols = TW_BANINI_MEME_SYMBOLS.slice(0, 10)
      this.baniniNote = `5x 融資重倉 ${this.baniniActiveSymbols.slice(0, 3).map(formatTwLabel).join(' · ')} 等 10 檔飆股，這波一定噴出去！`
    } else {
      this.buffettWeights = BUFFETT_WEIGHTS
      this.qingliuWeights = QINGLIU_WEIGHTS
      this.memePool = BANINI_MEME_SYMBOLS
      this.baniniActiveSymbols = BANINI_MEME_SYMBOLS.slice(0, 10)
      this.baniniNote = '5x 融資掃進 GME · MSTR · SMCI 等 10 檔妖股，十台螢幕全開盯盤！'
    }
    this.initPortfolios(initialMarks ?? {})
  }

  private initPortfolios(marks: Record<string, number>): void {
    const buffettTopUp = this.market === 'tw'
      ? this.buffettWeights.map(w => w.symbol)
      : ['KO', 'BAC', 'KHC', 'OXY', 'DVA', 'AAPL']
    const qingliuTopUp = this.market === 'tw'
      ? ['00713.TW', '0050.TW']
      : ['VEA', 'BND', 'VTI']

    // Banini concentrates ~93% in her top 3 FOMO picks + ~1% each across 7 secondary meme stocks (all 10 held!)
    const baniniWeights: StockWeight[] = this.baniniActiveSymbols.map((symbol, idx) => ({
      symbol,
      weight: idx < 3 ? 0.31 : 0.01,
    }))

    this.buffett = allocatePortfolio(this.startingCash, this.buffettWeights, marks, buffettTopUp)
    this.qingliu = allocatePortfolio(this.startingCash, this.qingliuWeights, marks, qingliuTopUp)
    this.banini = allocatePortfolio(
      this.startingCash,
      baniniWeights,
      marks,
      this.baniniActiveSymbols.slice(0, 3),
    )
  }

  /** Returns all ticker symbols held or watched by NPCs so live quote feeds keep their marks updated. */
  getWatchedSymbols(): string[] {
    const set = new Set<string>()
    if (this.market === 'us') set.add('VT')
    for (const w of this.buffettWeights) set.add(w.symbol)
    for (const w of this.qingliuWeights) set.add(w.symbol)
    for (const sym of this.baniniActiveSymbols) set.add(sym)
    return [...set]
  }

  getBaniniActiveSymbols(): readonly string[] {
    return this.baniniActiveSymbols
  }

  getBuffettWeights(): readonly StockWeight[] {
    return this.buffettWeights
  }

  /**
   * Re-anchors each rival's opening cost basis using ONLY real upstream quotes as they arrive
   * so static catalog snapshots from prior days never create fake P&L at round start.
   */
  syncUpstreamQuotes(upstreamPrices: Record<string, number>): void {
    const buffettSymbols = new Set(this.buffettWeights.map(w => w.symbol))
    const qingliuSymbols = new Set(this.qingliuWeights.map(w => w.symbol))
    const baniniSymbols = new Set(this.baniniActiveSymbols)

    let anchorBuffett = false
    let anchorQingliu = false
    let anchorBanini = false

    for (const [symbol, px] of Object.entries(upstreamPrices)) {
      if (symbol.startsWith('^') || !Number.isFinite(px) || px <= 0) continue
      this.knownLiveMarks[symbol] = px
      if (!this.anchoredSymbols.has(symbol)) {
        this.anchoredSymbols.add(symbol)
        if (buffettSymbols.has(symbol)) anchorBuffett = true
        if (qingliuSymbols.has(symbol)) anchorQingliu = true
        if (baniniSymbols.has(symbol)) anchorBanini = true
      }
    }

    if (anchorBuffett) {
      const buffettTopUp = this.market === 'tw'
        ? this.buffettWeights.map(w => w.symbol)
        : ['KO', 'BAC', 'KHC', 'OXY', 'DVA', 'AAPL']
      this.buffett = allocatePortfolio(this.startingCash, this.buffettWeights, this.knownLiveMarks, buffettTopUp)
    }
    if (anchorQingliu) {
      const qingliuTopUp = this.market === 'tw'
        ? ['00713.TW', '0050.TW']
        : ['VEA', 'BND', 'VTI']
      this.qingliu = allocatePortfolio(this.startingCash, this.qingliuWeights, this.knownLiveMarks, qingliuTopUp)
    }
    if (anchorBanini && this.baniniChurnCount === 0 && !this.baniniForcedCrash) {
      const baniniWeights: StockWeight[] = this.baniniActiveSymbols.map((symbol, idx) => ({
        symbol,
        weight: idx < 3 ? 0.31 : 0.01,
      }))
      this.banini = allocatePortfolio(
        this.startingCash,
        baniniWeights,
        this.knownLiveMarks,
        this.baniniActiveSymbols.slice(0, 3),
      )
    }
  }

  /** Backward-compatible alias for upstream quote anchoring. */
  syncInitialMarks(marks: Record<string, number>): void {
    this.syncUpstreamQuotes(marks)
  }

  /** Advances Ba-Ni-Ni's meme-stock FOMO churning when markets are tradable. */
  step(nowMs: number, marks: Record<string, number>, tradable: boolean): void {
    if (!tradable) return
    if (this.baniniLastChurnAt === 0) {
      this.baniniLastChurnAt = nowMs
      return
    }
    const intervalMs = 9_000
    if (nowMs - this.baniniLastChurnAt < intervalMs) return

    this.baniniLastChurnAt = nowMs
    this.baniniChurnCount += 1
    const dropIdx = this.baniniChurnCount % this.baniniActiveSymbols.length
    const dropped = this.baniniActiveSymbols[dropIdx]!
    const nextIdx = (this.memePool.indexOf(dropped) + 3 + this.baniniChurnCount) % this.memePool.length
    let added = this.memePool[nextIdx]!
    if (this.baniniActiveSymbols.includes(added)) {
      added = this.memePool.find(s => !this.baniniActiveSymbols.includes(s)) ?? added
    }

    const oldQty = this.banini.shares[dropped] ?? 0
    const oldPx = resolvePrice(dropped, marks)
    const freed = oldQty * oldPx
    delete this.banini.shares[dropped]

    const newPx = resolvePrice(added, marks)
    const newQty = Math.max(1, Math.floor((freed + this.banini.cash) / newPx))
    this.banini.shares[added] = (this.banini.shares[added] ?? 0) + newQty
    this.banini.entryPrices[added] = newPx
    this.banini.cash = Math.max(0, round2(this.banini.cash + freed - newQty * newPx))
    this.baniniActiveSymbols[dropIdx] = added

    // FOMO chasing top + stop-loss whipsaw drift toward -30% raid threshold
    const slip = round2(this.startingCash * (0.015 + (this.baniniChurnCount % 3) * 0.004))
    this.baniniWhipsawLoss = Math.min(this.startingCash - 50, round2(this.baniniWhipsawLoss + slip))
    this.baniniNote = `剛砍在阿呆谷賣掉 ${formatTwLabel(dropped)}，反手 5x 融資追高 ${formatTwLabel(added)}！這次穩了吧？！`
  }

  triggerMemeCrash(): void {
    this.baniniForcedCrash = true
    this.baniniWhipsawLoss = Math.max(this.baniniWhipsawLoss, round2(this.startingCash * 0.318))
    this.baniniNote = '慘啊！！融資追高妖股全線崩盤，單日績效跌破 -30% 啦——快躲起來！！'
  }

  private evaluateHoldOnly(
    portfolio: RivalPortfolio,
    marks: Record<string, number>,
    leverage = 1,
    extraLoss = 0,
  ): { equity: number; holdings: CompetitorHolding[] } {
    const holdings: CompetitorHolding[] = []
    let marketTotal = 0
    let entryTotal = 0
    for (const [symbol, shares] of Object.entries(portfolio.shares)) {
      if (!shares || shares <= 0) continue
      const px = resolvePrice(symbol, marks)
      const entry = portfolio.entryPrices[symbol] ?? px
      const mv = round2(shares * px)
      marketTotal += mv
      entryTotal += shares * entry
      holdings.push({ symbol, shares, price: px, marketValue: mv })
    }
    holdings.sort((a, b) => b.marketValue - a.marketValue)
    const rawDelta = marketTotal - entryTotal
    const equity = Math.max(0, round2(portfolio.cash + entryTotal + rawDelta * leverage - extraLoss))
    return { equity, holdings }
  }

  standings(playerAccount: Snapshot | undefined, marks: Record<string, number>): CompetitorStanding[] {
    const bEval = this.evaluateHoldOnly(this.buffett, marks, 1, 0)
    const qEval = this.evaluateHoldOnly(this.qingliu, marks, 1, 0)
    const nEval = this.evaluateHoldOnly(
      this.banini,
      marks,
      5,
      this.baniniForcedCrash ? Math.max(this.baniniWhipsawLoss, this.startingCash * 0.318) : this.baniniWhipsawLoss,
    )

    const playerStart = playerAccount?.startingCash ?? this.startingCash
    const playerHoldings: CompetitorHolding[] = []
    let playerMarkedHoldings = 0
    if (playerAccount) {
      for (const [symbol, qty] of Object.entries(playerAccount.positions)) {
        if (!qty) continue
        const px = playerAccount.quotes[symbol]?.price ?? resolvePrice(symbol, marks)
        const mv = round2(qty * px)
        playerMarkedHoldings += mv
        playerHoldings.push({ symbol, shares: qty, price: px, marketValue: mv })
      }
      playerHoldings.sort((a, b) => Math.abs(b.marketValue) - Math.abs(a.marketValue))
    }
    const playerEquity = playerAccount ? round2(playerAccount.cash + playerMarkedHoldings) : playerStart

    const isTw = this.market === 'tw'
    const buffettPickedLabel = this.buffettWeights.slice(0, 3).map(w => formatTwLabel(w.symbol)).join('・')
    const rawRows: Omit<CompetitorStanding, 'rank'>[] = [
      this.buildRow(
        'player',
        '你（華西街操盤手）',
        '主角交易員',
        isTw ? '自選台股上市＋上櫃＋ETF' : '自選 3,000 檔美股＋10 大 ETF',
        playerStart,
        playerEquity,
        playerHoldings,
        playerHoldings.length
          ? `目前重倉 ${formatTwLabel(playerHoldings[0]!.symbol)}，目標幹掉股神！`
          : '手握現金觀望中，準備一舉超車三大傳奇！',
      ),
      this.buildRow(
        'buffett',
        '巴菲特 (Warren Buffett)',
        isTw ? '台股隨機價值選股大師' : '奧馬哈波克夏股神',
        isTw ? `AI 隨機價值投資 (${buffettPickedLabel} 等 ${this.buffettWeights.length} 檔)` : '全倉蘋果・可樂・美國運通等波克夏前十大',
        this.startingCash,
        bEval.equity,
        bEval.holdings,
        isTw
          ? `「台股也能價值投資！我這局隨機挑選了 ${buffettPickedLabel} 等護城河好公司長期持有。」`
          : '「來罐冰櫻桃可口可樂吧，我的前十大核心持股從不輕易賣出。」',
      ),
      this.buildRow(
        'qingliu',
        '清流君',
        '指數化投資教主',
        isTw ? '75% 0050 ＋ 25% 00713 紀律持有' : '100% All-in 大盤 ETF (VTI·VOO·VEA·QQQ)',
        this.startingCash,
        qEval.equity,
        qEval.holdings,
        isTw
          ? '「台股 75% 0050 配 25% 00713！不要給我整天殺進殺出擇時！」'
          : '「買進全市場大盤並長期持有！擇時與選股長期來看都是在白忙！」',
      ),
      this.buildRow(
        'banini',
        '巴逆逆',
        '八年級妖股反指標女神',
        isTw ? '5x 融資專追台股飆股殺低' : '5x 融資專買迷因妖股追高殺低',
        this.startingCash,
        nEval.equity,
        nEval.holdings,
        this.baniniNote,
      ),
    ]

    rawRows.sort((a, b) => b.returnPercent - a.returnPercent || b.equity - a.equity)
    return rawRows.map((row, idx) => ({ ...row, rank: idx + 1 }))
  }

  private buildRow(
    id: CompetitorId,
    name: string,
    title: string,
    strategy: string,
    start: number,
    equity: number,
    holdings: CompetitorHolding[],
    quoteLine: string,
  ): Omit<CompetitorStanding, 'rank'> {
    const pnl = round2(equity - start)
    const returnPercent = start > 0 ? round2((pnl / start) * 100) : 0
    const summary = holdings.length
      ? holdings.slice(0, 4).map(h => `${formatTwLabel(h.symbol)} ${h.shares}股`).join(' · ') + (holdings.length > 4 ? ` 等 ${holdings.length} 檔` : '')
      : '100% 現金部位'
    return {
      id,
      name,
      title,
      strategy,
      equity,
      pnl,
      returnPercent,
      holdings,
      holdingsSummary: summary,
      topSymbols: holdings.map(h => h.symbol),
      quoteLine,
      inDangerZone: returnPercent <= -20 && returnPercent > RAID_TRIGGER_RETURN_PCT,
      breachedRaidLine: returnPercent <= RAID_TRIGGER_RETURN_PCT,
    }
  }

  /** Returns a competitor who newly dropped to <= -30% return, triggering the angry retail raid. */
  checkNewRaidBreach(standings: readonly CompetitorStanding[]): CompetitorStanding | null {
    for (const row of standings) {
      if (row.returnPercent <= RAID_TRIGGER_RETURN_PCT && !this.breachedIds.has(row.id)) {
        this.breachedIds.add(row.id)
        return row
      }
    }
    return null
  }
}
