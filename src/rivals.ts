import type { Snapshot } from './engine.ts'
import { getInstrument } from './universe.ts'

export type CompetitorId = 'player' | 'banini' | 'qingliu' | 'buffett'

export const RAID_TRIGGER_RETURN_PCT = -10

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
  'GME', 'AMC', 'MSTR', 'SMCI', 'CVNA', 'MARA', 'RIOT', 'IONQ', 'SOUN', 'TSLA', 'PLTR',
]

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
  const info = getInstrument(symbol)
  if (info && info.price > 0) return info.price
  return 100
}

function allocatePortfolio(
  startingCash: number,
  weights: readonly { symbol: string; weight: number }[],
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
    // Ensure at least 1 share for flagship holdings when affordable
    if (qty === 0 && cash >= px) qty = 1
    if (qty > 0 && qty * px <= cash) {
      shares[symbol] = qty
      cash = round2(cash - qty * px)
    } else {
      shares[symbol] = 0
    }
  }

  // Greedily sweep remaining cash into low-unit-price portfolio tickers so capital stays ~99% invested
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

/** Tracks live PK standings across Player, Ba-Ni-Ni, Qingliu-Jun, and Warren Buffett. */
export class RivalLeague {
  readonly startingCash: number
  private buffett!: RivalPortfolio
  private qingliu!: RivalPortfolio
  private baniniActiveSymbols: string[] = ['GME', 'MSTR', 'SMCI']
  private banini!: RivalPortfolio
  private baniniWhipsawLoss = 0
  private baniniChurnCount = 0
  private baniniLastChurnAt = 0
  private baniniNote = '5x 融資掃進 GME · MSTR · SMCI，這次一定反彈噴出去！'
  private baniniForcedCrash = false
  private needsLiveAnchor: boolean
  private readonly breachedIds = new Set<CompetitorId>()

  constructor(startingCash = 10_000, initialMarks?: Record<string, number>) {
    this.startingCash = startingCash
    this.needsLiveAnchor = !initialMarks
    this.initPortfolios(initialMarks ?? {})
  }

  private initPortfolios(marks: Record<string, number>): void {
    this.buffett = allocatePortfolio(
      this.startingCash,
      BUFFETT_WEIGHTS,
      marks,
      ['KO', 'BAC', 'KHC', 'OXY', 'DVA', 'AAPL'],
    )
    this.qingliu = allocatePortfolio(
      this.startingCash,
      QINGLIU_WEIGHTS,
      marks,
      ['VEA', 'BND', 'VTI'],
    )
    this.banini = allocatePortfolio(
      this.startingCash,
      this.baniniActiveSymbols.map(symbol => ({ symbol, weight: 1 / this.baniniActiveSymbols.length })),
      marks,
      this.baniniActiveSymbols,
    )
  }

  /** Re-anchors rival cost basis once the first real upstream quotes land so everyone starts fairly at ~0%. */
  syncInitialMarks(marks: Record<string, number>): void {
    if (!this.needsLiveAnchor) return
    const keySymbols = ['AAPL', 'VOO', 'GME']
    if (!keySymbols.some(s => Number.isFinite(marks[s]) && marks[s]! > 0)) return
    this.needsLiveAnchor = false
    this.initPortfolios(marks)
  }

  /** Advances Ba-Ni-Ni's meme-stock FOMO churning when US markets are tradable. */
  step(nowMs: number, marks: Record<string, number>, tradable: boolean): void {
    this.syncInitialMarks(marks)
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
    const nextIdx = (BANINI_MEME_SYMBOLS.indexOf(dropped) + 3 + this.baniniChurnCount) % BANINI_MEME_SYMBOLS.length
    let added = BANINI_MEME_SYMBOLS[nextIdx]!
    if (this.baniniActiveSymbols.includes(added)) {
      added = BANINI_MEME_SYMBOLS.find(s => !this.baniniActiveSymbols.includes(s)) ?? added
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

    // FOMO chasing top + stop-loss whipsaw drift toward -10% raid threshold
    const slip = 148 + (this.baniniChurnCount % 3) * 28
    this.baniniWhipsawLoss = Math.min(this.startingCash - 50, round2(this.baniniWhipsawLoss + slip))
    this.baniniNote = `剛砍在阿呆谷賣掉 ${dropped}，反手 5x 融資追高 ${added}！這次穩了吧？！`
  }

  triggerMemeCrash(): void {
    this.baniniForcedCrash = true
    this.baniniWhipsawLoss = Math.max(this.baniniWhipsawLoss, round2(this.startingCash * 0.118))
    this.baniniNote = '慘啊！！融資追高妖股全線崩盤，單日績效跌破 -10% 啦——快躲起來！！'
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
    this.syncInitialMarks(marks)

    const bEval = this.evaluateHoldOnly(this.buffett, marks, 1, 0)
    const qEval = this.evaluateHoldOnly(this.qingliu, marks, 1, 0)
    const nEval = this.evaluateHoldOnly(
      this.banini,
      marks,
      5,
      this.baniniForcedCrash ? Math.max(this.baniniWhipsawLoss, this.startingCash * 0.118) : this.baniniWhipsawLoss,
    )

    const playerStart = playerAccount?.startingCash ?? this.startingCash
    const playerHoldings: CompetitorHolding[] = []
    let playerMarkedHoldings = 0
    if (playerAccount) {
      for (const [symbol, qty] of Object.entries(playerAccount.positions)) {
        if (!qty || qty <= 0) continue
        const px = playerAccount.quotes[symbol]?.price ?? resolvePrice(symbol, marks)
        const mv = round2(qty * px)
        playerMarkedHoldings += mv
        playerHoldings.push({ symbol, shares: qty, price: px, marketValue: mv })
      }
      playerHoldings.sort((a, b) => b.marketValue - a.marketValue)
    }
    const playerEquity = playerAccount ? round2(playerAccount.cash + playerMarkedHoldings) : playerStart

    const rawRows: Omit<CompetitorStanding, 'rank'>[] = [
      this.buildRow('player', '你（華西街操盤手）', '主角交易員', '自選 3,000 檔美股＋10 大 ETF', playerStart, playerEquity, playerHoldings,
        playerHoldings.length ? `目前重倉 ${playerHoldings[0]!.symbol}，目標幹掉股神！` : '手握現金觀望中，準備一舉超車三大傳奇！'),
      this.buildRow('buffett', '巴菲特 (Warren Buffett)', '奧馬哈波克夏股神', '全倉蘋果・可樂・美國運通等波克夏前十大', this.startingCash, bEval.equity, bEval.holdings,
        '「來罐冰櫻桃可口可樂吧，我的前十大核心持股從不輕易賣出。」'),
      this.buildRow('qingliu', '清流君', '指數化投資教主', '100% All-in 大盤 ETF (VTI·VOO·VEA·QQQ)', this.startingCash, qEval.equity, qEval.holdings,
        '「買進全市場大盤並長期持有！擇時與選股長期來看都是在白忙！」'),
      this.buildRow('banini', '巴逆逆', '八年級妖股反指標女神', '5x 融資專買迷因妖股追高殺低', this.startingCash, nEval.equity, nEval.holdings,
        this.baniniNote),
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
      ? holdings.slice(0, 4).map(h => `${h.symbol} ${h.shares}股`).join(' · ') + (holdings.length > 4 ? ` 等 ${holdings.length} 檔` : '')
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
      inDangerZone: returnPercent <= -7 && returnPercent > RAID_TRIGGER_RETURN_PCT,
      breachedRaidLine: returnPercent <= RAID_TRIGGER_RETURN_PCT,
    }
  }

  /** Returns a competitor who newly dropped to <= -10% return, triggering the angry retail raid. */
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
