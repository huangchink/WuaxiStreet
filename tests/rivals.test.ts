import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { TradingEngine, holdingStats, isEtfSymbol } from '../src/engine.ts'
import { getNpcReaction } from '../src/comedy.ts'
import {
  ALL_INSTRUMENTS,
  TOP_10_ETFS,
  TOP_3000_STOCKS,
  getInstrument,
  searchInstruments,
} from '../src/universe.ts'
import {
  BANINI_MEME_SYMBOLS,
  BUFFETT_WEIGHTS,
  QINGLIU_WEIGHTS,
  RAID_TRIGGER_RETURN_PCT,
  RivalLeague,
} from '../src/rivals.ts'

test('收錄美股市值前 3,000 檔個股與 16 檔 ETF 共 3,016 檔且皆可檢索', () => {
  assert.equal(TOP_10_ETFS.length, 10)
  assert.equal(TOP_3000_STOCKS.length, 3000)
  assert.equal(ALL_INSTRUMENTS.length, 3016)
  assert.equal(new Set(ALL_INSTRUMENTS.map(i => i.symbol)).size, 3016)

  for (const sym of ['VOO', 'IVV', 'SPY', 'VTI', 'QQQ', 'VEA', 'VUG', 'IEFA', 'VTV', 'BND']) {
    const info = getInstrument(sym)
    assert.ok(info && info.kind === 'etf', `Missing Top 10 ETF ${sym}`)
  }
  for (const sym of ['AAPL', 'MSFT', 'NVDA', 'KO', 'AXP', 'BAC', 'CVX', 'OXY', 'GME', 'MSTR', 'TSLA']) {
    const info = getInstrument(sym)
    assert.ok(info && info.kind === 'stock', `Missing Top 3000 stock ${sym}`)
  }

  for (let i = 1; i < TOP_3000_STOCKS.length; i++) {
    assert.ok(TOP_3000_STOCKS[i - 1]!.capBillions >= TOP_3000_STOCKS[i]!.capBillions)
  }

  for (const symbol of ['BUG', 'EWT', 'TSMX', 'SOXQ', 'IEF', 'EWY']) {
    assert.ok(isEtfSymbol(symbol))
    assert.equal(searchInstruments(symbol, 'etf')[0]?.symbol, symbol)
    assert.equal(searchInstruments(symbol, 'all')[0]?.kind, 'etf')
  }
  const vooMatches = searchInstruments('voo', 'all', 5)
  assert.equal(vooMatches[0]?.symbol, 'VOO')
  assert.equal(searchInstruments('', 'etf', 20).length, 16)
})

test('TradingEngine 可對市值前 3,000 檔與 ETF 下單成交並正確計算持股損益', () => {
  const engine = new TradingEngine(10_000)
  const t0 = Date.UTC(2026, 0, 5, 15)
  assert.equal(engine.tick({ symbol: 'VOO', price: 500, time: t0 }, t0), true)
  assert.equal(engine.tick({ symbol: 'KO', price: 70, time: t0 }, t0), true)

  const buyVoo = engine.submit({ id: 'b-voo', symbol: 'VOO', side: 'buy', quantity: 4 }, t0 + 1)
  const buyKo = engine.submit({ id: 'b-ko', symbol: 'KO', side: 'buy', quantity: 10 }, t0 + 1)
  assert.equal(buyVoo.status, 'pending')
  assert.equal(buyKo.status, 'pending')

  engine.tick({ symbol: 'VOO', price: 510, time: t0 + 2 }, t0 + 2)
  engine.tick({ symbol: 'KO', price: 63, time: t0 + 2 }, t0 + 2)

  const snap = engine.snapshot()
  assert.equal(snap.positions.VOO, 4)
  assert.equal(snap.positions.KO, 10)
  const vooStats = holdingStats(snap, 'VOO')
  const koStats = holdingStats(snap, 'KO')
  assert.equal(vooStats?.averageCost, 510)
  assert.equal(koStats?.unrealizedPnl, 0)

  engine.tick({ symbol: 'KO', price: 70, time: t0 + 3 }, t0 + 3)
  assert.equal(holdingStats(engine.snapshot(), 'KO')?.unrealizedPnl, 70)
})

test('三大 PK 對手（巴逆逆 / 清流君 / 巴菲特）持倉、排名與 -30% 散戶暴動觸發機制', () => {
  assert.equal(RAID_TRIGGER_RETURN_PCT, -30)
  const initialMarks: Record<string, number> = {
    AAPL: 200, AXP: 250, KO: 60, BAC: 40, CVX: 150, OXY: 50, MCO: 400, CB: 250, KHC: 30, DVA: 140,
    VTI: 300, VOO: 500, VEA: 50, QQQ: 500, BND: 70,
    GME: 25, MSTR: 250, SMCI: 40, AMC: 5, CVNA: 200, MARA: 20, RIOT: 10, IONQ: 30, SOUN: 10, TSLA: 300, PLTR: 80,
  }
  const league = new RivalLeague(10_000, initialMarks)
  const engine = new TradingEngine(10_000)

  const startBoard = league.standings(engine.snapshot(), initialMarks)
  assert.equal(startBoard.length, 4)
  assert.equal(league.checkNewRaidBreach(startBoard), null)

  const buffett = startBoard.find(r => r.id === 'buffett')!
  const qingliu = startBoard.find(r => r.id === 'qingliu')!
  const banini = startBoard.find(r => r.id === 'banini')!

  for (const w of BUFFETT_WEIGHTS) {
    assert.ok(buffett.topSymbols.includes(w.symbol), `Buffett missing ${w.symbol}`)
  }
  for (const w of QINGLIU_WEIGHTS) {
    assert.ok(qingliu.topSymbols.includes(w.symbol), `Qingliu missing ${w.symbol}`)
  }
  assert.ok(banini.topSymbols.some(s => BANINI_MEME_SYMBOLS.includes(s)))

  // Dropping only ~-15% does NOT breach -30% threshold
  const mildDropMarks = { ...initialMarks, GME: 24.5, MSTR: 245, SMCI: 39 }
  const mildBoard = league.standings(engine.snapshot(), mildDropMarks)
  assert.equal(league.checkNewRaidBreach(mildBoard), null)

  // Ba-Ni-Ni crashes past -30% -> triggers raid breach once
  const crashedMarks = { ...initialMarks, GME: 23, MSTR: 230, SMCI: 37 }
  const crashBoard = league.standings(engine.snapshot(), crashedMarks)
  const afterBanini = crashBoard.find(r => r.id === 'banini')!
  assert.ok(afterBanini.returnPercent <= RAID_TRIGGER_RETURN_PCT)
  const firstBreach = league.checkNewRaidBreach(crashBoard)
  assert.equal(firstBreach?.id, 'banini')
  assert.equal(league.checkNewRaidBreach(crashBoard), null)

  // Player losing >= 30% also triggers a raid if not already breached
  const t0 = Date.UTC(2026, 0, 5, 15)
  engine.tick({ symbol: 'AAPL', price: 200, time: t0 }, t0)
  engine.submit({ id: 'p1', symbol: 'AAPL', side: 'buy', quantity: 50 }, t0 + 1)
  engine.tick({ symbol: 'AAPL', price: 200, time: t0 + 2 }, t0 + 2)
  engine.tick({ symbol: 'AAPL', price: 135, time: t0 + 3 }, t0 + 3) // -32.5%
  const playerCrashBoard = league.standings(engine.snapshot(), { ...crashedMarks, AAPL: 135 })
  const secondBreach = league.checkNewRaidBreach(playerCrashBoard)
  assert.equal(secondBreach?.id, 'player')

  // Verify NPC comedy dialogue entries for all 3 new traders
  for (const npcId of ['banini', 'qingliu', 'buffett'] as const) {
    const npc = getNpcReaction(npcId, { mode: 'auto', scene: 'floor' })
    assert.ok(npc.line.length > 0)
  }

  // Verify 10-monitor holdings for Buffett & Banini + VT support for Qingliu's single monitor
  const vtInfo = getInstrument('VT')
  assert.equal(vtInfo?.symbol, 'VT')
  assert.equal(vtInfo?.kind, 'etf')
  assert.ok(league.getWatchedSymbols().includes('VT'))
  assert.equal(league.getBuffettWeights().length, 10)
  assert.equal(league.getBaniniActiveSymbols().length, 10)
  assert.equal(banini.holdings.length, 10)

  const twLeague = new RivalLeague(300_000, undefined, 'tw')
  assert.equal(twLeague.getBuffettWeights().length, 10)
  assert.equal(twLeague.getBaniniActiveSymbols().length, 10)
})

test('RivalLeague 第 0 幀靜態名錄不會誤鎖定前天成本，真實即時報價抵達後從 0.00% 起算', () => {
  const league = new RivalLeague(10_000, undefined, 'us')
  const engine = new TradingEngine(10_000)

  // Frame 0: static catalog fallback marks exist before live quotes arrive
  const staleCatalogMarks: Record<string, number> = {
    AAPL: 358.54, AXP: 317, KO: 97, BAC: 49, CVX: 212, OXY: 56, MCO: 483, CB: 276, KHC: 25, DVA: 165,
    VTI: 363, VOO: 677, VEA: 54, QQQ: 664, BND: 73,
    GME: 25, MSTR: 250, SMCI: 40, AMC: 5, MARA: 20, RIOT: 10, IONQ: 30, SOUN: 10, PLTR: 80, RKLB: 24.6,
  }
  league.step(1000, staleCatalogMarks, true)
  league.standings(engine.snapshot(), staleCatalogMarks)

  // Real Yahoo Finance today quotes arrive ~300ms later, shifted significantly from 2-day-old catalog prices
  const realTodayQuotes: Record<string, number> = {
    AAPL: 340, AXP: 330, KO: 90, BAC: 52, CVX: 200, OXY: 60, MCO: 500, CB: 260, KHC: 28, DVA: 155,
    VTI: 345, VOO: 640, VEA: 58, QQQ: 630, BND: 75,
    GME: 22, MSTR: 280, SMCI: 35, AMC: 4.5, MARA: 23, RIOT: 12, IONQ: 28, SOUN: 11, PLTR: 90, RKLB: 26,
  }
  league.syncUpstreamQuotes(realTodayQuotes)
  const atOpen = league.standings(engine.snapshot(), realTodayQuotes)

  for (const id of ['buffett', 'qingliu', 'banini'] as const) {
    const row = atOpen.find(r => r.id === id)!
    assert.equal(row.equity, 10_000, `${id} should start cleanly at $10,000 when live quotes arrive`)
    assert.equal(row.returnPercent, 0, `${id} returnPercent should start at 0.00%`)
  }

  // Subsequent intraday move of +10% across all stocks moves Buffett and Qingliu by +10% (not measured vs stale catalog)
  const movedQuotes = Object.fromEntries(Object.entries(realTodayQuotes).map(([k, v]) => [k, Math.round(v * 1.1 * 100) / 100]))
  const afterMove = league.standings(engine.snapshot(), movedQuotes)
  const qAfter = afterMove.find(r => r.id === 'qingliu')!
  const bAfter = afterMove.find(r => r.id === 'buffett')!
  assert.ok(qAfter.returnPercent > 9 && qAfter.returnPercent < 11, `Expected Qingliu ~+10%, got ${qAfter.returnPercent}%`)
  assert.ok(bAfter.returnPercent > 9 && bAfter.returnPercent < 11, `Expected Buffett ~+10%, got ${bAfter.returnPercent}%`)
})
