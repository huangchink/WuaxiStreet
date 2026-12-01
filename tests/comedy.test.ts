import { US_SECTOR_BOARDS, boardSymbols, marketRows, usSectorBoardData, usSectorSymbols } from '../src/market-board.ts'
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  ZHEZHE_NEWS_ITEMS,
  createComedyStats,
  drawClawPrize,
  drawFortune,
  evaluateShiftRoast,
  flipDestinyCoin,
  getNpcReaction,
  getZhezheNewsItem,
} from '../src/comedy.ts'
import { classifyUsSession } from '../src/sessions.ts'
import { quoteReader } from '../server/quotes.mjs'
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

test('classifyUsSession 涵蓋盤中、盤前、盤後、24H 夜盤、週末與美股休市假日', () => {
  assert.equal(classifyUsSession(Date.parse('2026-11-30T15:30:00Z')).session, 'regular')
  assert.equal(classifyUsSession(Date.parse('2026-11-30T13:30:00Z')).session, 'pre')
  assert.equal(classifyUsSession(Date.parse('2026-11-30T22:30:00Z')).session, 'post')
  assert.equal(classifyUsSession(Date.parse('2026-12-01T06:30:00Z')).session, 'overnight')
  assert.equal(classifyUsSession(Date.parse('2026-11-30T01:30:00Z')).session, 'overnight')

  const friNight = classifyUsSession(Date.parse('2026-11-28T01:30:00Z'))
  assert.equal(friNight.session, 'closed')
  assert.equal(friNight.tradable, false)
  assert.equal(friNight.isHoliday, true)

  assert.equal(classifyUsSession(Date.parse('2026-11-28T19:00:00Z')).session, 'closed')
  assert.equal(classifyUsSession(Date.parse('2026-11-26T15:00:00Z')).session, 'closed') // Thanksgiving
  assert.equal(classifyUsSession(Date.parse('2026-04-03T14:30:00Z')).session, 'closed') // Good Friday

  // Black Friday early close (13:00 ET)
  assert.equal(classifyUsSession(Date.parse('2026-11-27T17:30:00Z')).session, 'regular')
  assert.equal(classifyUsSession(Date.parse('2026-11-27T18:30:00Z')).session, 'post')
})

test('quoteReader 依時段選用盤前/夜盤 fulldayPrice 或收盤價，且有快取機制', async () => {
  let calls = 0
  let now = Date.parse('2026-11-30T13:30:00Z') // Monday 08:30 ET (pre-market)
  const reader = quoteReader({
    clock: () => now,
    ttlMs: 3500,
    request: async url => {
      calls += 1
      const symbol = new URL(url).pathname.split('/').pop()
      const base = symbol === 'AAPL' ? 358.54 : symbol === 'MSFT' ? 492.85 : 150.49
      const fullday = symbol === 'NVDA' ? 147.25 : base + 1.1
      return {
        ok: true,
        status: 200,
        json: async () => ({
          chart: {
            result: [{
              meta: {
                regularMarketPrice: base,
                regularMarketTime: Math.floor(Date.parse('2026-11-27T18:00:00Z') / 1000),
                chartPreviousClose: base - 2,
                fulldayPrice: fullday,
              },
              timestamp: [
                Math.floor(Date.parse('2026-11-25T20:00:00Z') / 1000),
                Math.floor(Date.parse('2026-11-27T17:58:00Z') / 1000),
                Math.floor(Date.parse('2026-11-30T13:28:00Z') / 1000),
              ],
              indicators: {
                quote: [{ close: [base - 2, base, fullday] }],
              },
            }],
          },
        }),
      }
    },
  })

  const pre = await reader()
  assert.equal(pre.available, true)
  assert.equal(pre.session.session, 'pre')
  assert.equal(pre.quotes.NVDA.price, 147.25)
  assert.equal(pre.quotes.NVDA.referenceClose, 150.49)
  assert.equal(pre.closes.at(-1).date, '2026-11-27')
  assert.equal(calls, 3)

  // Cached hit inside ttlMs should not fetch upstream again
  now += 1000
  await reader()
  assert.equal(calls, 3)

  // Holiday weekend should expose regularMarketPrice and closed session
  now = Date.parse('2026-12-05T19:00:00Z')
  const closed = await reader()
  assert.equal(closed.session.session, 'closed')
  assert.equal(closed.quotes.NVDA.price, 150.49)
  assert.equal(calls, 6)
})

test('quoteReader 盤中漲跌幅以 previousClose 為主，不被 5d chartPreviousClose 污染', async () => {
  const now = Date.parse('2026-11-30T15:30:00Z') // Monday 10:30 ET (regular)
  const reader = quoteReader({
    clock: () => now,
    request: async url => {
      const symbol = new URL(url).pathname.split('/').pop()
      const prevClose = symbol === 'NVDA' ? 150.49 : symbol === 'AAPL' ? 358.54 : 492.85
      const fiveDaysAgo = symbol === 'NVDA' ? 125.53 : symbol === 'AAPL' ? 342.56 : 484.52
      const regPrice = symbol === 'NVDA' ? 148.23 : symbol === 'AAPL' ? 355.59 : 493.65
      return {
        ok: true,
        status: 200,
        json: async () => ({
          chart: {
            result: [{
              meta: {
                regularMarketPrice: regPrice,
                regularMarketTime: Math.floor(now / 1000),
                previousClose: prevClose,
                chartPreviousClose: fiveDaysAgo,
              },
              timestamp: [
                Math.floor(Date.parse('2026-11-27T17:58:00Z') / 1000),
                Math.floor(Date.parse('2026-11-30T14:32:00Z') / 1000),
                Math.floor(Date.parse('2026-11-30T15:28:00Z') / 1000),
              ],
              indicators: {
                quote: [{ close: [prevClose, regPrice + 0.5, regPrice] }],
              },
            }],
          },
        }),
      }
    },
  })

  const res = await reader()
  assert.equal(res.session.session, 'regular')
  assert.equal(res.quotes.NVDA.price, 148.23)
  assert.equal(res.quotes.NVDA.referenceClose, 150.49)
  assert.ok(Math.abs(res.quotes.NVDA.changePercent - ((148.23 / 150.49 - 1) * 100)) < 0.001)
  assert.deepEqual(res.quotes.NVDA.series, [148.73, 148.23])
  assert.equal(res.closes.at(-1).date, '2026-11-27')
})

test('NPC 會隨帳戶損益與台北場景切換心情與對話', () => {
  const happyKevin = getNpcReaction('kevin', {
    account: makeSnapshot({ pnl: 120 }),
    mode: 'auto',
    session: 'regular',
    scene: 'floor',
  })
  assert.equal(happyKevin.mood, 'happy')
  assert.equal(happyKevin.prop, 'champagne')

  const naggingKevin = getNpcReaction('kevin', {
    account: makeSnapshot({ pnl: -15 }),
    mode: 'auto',
    session: 'overnight',
    scene: 'floor',
  })
  assert.equal(naggingKevin.mood, 'nagging')
  assert.equal(naggingKevin.prop, 'clipboard')

  const boxKevin = getNpcReaction('kevin', {
    account: makeSnapshot({ pnl: -120 }),
    mode: 'auto',
    session: 'pre',
    scene: 'floor',
  })
  assert.equal(boxKevin.mood, 'box')
  assert.equal(boxKevin.prop, 'box')

  const taipeiAuntie = getNpcReaction('auntie', {
    account: makeSnapshot(),
    mode: 'holiday',
    session: 'closed',
    scene: 'taipei',
  })
  assert.match(taipeiAuntie.line, /雞排|珍奶|收租/)

  const taipeiIntern = getNpcReaction('ahzhe', {
    account: makeSnapshot(),
    mode: 'holiday',
    session: 'closed',
    scene: 'taipei',
  })
  assert.match(taipeiIntern.line, /娃娃機|手遊/)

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
    mode: 'auto',
    session: 'regular',
    scene: 'floor',
  })
  assert.match(brokeAuntie.line, /沒錢/)

  const senpai = getNpcReaction('senpai', {
    account: makeSnapshot(),
    mode: 'auto',
    session: 'regular',
    scene: 'rooftop',
  })
  assert.match(senpai.line, /奪魂巨.*國巨買在 1200.*買入國巨，來世再聚/)

  const news0 = getZhezheNewsItem(0)
  assert.match(news0.headline, /哲哲.*一億.*0050/)
  assert.match(news0.quote, /是不能套是不是/)
  assert.match(news0.quote, /巴菲特沒被套過是不是/)
  assert.equal(getZhezheNewsItem(-1).headline.length > 0, true)
})

test('結算稱號評分函式能正確辨識各種玩家流派與台北結局場景', () => {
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
  assert.equal(bigLoss.badge, '📦 大安森林公園紙箱榮譽住戶')
  assert.equal(bigLoss.recommendedScene, 'park')

  const bigWin = evaluateShiftRoast(
    makeSnapshot({
      pnl: 320,
      orders: [{ id: '1', symbol: 'NVDA', side: 'buy', quantity: 5, status: 'filled', submittedAt: 1 }],
    }),
    { ...baseStats, woodfishHits: 4, coffees: 2, shredded: 1 },
  )
  assert.equal(bigWin.badge, '🛥️ 華西街之狼（吉娃娃分部）')
  assert.equal(bigWin.recommendedScene, 'yacht')
  assert.match(bigWin.statsLine, /敲木魚 4 次/)
})

test('金牛靈籤、命運硬幣與夾娃娃機在隨機邊界下運作正常', () => {
  const firstStick = drawFortune(() => 0)
  const lastStick = drawFortune(() => 0.999)
  assert.ok(firstStick.title.length > 0 && firstStick.poem.length > 0)
  assert.ok(lastStick.title.length > 0 && lastStick.advice.length > 0)

  assert.equal(flipDestinyCoin(() => 0.1), 'heads')
  assert.equal(flipDestinyCoin(() => 0.7), 'tails')
  assert.equal(flipDestinyCoin(() => 0.98), 'edge')

  assert.equal(drawClawPrize(() => 0.05).kind, 'bull')
  assert.equal(drawClawPrize(() => 0.3).kind, 'kuaikuai')
  assert.equal(drawClawPrize(() => 0.6).kind, 'air')
  assert.equal(drawClawPrize(() => 0.95).kind, 'egg')
})


test('行情巨幕同時列出十家公司、TSM 與三個指數，逐檔顯示來源時間和點數', () => {
  assert.equal(new Set(boardSymbols).size, 14)
  assert.deepEqual(boardSymbols.slice(10), ['TSM', '^GSPC', '^IXIC', '^SOX'])
  const rows = marketRows({
    '^IXIC': { price: 25001, changePercent: -0.25, marketTime: Date.parse('2026-11-30T15:00:00Z') },
    TSM: { price: 100, changePercent: 5, marketTime: Date.parse('2026-11-25T20:00:00Z') },
  })
  assert.equal(rows.filter(r => r.rank).length, 10)
  assert.equal(rows[10].stamp, '2026/11/27 收盤')
  assert.equal(rows[10].value, '353.34')
  assert.equal(rows[12].value, '25,001.00 點')
  assert.equal(rows[12].percent, '-0.25%')
  assert.match(rows[12].stamp, /11\/30.*10:00 ET/)
})

test('清流君保留指定三句（含 all in），巴菲特五句股東信語錄依序循環', () => {
  const line = (id: 'buffett' | 'qingliu', variant: number) =>
    getNpcReaction(id, { mode: 'auto', scene: 'floor', variant }).line
  assert.deepEqual([0, 1, 2].map(i => line('qingliu', i)), [
    '他奶奶的all in就對了', '買高股息會睡公園', '買主動式etf必定賠錢',
  ])
  const quotes = Array.from({ length: 5 }, (_, i) => line('buffett', i))
  assert.equal(new Set(quotes).size, 5)
  assert.ok(quotes.every(q => q.includes('股東信意譯')))
  assert.equal(line('buffett', 5), quotes[0])
})

test('美股 11 大 GICS 產業板塊看板各列出前 5 大權值股共 55 檔不重複，並計算板塊平均漲跌幅', () => {
  assert.equal(US_SECTOR_BOARDS.length, 11)
  assert.equal(usSectorSymbols.length, 55)
  assert.equal(new Set(usSectorSymbols).size, 55)
  for (const sec of US_SECTOR_BOARDS) {
    assert.equal(sec.stocks.length, 5, `Sector ${sec.id} should have 5 stocks`)
  }
  const data = usSectorBoardData({
    AAPL: { price: 360, changePercent: 2.5, marketTime: Date.parse('2026-11-30T15:00:00Z') },
    NVDA: { price: 165, changePercent: 5.0, marketTime: Date.parse('2026-11-30T15:00:00Z') },
  })
  assert.equal(data.length, 11)
  assert.equal(data[0]?.id, 'tech')
  assert.equal(data[0]?.rows[0]?.symbol, 'AAPL')
  assert.equal(data[0]?.rows[0]?.value, '360.00')
  assert.equal(data[0]?.rows[0]?.percent, '+2.50%')
})

test('哲哲新聞台涵蓋四張經典梗圖與正負索引安全循環', () => {
  assert.equal(ZHEZHE_NEWS_ITEMS.length, 5)
  const srcs = new Set(ZHEZHE_NEWS_ITEMS.map(item => item.imageSrc))
  assert.deepEqual(
    srcs,
    new Set([
      './zhezhe-meme.jpg',
      './zhezhe-meme-gamble.jpg',
      './zhezhe-meme-loss.jpg',
      './zhezhe-meme-money.jpg',
    ]),
  )
  assert.ok(getZhezheNewsItem(1).headline.includes('不要騙自己在投資'))
  assert.ok(getZhezheNewsItem(2).headline.includes('一點點賠你就受不了'))
  assert.ok(getZhezheNewsItem(3).headline.includes('我知道你還有錢'))
  assert.equal(getZhezheNewsItem(-1).headline, ZHEZHE_NEWS_ITEMS.at(-1)!.headline)
})
