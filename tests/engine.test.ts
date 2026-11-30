import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { ORDER_TIMEOUT_MS, QUOTE_FRESH_MS, SYMBOLS, TradingEngine, holdingStats, practiceTicks } from '../src/engine.ts'
import type { Side, SymbolId, Tick } from '../src/engine.ts'

const START = Date.UTC(2026, 0, 5, 15)

test('以收盤價為練習基準，基準步等價且保留前後的相對模擬走勢', () => {
  const prices = { AAPL: 358.54, MSFT: 492.85, NVDA: 150.49 }
  const reference = { step: 79, prices }
  const atReference = practiceTicks(reference.step, START, reference)
  assert.deepEqual(atReference, SYMBOLS.map(symbol => ({ symbol, price: prices[symbol], time: START })))
  const oldReference = practiceTicks(reference.step, START)
  for (const step of [0, 78, 80, 150, 499]) {
    const oldPath = practiceTicks(step, START)
    for (const [i, tick] of practiceTicks(step, START, reference).entries()) {
      const expectedRatio = oldPath[i]!.price / oldReference[i]!.price
      assert.ok(Math.abs(tick.price / prices[tick.symbol] - expectedRatio) < .00015)
    }
  }
})

function trade(engine: TradingEngine, offset: number, price: number, symbol: SymbolId = 'AAPL') {
  return engine.tick({ symbol, price, time: START + offset }, START + offset)
}

function order(engine: TradingEngine, id: string, side: Side, quantity: number, offset: number) {
  return engine.submit({ id, symbol: 'AAPL', side, quantity }, START + offset)
}

test('依交易後的下一筆同股成交價撮合，以帳戶淨值結算', () => {
  const engine = new TradingEngine()
  trade(engine, 0, 99)
  assert.equal(order(engine, 'buy-10', 'buy', 10, 1).status, 'pending')
  trade(engine, 2, 220, 'MSFT')
  trade(engine, 1, 88)
  assert.equal(engine.snapshot().cash, 10000)
  trade(engine, 3, 100)
  assert.equal(engine.snapshot().orders[0]!.fillPrice, 100)
  assert.equal(order(engine, 'sell-4', 'sell', 4, 4).status, 'pending')
  trade(engine, 5, 102)
  const result = engine.settle(START + 6)
  assert.deepEqual(
    [result.cash, result.positions.AAPL, result.equity, result.pnl, result.settled],
    [9408, 6, 10020, 20, true],
  )
  assert.deepEqual(result.orders.map(item => item.fillTime), [START + 3, START + 5])
})

test('委託重送及行情重播不會重複成交', () => {
  const engine = new TradingEngine()
  trade(engine, 0, 100)
  order(engine, 'one', 'buy', 2, 1)
  order(engine, 'one', 'buy', 2, 2)
  assert.equal(trade(engine, 3, 100), true)
  assert.equal(trade(engine, 3, 100), false)
  assert.equal(trade(engine, 2, 200), false)
  assert.equal(order(engine, 'one', 'buy', 2, 4).status, 'filled')
  assert.equal(engine.snapshot().positions.AAPL, 2)
  assert.equal(engine.snapshot().orders.length, 1)
})

test('整股、資金及持股限制適用於同時等候成交的委託', () => {
  const engine = new TradingEngine(201)
  trade(engine, 0, 100)
  for (const quantity of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(order(engine, String(quantity), 'buy', quantity, 1).status, 'rejected')
  }
  order(engine, 'first', 'buy', 2, 1)
  order(engine, 'second', 'buy', 1, 1)
  trade(engine, 2, 100.5)
  assert.equal(engine.snapshot().cash, 0)
  assert.equal(order(engine, 'second', 'buy', 1, 3).status, 'rejected')
  order(engine, 'sell1', 'sell', 2, 3)
  order(engine, 'sell2', 'sell', 1, 3)
  trade(engine, 4, 100)
  assert.equal(order(engine, 'sell2', 'sell', 1, 5).status, 'rejected')
  assert.deepEqual(engine.snapshot().positions.AAPL, 0)
  assert.equal(engine.snapshot().cash, 200)
})

test('合格成交、時間及序號檢查不會污染最後有效成交', () => {
  const engine = new TradingEngine()
  const base: Tick = { symbol: 'AAPL', price: 100, time: START, sequence: 5 }
  assert.equal(engine.tick(base, START), true)
  for (const candidate of [
    { ...base, eligible: false, time: START + 1 },
    { ...base, time: START - 1 },
    { ...base, sequence: 4 },
    { ...base, sequence: undefined },
    { ...base, sequence: Infinity },
    { ...base, price: NaN, time: START + 1 },
    { ...base, price: 0, time: START + 1 },
    { ...base, time: START + 2 },
  ]) assert.equal(engine.tick(candidate, START + 1), false)
  assert.equal(engine.tick({ ...base, sequence: 6, price: 101 }, START), true)
  assert.equal(engine.snapshot().quotes.AAPL!.price, 101)
})

test('休市、斷線及停牌期間停單，恢復後等待新成交', () => {
  const engine = new TradingEngine()
  let clock = 0
  trade(engine, clock++, 100)
  for (const state of ['closed', 'disconnected'] as const) {
    const start = clock++
    order(engine, 'before-' + state, 'buy', 1, start)
    engine.setMarket(state, START + clock++)
    assert.equal(engine.snapshot().orders.at(-1)!.status, 'cancelled')
    assert.equal(order(engine, 'during-' + state, 'buy', 1, clock++).status, 'rejected')
    assert.equal(trade(engine, clock++, 101), false)
    const open = clock++
    engine.setMarket('open', START + open)
    assert.equal(order(engine, 'waiting-' + state, 'buy', 1, clock++).status, 'rejected')
    assert.equal(engine.tick({ symbol: 'AAPL', price: 75, time: START + open - 1 }, START + clock), false)
    assert.equal(trade(engine, clock++, 102), true)
  }
  engine.setHalted('AAPL', true, START + clock++)
  assert.equal(order(engine, 'halted', 'buy', 1, clock++).status, 'rejected')
  assert.equal(trade(engine, clock++, 98, 'MSFT'), true)
  engine.setHalted('AAPL', false, START + clock++)
  assert.equal(order(engine, 'waiting', 'buy', 1, clock++).status, 'rejected')
  trade(engine, clock++, 99)
  assert.equal(order(engine, 'can-buy', 'buy', 1, clock++).status, 'pending')
})

test('行情過期不接單，委託逾時後的成交不會補填', () => {
  const engine = new TradingEngine()
  trade(engine, 0, 100)
  order(engine, 'timeout', 'buy', 3, 1)
  assert.equal(order(engine, 'stale', 'buy', 1, QUOTE_FRESH_MS).status, 'rejected')
  assert.equal(engine.tick({ symbol: 'MSFT', time: START, price: 50 }, START + QUOTE_FRESH_MS), false)
  trade(engine, ORDER_TIMEOUT_MS + 1, 100)
  assert.equal(engine.snapshot().orders[0]!.status, 'cancelled')
  assert.equal(engine.snapshot().cash, 10000)
})

test('結算凍結帳本及最新估價，快照內容與引擎隔離', () => {
  const engine = new TradingEngine()
  trade(engine, 0, 100)
  order(engine, 'held', 'buy', 1, 1)
  trade(engine, 2, 101)
  order(engine, 'waiting', 'sell', 1, 3)
  const final = engine.settle(START + 4)
  assert.equal(final.orders.at(-1)!.status, 'cancelled')
  assert.equal(trade(engine, 5, 200), false)
  assert.equal(order(engine, 'after', 'buy', 1, 6).status, 'rejected')
  assert.deepEqual(engine.settle(START + 7), final)
  final.history.AAPL[0]!.price = 0
  final.orders[0]!.status = 'rejected'
  assert.equal(engine.snapshot().history.AAPL[0]!.price, 100)
  assert.equal(engine.snapshot().orders[0]!.status, 'filled')
})

test('小數成交與費用為零的現金帳本維持精度', () => {
  const engine = new TradingEngine(1)
  trade(engine, 0, .1)
  order(engine, 'buy', 'buy', 3, 1)
  trade(engine, 2, .100001)
  assert.equal(engine.snapshot().cash, .699997)
  order(engine, 'sell', 'sell', 3, 3)
  trade(engine, 4, .100002)
  assert.equal(engine.settle(START + 5).pnl, .000003)
})

test('練習行情可重現、跨週期連續，各檔保存最近走勢', () => {
  const engine = new TradingEngine()
  for (let step = 0; step <= 600; step++) {
    const ticks = practiceTicks(step, START + step)
    assert.deepEqual(ticks, practiceTicks(step + 480, START + step))
    assert.deepEqual(ticks.map(tick => tick.symbol), SYMBOLS)
    for (const tick of ticks) assert.equal(engine.tick(tick, tick.time), true)
  }
  const { history, orders } = engine.snapshot()
  for (const symbol of SYMBOLS) {
    const path = history[symbol]
    assert.equal(path.length, 180)
    assert.equal(path.at(-1)!.time, START + 600)
    for (let i = 1; i < path.length; i++) assert.ok(Math.abs(path[i]!.price / path[i - 1]!.price - 1) < .01)
    assert.ok(new Set(path.map(tick => tick.price)).size > 40)
  }
  assert.equal(orders.length, 0)
})

test('holdingStats 依加權移動平均計算成本價、現價、未實現損益與報酬率', () => {
  const engine = new TradingEngine()
  trade(engine, 0, 100)
  assert.equal(holdingStats(engine.snapshot(), 'AAPL'), undefined)

  order(engine, 'b1', 'buy', 10, 1)
  trade(engine, 2, 100)
  order(engine, 'b2', 'buy', 10, 3)
  trade(engine, 4, 110)

  const mid = holdingStats(engine.snapshot(), 'AAPL')
  assert.ok(mid)
  assert.equal(mid.quantity, 20)
  assert.equal(mid.averageCost, 105)
  assert.equal(mid.currentPrice, 110)
  assert.equal(mid.marketValue, 2200)
  assert.equal(mid.unrealizedPnl, 100)
  assert.ok(Math.abs(mid.returnPercent - (100 / 2100) * 100) < 0.0001)

  // Partial sell preserves average cost ($105) on remaining shares
  order(engine, 's1', 'sell', 5, 5)
  trade(engine, 6, 120)
  const afterPartial = holdingStats(engine.snapshot(), 'AAPL')
  assert.ok(afterPartial)
  assert.equal(afterPartial.quantity, 15)
  assert.equal(afterPartial.averageCost, 105)
  assert.equal(afterPartial.currentPrice, 120)
  assert.equal(afterPartial.unrealizedPnl, 225)
  assert.ok(Math.abs(afterPartial.returnPercent - 14.2857) < 0.01)

  // Full close and reopen resets cost basis cleanly
  order(engine, 's2', 'sell', 15, 7)
  trade(engine, 8, 125)
  assert.equal(holdingStats(engine.snapshot(), 'AAPL'), undefined)

  order(engine, 'b3', 'buy', 4, 9)
  trade(engine, 10, 130)
  trade(engine, 11, 117)
  const reopened = holdingStats(engine.snapshot(), 'AAPL')
  assert.ok(reopened)
  assert.equal(reopened.quantity, 4)
  assert.equal(reopened.averageCost, 130)
  assert.equal(reopened.currentPrice, 117)
  assert.equal(reopened.unrealizedPnl, -52)
  assert.equal(reopened.returnPercent, -10)
})
