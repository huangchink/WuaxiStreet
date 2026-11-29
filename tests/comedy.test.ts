import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  ComedyDirector,
  createComedyStats,
  drawFortune,
  evaluateShiftRoast,
  flipDestinyCoin,
  getNpcReaction,
} from '../src/comedy.ts'
import type { Snapshot } from '../src/engine.ts'

function makeSnapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    startingCash: 10000,
    cash: 10000,
    equity: 10000,
    pnl: 0,
    positions: { AAPL: 0, MSFT: 0, NVDA: 0 },
    quotes: {
      AAPL: { symbol: 'AAPL', price: 350, time: 1000 },
      MSFT: { symbol: 'MSFT', price: 490, time: 1000 },
      NVDA: { symbol: 'NVDA', price: 150, time: 1000 },
    },
    history: { AAPL: [], MSFT: [], NVDA: [] },
    orders: [],
    market: 'open',
    halted: [],
    settled: true,
    ...overrides,
  }
}

test('ComedyDirector 產生不重複新聞、冥燈阿哲反指標方向與安全價格邊界', () => {
  const director = new ComedyDirector()
  const first = director.nextFakeNews(() => 0)
  const second = director.nextFakeNews(() => 0)
  assert.notEqual(first.id, second.id)
  assert.ok(first.headline.length > 5)

  // Intern buys (roll < 0.7) -> stock target dips below current level
  director.reset()
  const buyCall = director.nextInternCall(() => 0.2)
  assert.equal(buyCall.action, 'buy')
  assert.ok(director.getTargetMultiplier(buyCall.symbol) < 1)

  // Intern sells (roll >= 0.7) -> stock target rebounds above 1
  director.reset()
  const sellCall = director.nextInternCall(() => 0.9)
  assert.equal(sellCall.action, 'sell')
  assert.ok(director.getTargetMultiplier(sellCall.symbol) > 1)

  // Step modifiers smoothly adjust prices and reset restores 1.0
  for (let i = 0; i < 6; i++) director.stepModifiers()
  const ticks = director.applyToTicks([
    { symbol: 'AAPL', price: 100, time: 5000 },
    { symbol: 'MSFT', price: 200, time: 5000 },
    { symbol: 'NVDA', price: 150, time: 5000 },
  ])
  for (const tick of ticks) {
    assert.ok(tick.price >= 72 && tick.price <= 270)
    assert.equal(Math.round(tick.price * 100) / 100, tick.price)
  }

  director.reset()
  assert.equal(director.getMultiplier(sellCall.symbol), 1)
  assert.equal(director.latestNews, undefined)
  assert.equal(director.latestInternCall, undefined)
})

test('NPC 會隨帳戶損益與情境切換心情與對話', () => {
  const happyKevin = getNpcReaction('kevin', {
    account: makeSnapshot({ pnl: 120 }),
    mode: 'practice',
    scene: 'floor',
  })
  assert.equal(happyKevin.mood, 'happy')
  assert.equal(happyKevin.prop, 'champagne')

  const naggingKevin = getNpcReaction('kevin', {
    account: makeSnapshot({ pnl: -15 }),
    mode: 'practice',
    scene: 'floor',
  })
  assert.equal(naggingKevin.mood, 'nagging')
  assert.equal(naggingKevin.prop, 'clipboard')

  const boxKevin = getNpcReaction('kevin', {
    account: makeSnapshot({ pnl: -120 }),
    mode: 'practice',
    scene: 'floor',
  })
  assert.equal(boxKevin.mood, 'box')
  assert.equal(boxKevin.prop, 'box')

  const brokeAuntie = getNpcReaction('auntie', {
    account: makeSnapshot({
      pnl: -20,
      orders: [
        {
          id: 'r1',
          symbol: 'NVDA',
          side: 'buy',
          quantity: 999,
          status: 'rejected',
          submittedAt: 100,
          reason: '可用現金不足',
        },
      ],
    }),
    mode: 'practice',
    scene: 'floor',
  })
  assert.match(brokeAuntie.line, /沒錢/)

  const lossAuntie = getNpcReaction('auntie', {
    account: makeSnapshot({ pnl: -30 }),
    mode: 'practice',
    scene: 'floor',
  })
  assert.match(lossAuntie.line, /茶葉蛋|淚水/)

  const activeIntern = getNpcReaction('ahzhe', {
    account: makeSnapshot(),
    mode: 'practice',
    scene: 'floor',
    internCall: { symbol: 'NVDA', action: 'buy', speech: '「衝啊 NVDA！」', createdAtStep: 9 },
  })
  assert.match(activeIntern.line, /NVDA/)
})

test('結算稱號評分函式能正確辨識各種玩家流派與結局場景', () => {
  const baseStats = createComedyStats()

  const zeroTrade = evaluateShiftRoast(makeSnapshot({ orders: [], pnl: 0 }), baseStats)
  assert.equal(zeroTrade.badge, '🏆 薪水小偷宗師')
  assert.equal(zeroTrade.recommendedScene, 'floor')

  const panicLoss = evaluateShiftRoast(
    makeSnapshot({
      pnl: -50,
      orders: [{ id: '1', symbol: 'AAPL', side: 'sell', quantity: 1, status: 'filled', submittedAt: 1 }],
    }),
    { ...baseStats, panicPresses: 1 },
  )
  assert.equal(panicLoss.badge, '🚨 恐慌指數代言人')
  assert.equal(panicLoss.recommendedScene, 'park')

  const noCash = evaluateShiftRoast(
    makeSnapshot({
      pnl: -10,
      orders: [
        { id: '1', symbol: 'AAPL', side: 'buy', quantity: 999, status: 'rejected', submittedAt: 1, reason: '可用現金不足' },
        { id: '2', symbol: 'AAPL', side: 'buy', quantity: 999, status: 'rejected', submittedAt: 2, reason: '可用現金不足' },
      ],
    }),
    baseStats,
  )
  assert.equal(noCash.badge, '💸 無本當沖夢想家')

  const bigLoss = evaluateShiftRoast(
    makeSnapshot({
      pnl: -260,
      orders: [{ id: '1', symbol: 'NVDA', side: 'buy', quantity: 5, status: 'filled', submittedAt: 1 }],
    }),
    baseStats,
  )
  assert.equal(bigLoss.badge, '📦 中央公園紙箱榮譽住戶')
  assert.equal(bigLoss.recommendedScene, 'park')

  const bigWin = evaluateShiftRoast(
    makeSnapshot({
      pnl: 320,
      orders: [{ id: '1', symbol: 'NVDA', side: 'buy', quantity: 5, status: 'filled', submittedAt: 1 }],
    }),
    { ...baseStats, woodfishHits: 4, coffees: 2, shredded: 1 },
  )
  assert.equal(bigWin.badge, '🛥️ 華爾街之狼（吉娃娃分部）')
  assert.equal(bigWin.recommendedScene, 'yacht')
  assert.match(bigWin.statsLine, /敲木魚 4 次/)
})

test('金牛靈籤與命運硬幣在邊界隨機數下表現正確', () => {
  const firstStick = drawFortune(() => 0)
  const lastStick = drawFortune(() => 0.999)
  assert.ok(firstStick.title.length > 0 && firstStick.poem.length > 0)
  assert.ok(lastStick.title.length > 0 && lastStick.advice.length > 0)

  assert.equal(flipDestinyCoin(() => 0.1), 'heads')
  assert.equal(flipDestinyCoin(() => 0.7), 'tails')
  assert.equal(flipDestinyCoin(() => 0.98), 'edge')
})
