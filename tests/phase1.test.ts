import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { TradingEngine, buildCandles, computeMa, holdingStats, isEtfSymbol } from '../src/engine.ts'
import { EventDirector, ScenarioRunner, getEventImpactPct, getMarketEvent } from '../src/events.ts'
import { TW_MONITOR_SYMBOLS, US_MONITOR_SYMBOLS, resolveMonitorTickers } from '../src/market-board.ts'
import { getInstrument } from '../src/universe.ts'
import { getTwInstrument } from '../src/tw-universe.ts'
import {
  CAREER_STORAGE_KEY,
  ER_MEDICAL_FEE_TWD,
  buyUpgrade,
  defaultCareerSave,
  getCareerRank,
  loadCareer,
  recordShiftSettlement,
  saveCareer,
  type StorageLike,
} from '../src/career.ts'
import { createComedyStats, evaluateShiftRoast, getNpcReaction } from '../src/comedy.ts'

test('TradingEngine 計算台股手續費、ETF vs 個股證交稅、限價單／停損單與撤單', () => {
  assert.equal(isEtfSymbol('0050.TW'), true)
  assert.equal(isEtfSymbol('2330.TW'), false)

  const engine = new TradingEngine(300_000, {
    feeRate: 0.001,
    sellTaxRate: 0.003,
    etfSellTaxRate: 0.001,
    maxLeverage: 2,
    allowShort: true,
  })
  const t0 = 1_700_000_000_000
  engine.tick({ symbol: '2330.TW', price: 1000, time: t0 }, t0)
  engine.tick({ symbol: '0050.TW', price: 100, time: t0 }, t0)

  // 掛限價買單 @ 980，價格未觸及前維持 pending，觸及後成交
  const limitBuy = engine.submit({ id: 'l1', symbol: '2330.TW', side: 'buy', quantity: 100, orderType: 'limit', limitPrice: 980 }, t0 + 1)
  assert.equal(limitBuy.status, 'pending')
  engine.tick({ symbol: '2330.TW', price: 990, time: t0 + 2 }, t0 + 2)
  assert.equal(engine.snapshot().orders.find(o => o.id === 'l1')?.status, 'pending')

  // 手動掛一張並撤單
  engine.submit({ id: 'cancel-me', symbol: '0050.TW', side: 'buy', quantity: 100, orderType: 'limit', limitPrice: 90 }, t0 + 2)
  assert.equal(engine.cancelOrder('cancel-me'), true)
  assert.equal(engine.snapshot().orders.find(o => o.id === 'cancel-me')?.status, 'cancelled')

  // 價格跌到 980 -> 限價買入成交並收取 0.1% 手續費 (98)
  engine.tick({ symbol: '2330.TW', price: 980, time: t0 + 3 }, t0 + 3)
  const filledBuy = engine.snapshot().orders.find(o => o.id === 'l1')!
  assert.equal(filledBuy.status, 'filled')
  assert.equal(filledBuy.fee, 98)
  assert.equal(filledBuy.tax, 0)

  // 掛停損賣單 @ 950 -> 跌破觸發並收取 0.3% 個股證交稅
  engine.submit({ id: 's1', symbol: '2330.TW', side: 'sell', quantity: 100, orderType: 'stop', limitPrice: 950 }, t0 + 4)
  engine.tick({ symbol: '2330.TW', price: 940, time: t0 + 5 }, t0 + 5)
  const filledStop = engine.snapshot().orders.find(o => o.id === 's1')!
  assert.equal(filledStop.status, 'filled')
  assert.equal(filledStop.fee, 94)
  assert.equal(filledStop.tax, 282)

  // ETF 賣稅僅 0.1%
  engine.submit({ id: 'etf-sell', symbol: '0050.TW', side: 'sell', quantity: 100 }, t0 + 6)
  engine.tick({ symbol: '0050.TW', price: 100, time: t0 + 7 }, t0 + 7)
  const etfFill = engine.snapshot().orders.find(o => o.id === 'etf-sell')!
  assert.equal(etfFill.tax, 10)
})

test('TradingEngine 支援放空計算損益，且 5x 槓桿維持率 <= 15% 時觸發 Margin Call 斷頭', () => {
  const shortEngine = new TradingEngine(10_000, { maxLeverage: 5, allowShort: true })
  const t0 = 1_700_000_000_000
  shortEngine.tick({ symbol: 'NVDA', price: 100, time: t0 }, t0)
  shortEngine.submit({ id: 'sh1', symbol: 'NVDA', side: 'sell', quantity: 200 }, t0 + 1)
  shortEngine.tick({ symbol: 'NVDA', price: 100, time: t0 + 2 }, t0 + 2)
  assert.equal(shortEngine.snapshot().positions.NVDA, -200)

  shortEngine.tick({ symbol: 'NVDA', price: 85, time: t0 + 3 }, t0 + 3)
  const hs = holdingStats(shortEngine.snapshot(), 'NVDA')!
  assert.equal(hs.quantity, -200)
  assert.equal(hs.unrealizedPnl, 3000)
  assert.equal(hs.returnPercent, 15)

  // 測試 5x 做多暴跌觸發斷頭：本金 10,000 買入 450 股 @ 100 (總曝險 45,000, 借款 35,000)
  const levEngine = new TradingEngine(10_000, { maxLeverage: 5, allowShort: true, maintenanceRatio: 0.15 })
  levEngine.tick({ symbol: 'AAPL', price: 100, time: t0 }, t0)
  levEngine.submit({ id: 'b5x', symbol: 'AAPL', side: 'buy', quantity: 450 }, t0 + 1)
  levEngine.tick({ symbol: 'AAPL', price: 100, time: t0 + 2 }, t0 + 2)
  assert.equal(levEngine.snapshot().positions.AAPL, 450)

  // 股價跌至 90：淨值 = 10,000 - 4,500 = 5,500, 曝險 40,500 -> 維持率 13.58% <= 15% -> 強制斷頭！
  levEngine.tick({ symbol: 'AAPL', price: 90, time: t0 + 3 }, t0 + 3)
  const after = levEngine.snapshot()
  assert.equal(after.liquidatedCount, 1)
  assert.equal(after.positions.AAPL, 0)
  assert.ok(after.orders.some(o => o.forcedLiquidation === true))
})

test('buildCandles 與 computeMa 正確計算 OHLC K線與移動平均', () => {
  const ticks = [10, 12, 9, 11, 15, 13, 14, 16, 15, 17, 20, 18, 19, 22, 21].map((p, i) => ({
    symbol: 'AAPL',
    price: p,
    time: 1000 + i * 100,
  }))
  const candles = buildCandles(ticks, 3)
  assert.equal(candles.length, 5)
  assert.deepEqual(candles[0], { open: 10, high: 12, low: 9, close: 9, time: 1200 })
  const ma = computeMa(candles.map(c => c.close), 5)
  assert.deepEqual(ma.slice(0, 4), [null, null, null, null])
  assert.equal(ma[4], (9 + 13 + 15 + 18 + 21) / 5)
})

test('川普 TACO 連動事件、戰爭族群分化、內線天線預警與歷史劇本完整執行', () => {
  const director = new EventDirector(3000)
  const warn = director.triggerEvent('trump_tariff_shock', 1000, true)
  assert.equal(warn.isWarning, true)
  assert.equal(director.step(2500), null)

  // 3 秒後關稅衝擊正式引爆
  const firedTariff = director.step(4000)
  assert.equal(firedTariff?.id, 'trump_tariff_shock')

  // 11 秒後自動連動觸發川普 TACO 暫緩關稅大反轉
  const firedTaco = director.step(15_000)
  assert.equal(firedTaco?.id, 'trump_taco_flip')

  // 川普發動戰爭造成能源航運上漲、科技股下跌
  const war = getMarketEvent('trump_war')
  assert.ok(getEventImpactPct(war, 'CVX') > 0)
  assert.ok(getEventImpactPct(war, '2603.TW') > 0)
  assert.ok(getEventImpactPct(war, '2330.TW') < 0)

  // 歷史劇本可跑完 60 步並觸發 TACO 事件
  const runner = new ScenarioRunner('ai_tariff2025', 'tw', {
    '2330.TW': 1000,
    '0050.TW': 100,
    '00713.TW': 60,
    '2603.TW': 200,
  })
  const seenIds: string[] = []
  let result = runner.step(10_000, ['2330.TW', '0050.TW', '00713.TW', '2603.TW'])
  while (!result.finished) {
    if (result.firedEvent) seenIds.push(result.firedEvent.id)
    result = runner.step(10_000 + runner.stepIndex * 1000, ['2330.TW', '0050.TW', '00713.TW', '2603.TW'])
  }
  if (result.firedEvent) seenIds.push(result.firedEvent.id)
  assert.equal(result.progressPct, 100)
  assert.ok(seenIds.includes('trump_tariff_shock'))
  assert.ok(seenIds.includes('trump_taco_flip'))
})

test('生涯存檔讀寫、升級商店扣款、KPI 獎金與成就解鎖正確運作', () => {
  const mem = new Map<string, string>()
  const storage: StorageLike = {
    getItem: k => mem.get(k) ?? null,
    setItem: (k, v) => { mem.set(k, v) },
    removeItem: k => { mem.delete(k) },
  }

  let save = defaultCareerSave()
  assert.equal(getCareerRank(save).level, 1)

  // 結算第一輪：報酬 +10% (+NT$30,000)，Day 1 KPI (報酬 >= +5%) 達成再領 NT$25,000
  const outcome = recordShiftSettlement(save, {
    market: 'tw',
    modeLabel: '川普 TACO 歷史劇本',
    pnl: 30_000,
    returnPct: 10,
    filledCount: 3,
    beatBuffett: true,
    beatQingliu: true,
    hadShortProfit: true,
    tacoSeenCount: 1,
    raidsClearedInShift: 1,
    marginCallsInShift: 0,
    scenarioCompleted: true,
  })
  save = outcome.save
  assert.equal(outcome.goalCompleted, true)
  assert.equal(outcome.bonusTwd, 25_000)
  assert.equal(save.day, 2)
  assert.equal(save.walletTwd, 30_000 + 30_000 + 25_000)
  assert.ok(save.achievements.includes('taco_survivor'))
  assert.ok(save.achievements.includes('short_king'))
  assert.ok(save.achievements.includes('raid_hero'))
  assert.ok(save.achievements.includes('scenario_clear'))
  assert.equal(getCareerRank(save).level, 2)

  // 購買 5x 高槓桿執照 (NT$60,000)
  const buyRes = buyUpgrade(save, 'margin_5x')
  assert.equal(buyRes.ok, true)
  assert.equal(buyRes.save.walletTwd, 25_000)
  assert.ok(buyRes.save.upgrades.includes('margin_5x'))

  // 寫入並重讀存檔
  saveCareer(buyRes.save, storage)
  assert.ok(mem.has(CAREER_STORAGE_KEY))
  const reloaded = loadCareer(storage)
  assert.equal(reloaded.day, 2)
  assert.ok(reloaded.upgrades.includes('margin_5x'))
})

test('桌面 9 螢幕同時涵蓋 AAPL/MSFT/NVDA 與 MU/TSM/GOOG/GEV/KO/AVGO，並支援自選股置中切換', () => {
  assert.equal(US_MONITOR_SYMBOLS.length, 9)
  assert.equal(new Set(US_MONITOR_SYMBOLS).size, 9)
  for (const sym of ['AAPL', 'MSFT', 'NVDA', 'MU', 'TSM', 'GOOG', 'GEV', 'KO', 'AVGO']) {
    assert.ok(US_MONITOR_SYMBOLS.includes(sym as typeof US_MONITOR_SYMBOLS[number]), `Missing ${sym}`)
    assert.ok(getInstrument(sym), `Instrument ${sym} missing from US catalog`)
  }

  assert.equal(TW_MONITOR_SYMBOLS.length, 9)
  assert.equal(new Set(TW_MONITOR_SYMBOLS).size, 9)
  for (const sym of TW_MONITOR_SYMBOLS) {
    assert.ok(getTwInstrument(sym), `Instrument ${sym} missing from TW catalog`)
  }

  // 選中 9 檔內標的時，9 台螢幕各自固定不重複；選中第 10 檔時置中顯示於中央第 5 台 (slot 4)
  assert.deepEqual(resolveMonitorTickers(US_MONITOR_SYMBOLS, 'MU'), [...US_MONITOR_SYMBOLS])
  const withCustom = resolveMonitorTickers(US_MONITOR_SYMBOLS, 'GME')
  assert.equal(withCustom.length, 9)
  assert.equal(withCustom[4], 'GME')
})

test('散戶暴動擊倒死亡機制：強制市價平倉、急診室結局、陳醫師對話、扣除 NT$30,000 醫藥費與解鎖職災烈士', () => {
  const engine = new TradingEngine(10_000, {
    feeRate: 0.001,
    maxLeverage: 2,
    allowShort: true,
  })
  const t0 = 1_700_000_000_000
  engine.tick({ symbol: 'AAPL', price: 200, time: t0 }, t0)
  engine.tick({ symbol: 'NVDA', price: 150, time: t0 }, t0)

  // 建立一筆多單 (10 AAPL) 與一筆空單 (-10 NVDA)
  engine.submit({ id: 'b1', symbol: 'AAPL', side: 'buy', quantity: 10 }, t0 + 1)
  engine.submit({ id: 's1', symbol: 'NVDA', side: 'sell', quantity: 10 }, t0 + 1)
  engine.tick({ symbol: 'AAPL', price: 190, time: t0 + 10 }, t0 + 10)
  engine.tick({ symbol: 'NVDA', price: 160, time: t0 + 10 }, t0 + 10)
  assert.equal(engine.snapshot().positions.AAPL, 10)
  assert.equal(engine.snapshot().positions.NVDA, -10)

  // 遭擊倒送急診：強制市價平倉並結算
  const settled = engine.forceLiquidateAndSettle('散戶暴動送醫，強制市價平倉', t0 + 20)
  assert.equal(settled.settled, true)
  assert.equal(settled.positions.AAPL, 0)
  assert.equal(settled.positions.NVDA, 0)
  assert.ok(settled.orders.some(o => o.forcedLiquidation && o.symbol === 'AAPL'))
  assert.ok(settled.orders.some(o => o.forcedLiquidation && o.symbol === 'NVDA'))

  // 結算評價優先推薦信義急診室 ('er')，且急診陳醫師對話正常
  const stats = createComedyStats()
  stats.knockedOut = true
  const roast = evaluateShiftRoast(settled, stats)
  assert.equal(roast.recommendedScene, 'er')
  assert.ok(roast.title.includes('急診室'))

  const doc = getNpcReaction('doctor', {
    account: settled,
    mode: 'auto',
    session: 'regular',
    scene: 'er',
    variant: 0,
  })
  assert.equal(doc.id, 'doctor')
  assert.ok(doc.name.includes('陳醫師'))

  // 職涯結算扣除 NT$30,000 醫藥費、KPI 失敗、hospitalVisitsCount +1、解鎖 er_martyr
  const save = defaultCareerSave() // walletTwd = 30,000
  const outcome = recordShiftSettlement(save, {
    market: 'tw',
    modeLabel: '即時行情盤',
    pnl: 20_000,
    returnPct: 6.5, // 即使帳面 > 5%，因倒地送醫 KPI 仍不發獎金
    filledCount: 2,
    beatBuffett: true,
    beatQingliu: true,
    hadShortProfit: false,
    tacoSeenCount: 0,
    raidsClearedInShift: 0,
    marginCallsInShift: 0,
    scenarioCompleted: false,
    knockedOutInShift: true,
  })
  assert.equal(outcome.goalCompleted, false)
  assert.equal(outcome.bonusTwd, 0)
  assert.equal(outcome.medicalFeeTwd, ER_MEDICAL_FEE_TWD)
  assert.equal(outcome.save.walletTwd, 30_000 + 20_000 - 30_000)
  assert.equal(outcome.save.hospitalVisitsCount, 1)
  assert.ok(outcome.save.achievements.includes('er_martyr'))
})
