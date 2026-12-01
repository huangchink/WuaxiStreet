import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { TradingEngine, holdingStats, isSymbol } from '../src/engine.ts'
import { classifyTwSession, isTwMarketHoliday } from '../src/sessions.ts'
import {
  TW_ALL_INSTRUMENTS,
  TW_ETFS,
  TW_TPEX_STOCKS,
  TW_TWSE_STOCKS,
  displaySymbol,
  formatTwLabel,
  getTwInstrument,
  searchTwInstruments,
} from '../src/tw-universe.ts'
import { twBoardGroups, twBoardSymbols, twMarketRows } from '../src/market-board.ts'
import {
  RAID_TRIGGER_RETURN_PCT,
  RivalLeague,
  TW_BANINI_MEME_SYMBOLS,
  TW_QINGLIU_WEIGHTS,
  TW_VALUE_CANDIDATES,
  pickRandomTwValueWeights,
} from '../src/rivals.ts'
import { quoteReader } from '../server/quotes.mjs'

test('台股上市／上櫃與 ETF 清單齊全且可用中文名稱與代號搜尋', () => {
  assert.ok(TW_ALL_INSTRUMENTS.length > 1500)
  assert.ok(TW_TWSE_STOCKS.length > 800)
  assert.ok(TW_TPEX_STOCKS.length > 500)
  assert.ok(TW_ETFS.length > 150)

  for (const sym of ['2330.TW', '0050.TW', '00713.TW', '2327.TW']) {
    assert.ok(getTwInstrument(sym), `Missing TW instrument ${sym}`)
  }

  assert.equal(displaySymbol('2330.TW'), '2330')
  assert.equal(displaySymbol('8069.TWO'), '8069')
  assert.equal(displaySymbol('AAPL'), 'AAPL')
  assert.equal(formatTwLabel('2330.TW'), '台積電')
  assert.equal(formatTwLabel('2317.TW'), '鴻海')
  assert.equal(formatTwLabel('0050.TW'), '0050')
  assert.equal(formatTwLabel('00713.TW'), '00713')
  assert.equal(formatTwLabel('AAPL'), 'AAPL')

  const tsmcMatches = searchTwInstruments('台積電', 'all', 5)
  assert.equal(tsmcMatches[0]?.symbol, '2330.TW')

  const etfMatches = searchTwInstruments('00713', 'etf', 5)
  assert.equal(etfMatches[0]?.symbol, '00713.TW')
})

test('TradingEngine 支援 .TW / .TWO 台股代碼與整張 1,000 股下單損益', () => {
  assert.equal(isSymbol('2330.TW'), true)
  assert.equal(isSymbol('0050.TW'), true)
  assert.equal(isSymbol('8069.TWO'), true)

  const engine = new TradingEngine(300_000)
  const t0 = Date.UTC(2026, 0, 5, 2, 0) // 10:00 TPE
  engine.tick({ symbol: '0050.TW', price: 100, time: t0 }, t0)
  const buyLot = engine.submit({ id: 'tw-lot', symbol: '0050.TW', side: 'buy', quantity: 1000 }, t0 + 1)
  assert.equal(buyLot.status, 'pending')

  engine.tick({ symbol: '0050.TW', price: 102, time: t0 + 2 }, t0 + 2)
  const snap = engine.snapshot()
  assert.equal(snap.positions['0050.TW'], 1000)
  assert.equal(holdingStats(snap, '0050.TW')?.averageCost, 102)

  engine.tick({ symbol: '0050.TW', price: 108, time: t0 + 3 }, t0 + 3)
  assert.equal(holdingStats(engine.snapshot(), '0050.TW')?.unrealizedPnl, 6000)
})

test('classifyTwSession 正確判斷台股盤前、盤中、盤後、平日收盤與國定假日', () => {
  // Monday 2026-01-05 TPE
  assert.equal(classifyTwSession(Date.UTC(2026, 0, 5, 0, 45)).session, 'pre')      // 08:45 TPE
  const regular = classifyTwSession(Date.UTC(2026, 0, 5, 2, 30))                     // 10:30 TPE
  assert.equal(regular.session, 'regular')
  assert.equal(regular.tradable, true)
  assert.equal(classifyTwSession(Date.UTC(2026, 0, 5, 6, 0)).session, 'post')      // 14:00 TPE
  const eve = classifyTwSession(Date.UTC(2026, 0, 5, 12, 0))                         // 20:00 TPE
  assert.equal(eve.session, 'closed')
  assert.equal(eve.isHoliday, false)

  // Weekend Saturday 2026-01-03 10:30 TPE
  const sat = classifyTwSession(Date.UTC(2026, 0, 3, 2, 30))
  assert.equal(sat.session, 'closed')
  assert.equal(sat.isHoliday, true)

  // Taiwan fixed holiday 10-10 & observed holiday 2026-10-09
  assert.equal(isTwMarketHoliday(2026, 10, 10), true)
  assert.equal(classifyTwSession(Date.UTC(2026, 9, 9, 2, 30)).isHoliday, true)
})

test('台股 PK 規則：清流君嚴格 75% 0050 / 25% 00713、巴菲特隨機價值選股、-30% 觸發襲擊', () => {
  assert.equal(RAID_TRIGGER_RETURN_PCT, -30)
  assert.deepEqual(TW_QINGLIU_WEIGHTS, [
    { symbol: '0050.TW', weight: 0.75 },
    { symbol: '00713.TW', weight: 0.25 },
  ])

  const makeRng = (seedInit: number) => {
    let seed = seedInit
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 0x100000000
    }
  }
  const pickA = pickRandomTwValueWeights(makeRng(12345))
  const pickB = pickRandomTwValueWeights(makeRng(98765))
  assert.ok(pickA.length >= 5 && pickA.length <= 7)
  assert.ok(pickA.every(p => TW_VALUE_CANDIDATES.includes(p.symbol)))
  const weightSum = pickA.reduce((acc, p) => acc + p.weight, 0)
  assert.ok(Math.abs(weightSum - 1) < 0.02)
  assert.notDeepEqual(pickA.map(p => p.symbol), pickB.map(p => p.symbol))

  const marks: Record<string, number> = {
    '0050.TW': 100,
    '00713.TW': 60,
    '2327.TW': 350,
    '2603.TW': 200,
    '3231.TW': 120,
    '2330.TW': 2200,
    '2412.TW': 125,
    '1216.TW': 80,
    '2881.TW': 90,
    '2882.TW': 68,
    '2886.TW': 40,
    '2891.TW': 38,
    '2884.TW': 29,
    '2317.TW': 180,
    '2454.TW': 1300,
    '2308.TW': 400,
    '1101.TW': 32,
    '2002.TW': 24,
    '2912.TW': 260,
    '3045.TW': 110,
    '4904.TW': 88,
  }
  const league = new RivalLeague(300_000, marks, 'tw')
  const engine = new TradingEngine(300_000)
  const board = league.standings(engine.snapshot(), marks)

  const qingliu = board.find(r => r.id === 'qingliu')!
  assert.deepEqual(qingliu.topSymbols.sort(), ['0050.TW', '00713.TW'])
  const mv0050 = qingliu.holdings.find(h => h.symbol === '0050.TW')!.marketValue
  const mv00713 = qingliu.holdings.find(h => h.symbol === '00713.TW')!.marketValue
  const ratio0050 = mv0050 / (mv0050 + mv00713)
  assert.ok(ratio0050 > 0.72 && ratio0050 < 0.78, `Expected ~0.75 for 0050.TW, got ${ratio0050}`)

  const buffett = board.find(r => r.id === 'buffett')!
  assert.ok(buffett.topSymbols.length >= 5)
  assert.ok(buffett.topSymbols.every(s => TW_VALUE_CANDIDATES.includes(s)))
  // 個股顯示中文名稱，不顯示 4 碼代號
  for (const { symbol: sym } of league.getBuffettWeights().slice(0, 3)) {
    assert.ok(buffett.strategy.includes(formatTwLabel(sym)), `Expected stock name ${formatTwLabel(sym)} in ${buffett.strategy}`)
    assert.ok(!buffett.strategy.includes(displaySymbol(sym)), `Unexpected numeric code ${displaySymbol(sym)} in ${buffett.strategy}`)
  }
  for (const h of buffett.holdings.slice(0, 4)) {
    assert.ok(buffett.holdingsSummary.includes(formatTwLabel(h.symbol)))
    assert.ok(!buffett.holdingsSummary.includes(displaySymbol(h.symbol) + ' '))
  }

  const banini = board.find(r => r.id === 'banini')!
  assert.ok(banini.topSymbols.some(s => TW_BANINI_MEME_SYMBOLS.includes(s)))
  assert.ok(banini.quoteLine.includes('國巨') || !/\b2327\b/.test(banini.quoteLine))

  assert.equal(league.checkNewRaidBreach(board), null)
  league.triggerMemeCrash()
  const crashedBoard = league.standings(engine.snapshot(), marks)
  assert.equal(league.checkNewRaidBreach(crashedBoard)?.id, 'banini')
})

test('台股行情巨幕列出 14 檔標且 quoteReader 支援 market=tw', async () => {
  assert.equal(twBoardSymbols.length, 14)
  assert.equal(twBoardGroups.length, 3)
  assert.deepEqual(twBoardSymbols.slice(10), ['^TWII', '0050.TW', '00713.TW', '2327.TW'])
  const rows = twMarketRows({
    '2330.TW': { price: 2295, changePercent: 1.5, marketTime: Date.UTC(2026, 0, 5, 5, 0) },
  })
  assert.equal(rows[0]?.symbol, '2330.TW')
  assert.equal(rows[0]?.up, true)

  const fakeClock = () => Date.UTC(2026, 0, 5, 3, 0) // Monday 11:00 TPE (regular TW session)
  const reader = quoteReader({
    clock: fakeClock,
    request: async (url: string) => {
      const symbol = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '')
      const base = symbol === '2330.TW' ? 2280 : symbol === '0050.TW' ? 96.9 : 60
      return new Response(JSON.stringify({
        chart: {
          result: [{
            meta: { regularMarketPrice: base + 1, previousClose: base, regularMarketTime: Math.floor(fakeClock() / 1000) },
            timestamp: [Math.floor(Date.UTC(2026, 0, 5, 1, 30) / 1000), Math.floor(fakeClock() / 1000)],
            indicators: { quote: [{ close: [base, base + 1] }] },
          }],
        },
      }), { status: 200 })
    },
  })

  const twRes = await reader(['^TWII'], 'tw')
  assert.equal(twRes?.available, true)
  assert.equal(twRes?.market, 'tw')
  assert.equal(twRes?.session?.session, 'regular')
  assert.equal(twRes?.quotes['2330.TW']?.price, 2281)
  assert.equal(twRes?.quotes['0050.TW']?.price, 97.9)
  assert.equal(twRes?.quotes['00713.TW']?.price, 61)
})
