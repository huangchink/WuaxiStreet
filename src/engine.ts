export const SYMBOLS = ['AAPL', 'MSFT', 'NVDA'] as const
export type CoreSymbolId = typeof SYMBOLS[number]
export type SymbolId = string
export type MarketState = 'open' | 'closed' | 'disconnected'
export type Side = 'buy' | 'sell'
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
}

export interface Order extends OrderRequest {
  status: OrderStatus
  submittedAt: number
  reason?: string
  fillPrice?: number
  fillTime?: number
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

export function isSymbol(value: unknown): value is SymbolId {
  return typeof value === 'string' && /^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(value)
}

/** One account and one event stream per shift. Event prices are USD per share. */
export class TradingEngine {
  private readonly initialUnits: bigint
  private cashUnits: bigint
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

  constructor(startingCash = 10_000) {
    if (startingCash < 0) throw new RangeError('起始現金須為非負金額')
    this.initialUnits = toUnits(startingCash)
    this.cashUnits = this.initialUnits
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

  expire(now = Date.now()): void {
    if (!validTime(now)) return
    for (const order of this.pending) {
      if (now - order.submittedAt >= ORDER_TIMEOUT_MS) this.cancel(order, '等待新成交逾時')
    }
  }

  /** A repeated client ID returns the original order, including after settlement. */
  submit(request: OrderRequest, now = Date.now()): Order {
    this.expire(now)
    const existing = this.orders.get(request.id)
    if (existing) return { ...existing }

    const order: Order = { ...request, submittedAt: now, status: 'pending' }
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
    if (this.market === 'closed') return '市場已休市'
    if (this.market === 'disconnected') return '行情連線中斷'
    if (this.halted.has(request.symbol)) return '股票暫停交易'
    const quote = this.quotes[request.symbol]
    if (!this.ready.has(request.symbol) || !quote) return '等待最新成交'
    if (now < quote.time || now - quote.time >= QUOTE_FRESH_MS) return '行情已過期，請等待最新成交'
    if (request.side === 'sell' && (this.positions[request.symbol] ?? 0) < request.quantity) return '持股不足'
    return undefined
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
    for (const order of this.pending) {
      if (order.symbol === symbol && time > order.submittedAt) this.execute(order, tick)
    }
    return true
  }

  private execute(order: Order, tick: Tick): void {
    this.ensureSymbol(order.symbol)
    const total = toUnits(tick.price) * BigInt(order.quantity)
    const held = this.positions[order.symbol] ?? 0
    this.pending.delete(order)
    if (order.side === 'buy' && this.cashUnits < total) {
      order.status = 'rejected'
      order.reason = '可用現金不足'
      return
    }
    if (order.side === 'sell' && held < order.quantity) {
      order.status = 'rejected'
      order.reason = '持股不足'
      return
    }
    if (order.side === 'buy' && !Number.isSafeInteger(held + order.quantity)) {
      order.status = 'rejected'
      order.reason = '股數超出有效範圍'
      return
    }

    const buying = order.side === 'buy'
    this.cashUnits += buying ? -total : total
    this.positions[order.symbol] = held + (buying ? order.quantity : -order.quantity)
    order.status = 'filled'
    order.fillPrice = tick.price
    order.fillTime = tick.time
  }

  settle(now = Date.now()): Snapshot {
    this.expire(now)
    for (const order of this.pending) this.cancel(order, '本班已結算')
    this.settled = true
    return this.snapshot()
  }

  snapshot(): Snapshot {
    let equity = this.cashUnits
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
        equity += toUnits(tick.price) * BigInt(qty)
        quotes[symbol] = { ...tick }
      }
      history[symbol] = (this.history[symbol] ?? []).map(point => ({ ...point }))
    }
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
    }
  }
}

/** Computes moving weighted-average cost, current mark, unrealized PnL, and return %. */
export function holdingStats(account: Snapshot, symbol: SymbolId, markPrice?: number): HoldingStats | undefined {
  const quantity = account.positions[symbol]
  if (!Number.isSafeInteger(quantity) || quantity <= 0) return undefined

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

  let shares = 0n
  let costUnits = 0n
  for (const order of filled) {
    const qty = BigInt(order.quantity)
    if (order.side === 'buy') {
      costUnits += toUnits(order.fillPrice!) * qty
      shares += qty
    } else if (qty >= shares) {
      shares = 0n
      costUnits = 0n
    } else {
      const remaining = shares - qty
      costUnits = (costUnits * remaining + shares / 2n) / shares
      shares = remaining
    }
  }

  const qtyBig = BigInt(quantity)
  let totalCostUnits: bigint
  if (shares <= 0n) {
    totalCostUnits = toUnits(price) * qtyBig
  } else if (shares !== qtyBig) {
    totalCostUnits = (costUnits * qtyBig + shares / 2n) / shares
  } else {
    totalCostUnits = costUnits
  }

  const marketValueUnits = toUnits(price) * qtyBig
  const unrealizedUnits = marketValueUnits - totalCostUnits
  const averageCost = inDollars(totalCostUnits) / quantity
  const marketValue = inDollars(marketValueUnits)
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
