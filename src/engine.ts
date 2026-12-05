import { getInstrument } from './universe.ts'
export const SYMBOLS = ['AAPL', 'MSFT', 'NVDA'] as const
export type CoreSymbolId = typeof SYMBOLS[number]
export type SymbolId = string
export type MarketState = 'open' | 'closed' | 'disconnected'
export type Side = 'buy' | 'sell'
export type OrderType = 'market' | 'limit' | 'stop'
export type OrderStatus = 'pending' | 'filled' | 'rejected' | 'cancelled'

export interface Tick {
  symbol: SymbolId
  price: number
  time: number
  sequence?: number
  eligible?: boolean
}

export interface OrderRequest {
  id: string
  symbol: SymbolId
  side: Side
  quantity: number
  orderType?: OrderType
  limitPrice?: number
}

export interface Order extends OrderRequest {
  status: OrderStatus
  submittedAt: number
  reason?: string
  fillPrice?: number
  fillTime?: number
  fee?: number
  tax?: number
  forcedLiquidation?: boolean
}

export interface EngineOptions {
  feeRate?: number
  sellTaxRate?: number
  etfSellTaxRate?: number
  maxLeverage?: number
  allowShort?: boolean
  maintenanceRatio?: number
}

export interface Candle {
  open: number
  high: number
  low: number
  close: number
  time: number
}

export interface Snapshot {
  startingCash: number
  cash: number
  equity: number
  pnl: number
  positions: Record<SymbolId, number>
  quotes: Partial<Record<SymbolId, Tick>>
  history: Record<SymbolId, Tick[]>
  orders: Order[]
  market: MarketState
  halted: SymbolId[]
  settled: boolean
  totalFees: number
  totalTax: number
  grossExposure: number
  marginRatio: number
  liquidatedCount: number
  maxLeverage: number
  allowShort: boolean
  loanPrincipal: number
  loanCount: number
}

export interface HoldingStats {
  symbol: SymbolId
  quantity: number
  averageCost: number
  currentPrice: number
  marketValue: number
  unrealizedPnl: number
  returnPercent: number
}

export const QUOTE_FRESH_MS = 15_000
export const ORDER_TIMEOUT_MS = 15_000
const HISTORY_LIMIT = 180
const MICRODOLLARS = 1_000_000

function toUnits(dollars: number): bigint {
  const scaled = Math.round(dollars * MICRODOLLARS)
  if (!Number.isSafeInteger(scaled)) throw new RangeError('金額超出有效範圍')
  return BigInt(scaled)
}

function inDollars(units: bigint): number {
  return Number(units) / MICRODOLLARS
}

function validTime(time: number): boolean {
  return Number.isSafeInteger(time) && time >= 0
}

function scaleRateUnits(amountUnits: bigint, rate: number): bigint {
  if (!Number.isFinite(rate) || rate <= 0 || amountUnits <= 0n) return 0n
  const scaled = Math.round(Number(amountUnits) * rate)
  return Number.isSafeInteger(scaled) && scaled > 0 ? BigInt(scaled) : 0n
}

export function isEtfSymbol(symbol: string): boolean {
  return /^00\d{2,4}[A-Z]?\.TWO?$/.test(symbol) || getInstrument(symbol)?.kind === 'etf'
}

export function isSymbol(value: unknown): value is SymbolId {
  return typeof value === 'string' && /^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(value)
}

/** 將連續報價聚合為 K 線（OHLC）供前端與測試使用 */
export function buildCandles(ticks: readonly Tick[], bucketSize = 3): Candle[] {
  if (!ticks.length) return []
  const size = Math.max(1, Math.trunc(bucketSize))
  const out: Candle[] = []
  for (let i = 0; i < ticks.length; i += size) {
    const slice = ticks.slice(i, i + size)
    let high = -Infinity
    let low = Infinity
    for (const pt of slice) {
      if (pt.price > high) high = pt.price
      if (pt.price < low) low = pt.price
    }
    out.push({
      open: slice[0]!.price,
      high,
      low,
      close: slice[slice.length - 1]!.price,
      time: slice[slice.length - 1]!.time,
    })
  }
  return out
}

/** 計算收盤價簡易移動平均線（MA） */
export function computeMa(values: readonly number[], period = 5): (number | null)[] {
  const p = Math.max(1, Math.trunc(period))
  return values.map((_, idx) => {
    if (idx + 1 < p) return null
    let sum = 0
    for (let j = idx - p + 1; j <= idx; j++) sum += values[j]!
    return sum / p
  })
}

/** One account and one event stream per shift. Supports cash, margin, short selling, fees/tax, and limit/stop orders. */
export class TradingEngine {
  private initialUnits: bigint
  private cashUnits: bigint
  private totalFeeUnits = 0n
  private totalTaxUnits = 0n
  private liquidatedCount = 0
  private liquidationSeq = 0
  private loanPrincipalUnits = 0n
  private loanCount = 0
  private options: Required<EngineOptions>
  private readonly positions: Record<SymbolId, number> = { AAPL: 0, MSFT: 0, NVDA: 0 }
  private readonly quotes: Partial<Record<SymbolId, Tick>> = {}
  private readonly history: Record<SymbolId, Tick[]> = { AAPL: [], MSFT: [], NVDA: [] }
  private readonly orders = new Map<string, Order>()
  private readonly pending = new Set<Order>()
  private readonly halted = new Set<SymbolId>()
  private readonly ready = new Set<SymbolId>()
  private readonly resumeAt: Record<SymbolId, number> = { AAPL: 0, MSFT: 0, NVDA: 0 }
  private market: MarketState = 'open'
  private settled = false

  constructor(startingCash = 10_000, options: EngineOptions = {}) {
    if (startingCash < 0) throw new RangeError('起始現金須為非負金額')
    this.initialUnits = toUnits(startingCash)
    this.cashUnits = this.initialUnits
    this.options = {
      feeRate: options.feeRate ?? 0,
      sellTaxRate: options.sellTaxRate ?? 0,
      etfSellTaxRate: options.etfSellTaxRate ?? 0,
      maxLeverage: Math.max(1, Math.trunc(options.maxLeverage ?? 1)),
      allowShort: Boolean(options.allowShort),
      maintenanceRatio: options.maintenanceRatio ?? 0.15,
    }
  }

  updateOptions(partial: Partial<EngineOptions>): void {
    if (partial.feeRate !== undefined) this.options.feeRate = Math.max(0, partial.feeRate)
    if (partial.sellTaxRate !== undefined) this.options.sellTaxRate = Math.max(0, partial.sellTaxRate)
    if (partial.etfSellTaxRate !== undefined) this.options.etfSellTaxRate = Math.max(0, partial.etfSellTaxRate)
    if (partial.maxLeverage !== undefined) this.options.maxLeverage = Math.max(1, Math.trunc(partial.maxLeverage))
    if (partial.allowShort !== undefined) this.options.allowShort = Boolean(partial.allowShort)
    if (partial.maintenanceRatio !== undefined) this.options.maintenanceRatio = Math.max(0.01, partial.maintenanceRatio)
  }

  private ensureSymbol(symbol: SymbolId): void {
    if (this.positions[symbol] === undefined) this.positions[symbol] = 0
    if (this.history[symbol] === undefined) this.history[symbol] = []
    if (this.resumeAt[symbol] === undefined) this.resumeAt[symbol] = 0
  }

  setMarket(state: MarketState, now = Date.now()): void {
    if (this.settled || state === this.market || !validTime(now)) return
    this.market = state
    const known = new Set([...SYMBOLS, ...Object.keys(this.quotes), ...Object.keys(this.positions), ...Object.keys(this.history)])
    for (const symbol of known) this.resetStream(symbol, now)
    for (const order of this.pending) this.cancel(order, '市場狀態變更，委託已取消')
  }

  setHalted(symbol: SymbolId, halted: boolean, now = Date.now()): void {
    if (this.settled || !isSymbol(symbol) || !validTime(now) || this.halted.has(symbol) === halted) return
    this.ensureSymbol(symbol)
    if (halted) this.halted.add(symbol)
    else this.halted.delete(symbol)
    this.resetStream(symbol, now)
    for (const order of this.pending) {
      if (order.symbol === symbol) this.cancel(order, '股票交易狀態變更，委託已取消')
    }
  }

  private resetStream(symbol: SymbolId, now: number): void {
    this.ensureSymbol(symbol)
    this.ready.delete(symbol)
    this.resumeAt[symbol] = Math.max(this.resumeAt[symbol] ?? 0, now)
  }

  private cancel(order: Order, reason: string): void {
    order.status = 'cancelled'
    order.reason = reason
    this.pending.delete(order)
  }

  cancelOrder(orderId: string): boolean {
    if (this.settled) return false
    const order = this.orders.get(orderId)
    if (!order || order.status !== 'pending') return false
    this.cancel(order, '交易員手動撤單')
    return true
  }

  expire(now = Date.now()): void {
    if (!validTime(now)) return
    for (const order of this.pending) {
      const kind = order.orderType ?? 'market'
      if (kind === 'market' && now - order.submittedAt >= ORDER_TIMEOUT_MS) {
        this.cancel(order, '等待新成交逾時')
      }
    }
  }

  /** A repeated client ID returns the original order, including after settlement. */
  submit(request: OrderRequest, now = Date.now()): Order {
    this.expire(now)
    const existing = this.orders.get(request.id)
    if (existing) return { ...existing }

    const order: Order = { ...request, orderType: request.orderType ?? 'market', submittedAt: now, status: 'pending' }
    const reason = this.rejectionReason(request, now)
    if (reason) {
      order.status = 'rejected'
      order.reason = reason
    } else {
      this.pending.add(order)
    }
    // A closed shift has an immutable ledger, including its rejected orders.
    if (!this.settled) this.orders.set(request.id, order)
    return { ...order }
  }

  private rejectionReason(request: OrderRequest, now: number): string | undefined {
    if (this.settled) return '本班已結算'
    if (!validTime(now)) return '委託時間無效'
    if (typeof request.id !== 'string' || !request.id.trim()) return '缺少委託編號'
    if (!isSymbol(request.symbol)) return '不支援的股票'
    if (request.side !== 'buy' && request.side !== 'sell') return '不支援的買賣方向'
    if (!Number.isSafeInteger(request.quantity) || request.quantity <= 0) return '請輸入正整數股數'
    const kind = request.orderType ?? 'market'
    if (!['market', 'limit', 'stop'].includes(kind)) return '不支援的委託類型'
    if (kind !== 'market' && (request.limitPrice === undefined || !Number.isFinite(request.limitPrice) || request.limitPrice <= 0)) {
      return '限價或停損價須為正數'
    }
    if (this.market === 'closed') return '市場已休市'
    if (this.market === 'disconnected') return '行情連線中斷'
    if (this.halted.has(request.symbol)) return '股票暫停交易'
    const quote = this.quotes[request.symbol]
    if (!this.ready.has(request.symbol) || !quote) return '等待最新成交'
    if (now < quote.time || now - quote.time >= QUOTE_FRESH_MS) return '行情已過期，請等待最新成交'
    if (request.side === 'sell' && !this.options.allowShort && (this.positions[request.symbol] ?? 0) < request.quantity) {
      return '持股不足'
    }
    return undefined
  }

  private shouldTriggerOrder(order: Order, price: number): boolean {
    const kind = order.orderType ?? 'market'
    if (kind === 'market') return true
    const target = order.limitPrice
    if (target === undefined || !Number.isFinite(target)) return false
    if (kind === 'limit') {
      return order.side === 'buy' ? price <= target : price >= target
    }
    return order.side === 'sell' ? price <= target : price >= target
  }

  /** Call for each eligible trade in feed order. now is the local receipt time. */
  tick(event: Tick, now = Date.now()): boolean {
    if (this.settled || !validTime(now)) return false
    this.expire(now)
    const { symbol, time, price, sequence } = event
    if (!isSymbol(symbol) || event.eligible === false || !validTime(time)) return false
    this.ensureSymbol(symbol)
    if (this.market !== 'open' || this.halted.has(symbol) || time < (this.resumeAt[symbol] ?? 0)) return false
    if (time > now || now - time >= QUOTE_FRESH_MS) return false
    if (sequence !== undefined && !Number.isSafeInteger(sequence)) return false
    const scaled = Math.round(price * MICRODOLLARS)
    if (!Number.isSafeInteger(scaled) || scaled <= 0) return false
    const previous = this.quotes[symbol]
    if (previous && (time < previous.time || (time === previous.time &&
      (sequence === undefined || previous.sequence === undefined || sequence <= previous.sequence)))) return false

    const tick: Tick = { symbol, time, price: scaled / MICRODOLLARS }
    if (sequence !== undefined) tick.sequence = sequence
    this.ready.add(symbol)
    this.quotes[symbol] = tick
    const history = this.history[symbol]!
    history.push(tick)
    if (history.length > HISTORY_LIMIT) history.shift()
    for (const order of [...this.pending]) {
      if (order.symbol === symbol && time > order.submittedAt && this.shouldTriggerOrder(order, tick.price)) {
        this.execute(order, tick)
      }
    }
    this.checkMarginCall(now)
    return true
  }

  private computeExposureAndEquity(overrideSym?: SymbolId, overrideQty?: number, overridePriceUnits?: bigint): {
    equityUnits: bigint
    grossExposureUnits: bigint
    hasShort: boolean
  } {
    let equityUnits = this.cashUnits
    let grossExposureUnits = 0n
    let hasShort = false
    const allSyms = new Set([...Object.keys(this.positions), ...(overrideSym ? [overrideSym] : [])])
    for (const sym of allSyms) {
      const qty = sym === overrideSym && overrideQty !== undefined ? overrideQty : (this.positions[sym] ?? 0)
      if (qty === 0) continue
      if (qty < 0) hasShort = true
      const pxUnits = sym === overrideSym && overridePriceUnits !== undefined
        ? overridePriceUnits
        : this.quotes[sym] ? toUnits(this.quotes[sym]!.price) : 0n
      if (pxUnits <= 0n) continue
      const qtyBig = BigInt(qty)
      const absQtyBig = qtyBig < 0n ? -qtyBig : qtyBig
      equityUnits += pxUnits * qtyBig
      grossExposureUnits += pxUnits * absQtyBig
    }
    return { equityUnits, grossExposureUnits, hasShort }
  }

  private execute(order: Order, tick: Tick): void {
    this.ensureSymbol(order.symbol)
    const priceUnits = toUnits(tick.price)
    const total = priceUnits * BigInt(order.quantity)
    const held = this.positions[order.symbol] ?? 0
    const buying = order.side === 'buy'
    this.pending.delete(order)

    const feeUnits = scaleRateUnits(total, this.options.feeRate)
    const taxRate = isEtfSymbol(order.symbol) ? this.options.etfSellTaxRate : this.options.sellTaxRate
    const taxUnits = buying ? 0n : scaleRateUnits(total, taxRate)

    if (buying && !Number.isSafeInteger(held + order.quantity)) {
      order.status = 'rejected'
      order.reason = '股數超出有效範圍'
      return
    }
    if (!buying && !this.options.allowShort && held < order.quantity) {
      order.status = 'rejected'
      order.reason = '持股不足'
      return
    }

    const projectedPos = held + (buying ? order.quantity : -order.quantity)
    const isLeveragedMode = this.options.maxLeverage > 1 || this.options.allowShort

    if (!isLeveragedMode) {
      if (buying && this.cashUnits < total + feeUnits) {
        order.status = 'rejected'
        order.reason = '可用現金不足'
        return
      }
    } else {
      const sameSideOrFlat = (held > 0 && projectedPos >= 0) || (held < 0 && projectedPos <= 0)
      const reducing = sameSideOrFlat && Math.abs(projectedPos) < Math.abs(held)
      if (!reducing) {
        const current = this.computeExposureAndEquity(order.symbol, held, priceUnits)
        const projectedEquity = current.equityUnits - feeUnits - taxUnits
        const after = this.computeExposureAndEquity(order.symbol, projectedPos, priceUnits)
        const limitUnits = projectedEquity * BigInt(this.options.maxLeverage)
        if (projectedEquity <= 0n || after.grossExposureUnits > limitUnits) {
          order.status = 'rejected'
          order.reason = '保證金／槓桿額度不足'
          return
        }
      }
    }

    this.cashUnits += buying ? -(total + feeUnits) : (total - feeUnits - taxUnits)
    this.totalFeeUnits += feeUnits
    this.totalTaxUnits += taxUnits
    this.positions[order.symbol] = projectedPos
    order.status = 'filled'
    order.fillPrice = tick.price
    order.fillTime = tick.time
    order.fee = inDollars(feeUnits)
    order.tax = inDollars(taxUnits)
  }

  private checkMarginCall(now: number): void {
    if (this.options.maxLeverage <= 1 && !this.options.allowShort) return
    const { equityUnits, grossExposureUnits, hasShort } = this.computeExposureAndEquity()
    if (grossExposureUnits <= 0n) return
    const leveraged = this.cashUnits < 0n || hasShort
    if (!leveraged) return
    const ratio = Number(equityUnits) / Number(grossExposureUnits)
    if (ratio > this.options.maintenanceRatio) return

    // Margin Call：市價強制平倉所有部位
    for (const [symbol, qty] of Object.entries(this.positions)) {
      if (!qty) continue
      const tick = this.quotes[symbol]
      if (!tick) continue
      const absQty = Math.abs(qty)
      const closingBuy = qty < 0
      const total = toUnits(tick.price) * BigInt(absQty)
      const feeUnits = scaleRateUnits(total, this.options.feeRate)
      const taxRate = isEtfSymbol(symbol) ? this.options.etfSellTaxRate : this.options.sellTaxRate
      const taxUnits = closingBuy ? 0n : scaleRateUnits(total, taxRate)

      this.cashUnits += closingBuy ? -(total + feeUnits) : (total - feeUnits - taxUnits)
      this.totalFeeUnits += feeUnits
      this.totalTaxUnits += taxUnits
      this.positions[symbol] = 0

      const liqId = `margin-liq-${++this.liquidationSeq}-${symbol}`
      this.orders.set(liqId, {
        id: liqId,
        symbol,
        side: closingBuy ? 'buy' : 'sell',
        quantity: absQty,
        orderType: 'market',
        status: 'filled',
        submittedAt: now,
        fillPrice: tick.price,
        fillTime: tick.time,
        fee: inDollars(feeUnits),
        tax: inDollars(taxUnits),
        forcedLiquidation: true,
        reason: '維持率不足，遭斷頭強制平倉',
      })
    }

    for (const pendingOrder of this.pending) {
      this.cancel(pendingOrder, '遭斷頭強制平倉，未成交委託取消')
    }
    this.liquidatedCount += 1
  }

  /** Borrows emergency liquidity from Wang; adds principal to cash and principal*(1+interestRate) to initial capital. */
  borrowLoan(
    principal: number,
    interestRate = 0.08,
  ): { ok: boolean; reason?: string; principal: number; fee: number; repayment: number } {
    if (this.settled) {
      return { ok: false, reason: '本班已結算，無法借款週轉', principal: 0, fee: 0, repayment: 0 }
    }
    if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(interestRate) || interestRate < 0) {
      return { ok: false, reason: '無效的借款金額或利率', principal: 0, fee: 0, repayment: 0 }
    }
    const principalUnits = toUnits(principal)
    const repayUnits = toUnits(principal * (1 + interestRate))
    const feeUnits = repayUnits - principalUnits
    this.cashUnits += principalUnits
    this.initialUnits += repayUnits
    this.loanPrincipalUnits += repayUnits
    this.loanCount += 1
    return {
      ok: true,
      principal: inDollars(principalUnits),
      fee: inDollars(feeUnits),
      repayment: inDollars(repayUnits),
    }
  }

  settle(now = Date.now()): Snapshot {
    this.expire(now)
    for (const order of this.pending) this.cancel(order, '本班已結算')
    this.settled = true
    return this.snapshot()
  }

  forceLiquidateAndSettle(reason = '散戶暴動送醫，系統強制市價平倉', now = Date.now()): Snapshot {
    if (this.settled) return this.snapshot()
    this.expire(now)
    for (const pendingOrder of this.pending) {
      this.cancel(pendingOrder, `${reason}，未成交委託取消`)
    }
    for (const [symbol, qty] of Object.entries(this.positions)) {
      if (!qty) continue
      const tick = this.quotes[symbol]
      if (!tick) continue
      const absQty = Math.abs(qty)
      const closingBuy = qty < 0
      const total = toUnits(tick.price) * BigInt(absQty)
      const feeUnits = scaleRateUnits(total, this.options.feeRate)
      const taxRate = isEtfSymbol(symbol) ? this.options.etfSellTaxRate : this.options.sellTaxRate
      const taxUnits = closingBuy ? 0n : scaleRateUnits(total, taxRate)

      this.cashUnits += closingBuy ? -(total + feeUnits) : (total - feeUnits - taxUnits)
      this.totalFeeUnits += feeUnits
      this.totalTaxUnits += taxUnits
      this.positions[symbol] = 0

      const liqId = `er-liq-${++this.liquidationSeq}-${symbol}`
      this.orders.set(liqId, {
        id: liqId,
        symbol,
        side: closingBuy ? 'buy' : 'sell',
        quantity: absQty,
        orderType: 'market',
        status: 'filled',
        submittedAt: now,
        fillPrice: tick.price,
        fillTime: tick.time,
        fee: inDollars(feeUnits),
        tax: inDollars(taxUnits),
        forcedLiquidation: true,
        reason,
      })
    }
    this.settled = true
    return this.snapshot()
  }

  snapshot(): Snapshot {
    let equity = this.cashUnits
    let grossExposureUnits = 0n
    const quotes: Snapshot['quotes'] = {}
    const history: Snapshot['history'] = {}
    const positions: Snapshot['positions'] = {}
    const allSymbols = new Set<string>([
      ...SYMBOLS,
      ...Object.keys(this.positions),
      ...Object.keys(this.quotes),
      ...Object.keys(this.history),
    ])
    for (const symbol of allSymbols) {
      const qty = this.positions[symbol] ?? 0
      positions[symbol] = qty
      const tick = this.quotes[symbol]
      if (tick) {
        const pxUnits = toUnits(tick.price)
        const qtyBig = BigInt(qty)
        const absQtyBig = qtyBig < 0n ? -qtyBig : qtyBig
        equity += pxUnits * qtyBig
        grossExposureUnits += pxUnits * absQtyBig
        quotes[symbol] = { ...tick }
      }
      history[symbol] = (this.history[symbol] ?? []).map(point => ({ ...point }))
    }
    const marginRatio = grossExposureUnits <= 0n
      ? 999
      : equity <= 0n
        ? 0
        : Math.round((Number(equity) / Number(grossExposureUnits)) * 1000) / 10

    return {
      startingCash: inDollars(this.initialUnits),
      cash: inDollars(this.cashUnits),
      equity: inDollars(equity),
      pnl: inDollars(equity - this.initialUnits),
      positions,
      quotes,
      history,
      orders: Array.from(this.orders.values(), order => ({ ...order })),
      market: this.market,
      halted: Array.from(this.halted),
      settled: this.settled,
      totalFees: inDollars(this.totalFeeUnits),
      totalTax: inDollars(this.totalTaxUnits),
      grossExposure: inDollars(grossExposureUnits),
      marginRatio,
      liquidatedCount: this.liquidatedCount,
      maxLeverage: this.options.maxLeverage,
      allowShort: this.options.allowShort,
      loanPrincipal: inDollars(this.loanPrincipalUnits),
      loanCount: this.loanCount,
    }
  }
}

/** Computes moving weighted-average cost, current mark, unrealized PnL, and return % for long or short positions. */
export function holdingStats(account: Snapshot, symbol: SymbolId, markPrice?: number): HoldingStats | undefined {
  const quantity = account.positions[symbol]
  if (!Number.isSafeInteger(quantity) || quantity === 0) return undefined

  const price = markPrice ?? account.quotes[symbol]?.price
  if (price === undefined || !Number.isFinite(price) || price <= 0) return undefined

  const filled = account.orders
    .filter(
      order => order.symbol === symbol
        && order.status === 'filled'
        && Number.isSafeInteger(order.quantity) && order.quantity > 0
        && order.fillPrice !== undefined && Number.isFinite(order.fillPrice) && order.fillPrice > 0,
    )
    .sort((a, b) => (a.fillTime ?? a.submittedAt) - (b.fillTime ?? b.submittedAt))

  let shares = 0n // signed: >0 long, <0 short
  let costUnits = 0n // unsigned notional cost basis of current open shares
  for (const order of filled) {
    const absDelta = BigInt(order.quantity)
    const buying = order.side === 'buy'
    const fillUnits = toUnits(order.fillPrice!)

    if (shares === 0n) {
      shares = buying ? absDelta : -absDelta
      costUnits = fillUnits * absDelta
    } else if ((shares > 0n && buying) || (shares < 0n && !buying)) {
      shares += buying ? absDelta : -absDelta
      costUnits += fillUnits * absDelta
    } else {
      const existingAbs = shares < 0n ? -shares : shares
      if (absDelta < existingAbs) {
        const remaining = existingAbs - absDelta
        costUnits = (costUnits * remaining + existingAbs / 2n) / existingAbs
        shares = shares > 0n ? remaining : -remaining
      } else if (absDelta === existingAbs) {
        shares = 0n
        costUnits = 0n
      } else {
        const remainder = absDelta - existingAbs
        shares = buying ? remainder : -remainder
        costUnits = fillUnits * remainder
      }
    }
  }

  const absQty = Math.abs(quantity)
  const absQtyBig = BigInt(absQty)
  const sharesAbs = shares < 0n ? -shares : shares
  let totalCostUnits: bigint
  if (sharesAbs <= 0n) {
    totalCostUnits = toUnits(price) * absQtyBig
  } else if (sharesAbs !== absQtyBig) {
    totalCostUnits = (costUnits * absQtyBig + sharesAbs / 2n) / sharesAbs
  } else {
    totalCostUnits = costUnits
  }

  const priceUnits = toUnits(price)
  const currentAbsUnits = priceUnits * absQtyBig
  const signedMarketUnits = priceUnits * BigInt(quantity)
  const unrealizedUnits = quantity > 0
    ? (currentAbsUnits - totalCostUnits)
    : (totalCostUnits - currentAbsUnits)

  const averageCost = inDollars(totalCostUnits) / absQty
  const marketValue = inDollars(signedMarketUnits)
  const unrealizedPnl = inDollars(unrealizedUnits)
  const returnPercent = totalCostUnits > 0n ? (Number(unrealizedUnits) / Number(totalCostUnits)) * 100 : 0

  return {
    symbol,
    quantity,
    averageCost,
    currentPrice: price,
    marketValue,
    unrealizedPnl,
    returnPercent,
  }
}

const practiceBase: Record<CoreSymbolId, number> = { AAPL: 234.82, MSFT: 458.36, NVDA: 177.54 }
const pricePath = [0, .002, -.003, .001, .008, .006, .016, .011, .020, .017, .024, .013, .010, -.002, .004, .002]
const PERIOD = 480

export interface PracticeReference {
  step: number
  prices: Record<CoreSymbolId, number>
}

function practiceFactor(step: number, index: number): number {
  const phase = ((Math.trunc(step) + 117 * index) % PERIOD + PERIOD) % PERIOD
  const segment = phase * pricePath.length / PERIOD
  const left = Math.floor(segment)
  const fraction = segment - left
  const a = pricePath[left]!
  const b = pricePath[(left + 1) % pricePath.length]!
  const theta = phase * 2 * Math.PI / PERIOD
  const variation = .0017 * Math.sin(17 * theta) + .0011 * Math.sin(63 * theta + index)
  return 1 + a + (b - a) * fraction + variation
}

/** Reference prices set the level of the simulated path. All movements are synthetic. */
export function practiceTicks(step: number, time: number, reference?: PracticeReference): Array<Tick & { symbol: CoreSymbolId }> {
  return SYMBOLS.map((symbol, index) => {
    const factor = practiceFactor(step, index)
    if (reference) {
      const ratio = factor / practiceFactor(reference.step, index)
      const base = reference.prices[symbol]
      return { symbol, price: ratio === 1 ? base : Math.round(base * ratio * 100) / 100, time }
    }
    const price = practiceBase[symbol] * factor
    return { symbol, price: Math.round(price * 100) / 100, time }
  })
}
