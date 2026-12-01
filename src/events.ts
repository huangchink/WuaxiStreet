import type { MarketMode } from './rivals.ts'

export type EventTone = 'bull' | 'bear' | 'mixed'
export type ScenarioId = 'covid2020' | 'meme2021' | 'ai_tariff2025'

export type MarketEventId =
  | 'trump_tariff_shock'
  | 'trump_taco_flip'
  | 'trump_war'
  | 'musk_tweet_pump'
  | 'musk_tweet_dump'
  | 'powell_hawk'
  | 'fed_qe'
  | 'jensen_keynote'
  | 'red_sea_shipping'
  | 'zhezhe_0050'
  | 'banini_jinx'
  | 'earnings_miss'
  | 'twse_attention'
  | 'foreign_buyback'

export interface MarketEvent {
  id: MarketEventId
  icon: string
  tag: string
  title: string
  headline: string
  tone: EventTone
  markets: readonly MarketMode[]
  broadPct: number
  sectorPct?: {
    tech?: number
    energyShipping?: number
    meme?: number
    financial?: number
    twEtf?: number
  }
  specificPct?: Record<string, number>
  chainEventId?: MarketEventId
  chainDelayMs?: number
}

const TECH_SYMBOLS = new Set([
  'AAPL', 'MSFT', 'NVDA', 'GOOG', 'GOOGL', 'AMZN', 'META', 'AVGO', 'MU', 'TSM', 'TSLA', 'SMCI', 'PLTR', 'QQQ',
  '2330.TW', '2317.TW', '2454.TW', '2308.TW', '2382.TW', '3231.TW', '3711.TW', '3661.TW', '3035.TW',
])
const ENERGY_SHIPPING_SYMBOLS = new Set(['CVX', 'OXY', 'GEV', '2603.TW', '2609.TW', '2615.TW'])
const MEME_SYMBOLS = new Set(['GME', 'AMC', 'MSTR', 'SMCI', 'CVNA', 'MARA', 'RIOT', 'IONQ', 'SOUN', '2327.TW', '2603.TW', '3231.TW', '2498.TW'])
const FINANCIAL_SYMBOLS = new Set(['AXP', 'BAC', 'JPM', 'MCO', 'CB', '2881.TW', '2882.TW', '2886.TW', '2891.TW', '2884.TW'])
const TW_ETF_SYMBOLS = new Set(['0050.TW', '00713.TW', '0056.TW', '00878.TW', '00919.TW', '006208.TW'])

export const MARKET_EVENTS: readonly MarketEvent[] = [
  {
    id: 'trump_tariff_shock',
    icon: '🚨',
    tag: '白宮突襲 · 關稅核彈',
    title: '川普宣布全球加徵 145% 對等關稅！',
    headline: '川皇凌晨發文「對全球進口貨品加徵 145% 關稅，馬上生效！」全球股市與半導體瞬間集體跳水！',
    tone: 'bear',
    markets: ['us', 'tw'],
    broadPct: -0.045,
    sectorPct: { tech: -0.065, meme: -0.075, twEtf: -0.04 },
    chainEventId: 'trump_taco_flip',
    chainDelayMs: 11_000,
  },
  {
    id: 'trump_taco_flip',
    icon: '🌮',
    tag: 'TRUMP ALWAYS CHICKENS OUT',
    title: '川普 TACO 發作！突宣布關稅暫緩 90 天！',
    headline: '川普態度 180 度大轉彎喊話「現在是絕佳買點！所有關稅先暫緩 90 天！」大盤與科技股上演史詩級 V 轉噴出！',
    tone: 'bull',
    markets: ['us', 'tw'],
    broadPct: 0.075,
    sectorPct: { tech: 0.095, meme: 0.11, twEtf: 0.065 },
  },
  {
    id: 'trump_war',
    icon: '💣',
    tag: '地緣政治危機',
    title: '川普下令軍事打擊行動，油價航運飆、科技股閃崩！',
    headline: '中東戰火突襲升溫！油電燃氣與貨櫃航運（CVX・OXY・長榮・陽明）飆漲，電子權值股承壓急殺！',
    tone: 'mixed',
    markets: ['us', 'tw'],
    broadPct: -0.042,
    sectorPct: { tech: -0.055, energyShipping: 0.072, meme: -0.05 },
  },
  {
    id: 'musk_tweet_pump',
    icon: '🐦',
    tag: '馬斯克深夜發推',
    title: '馬斯克發文「AI & Meme to the Mars 🚀」',
    headline: '老馬突發迷因梗圖點名特斯拉、迷因股與 AI 伺服器供應鏈，散戶買盤瞬間灌爆盤面！',
    tone: 'bull',
    markets: ['us', 'tw'],
    broadPct: 0.015,
    sectorPct: { meme: 0.072, tech: 0.035 },
    specificPct: { TSLA: 0.085, GME: 0.09, MSTR: 0.08, NVDA: 0.06, '2382.TW': 0.065, '3231.TW': 0.07 },
  },
  {
    id: 'musk_tweet_dump',
    icon: '📉',
    tag: '馬斯克失言核彈',
    title: '馬斯克突發文「股價現在太高了 IMO」',
    headline: '老馬一則貼文嚇壞多頭，高估值迷因飆股與電動車鏈集體重挫下殺！',
    tone: 'bear',
    markets: ['us', 'tw'],
    broadPct: -0.018,
    sectorPct: { meme: -0.062 },
    specificPct: { TSLA: -0.08, GME: -0.075, SMCI: -0.07, '2327.TW': -0.055 },
  },
  {
    id: 'powell_hawk',
    icon: '🏛️',
    tag: 'FOMC 鷹派放話',
    title: '鮑爾：「通膨還沒結束，短期絕不降息！」',
    headline: '聯準會主席嚴厲放鷹，高本益比科技股回檔修正，銀行與保險金融股相對抗跌！',
    tone: 'bear',
    markets: ['us', 'tw'],
    broadPct: -0.028,
    sectorPct: { tech: -0.045, financial: 0.012 },
  },
  {
    id: 'fed_qe',
    icon: '🖨️',
    tag: '無限印鈔救市',
    title: '聯準會啟動「無限 QE」！流動性海嘯來襲！',
    headline: '央行印鈔機全力轉動！美元流動性滿溢，全市場資產與權值 ETF 集體噴出！',
    tone: 'bull',
    markets: ['us', 'tw'],
    broadPct: 0.055,
    sectorPct: { tech: 0.07, meme: 0.085, twEtf: 0.048 },
  },
  {
    id: 'jensen_keynote',
    icon: '🧥',
    tag: 'AI 教父皮衣登場',
    title: '黃仁勳發表次世代 Rubin AI 晶片！算力需求爆表！',
    headline: '輝達主題演講喊出「買越多省越多」！晶圓代工與台美 AI 供應鏈全線噴漲停！',
    tone: 'bull',
    markets: ['us', 'tw'],
    broadPct: 0.02,
    sectorPct: { tech: 0.065 },
    specificPct: { NVDA: 0.08, TSM: 0.075, '2330.TW': 0.07, '2317.TW': 0.065, '2382.TW': 0.07, '3231.TW': 0.075, '2454.TW': 0.065 },
  },
  {
    id: 'red_sea_shipping',
    icon: '🚢',
    tag: '全球航運大塞船',
    title: '運河大卡船＋紅海繞道，運價報價三連漲！',
    headline: '貨櫃三雄與能源航運大缺櫃！航海王水手全部就位準備出航！',
    tone: 'bull',
    markets: ['us', 'tw'],
    broadPct: -0.005,
    sectorPct: { energyShipping: 0.088 },
  },
  {
    id: 'zhezhe_0050',
    icon: '📺',
    tag: '華西街巨鯨買盤',
    title: '哲哲直播宣布：「今天我又買進一億 0050 啦！」',
    headline: '「是不能套是不是？」巨鯨信仰買盤湧入，台灣 50 與權值股瞬間回神翻紅！',
    tone: 'bull',
    markets: ['tw'],
    broadPct: 0.015,
    sectorPct: { twEtf: 0.036 },
    specificPct: { '0050.TW': 0.042, '00713.TW': 0.028, '2330.TW': 0.038 },
  },
  {
    id: 'banini_jinx',
    icon: '🔮',
    tag: '反指標女神開台',
    title: '巴逆逆直播宣佈 5x 滿倉歐印飆股，神秘力量發威！',
    headline: '聊天室喊出「快逃啊！女神又歐印了！」多檔熱門飆股與迷因股瞬間翻黑殺尾盤！',
    tone: 'bear',
    markets: ['us', 'tw'],
    broadPct: -0.01,
    sectorPct: { meme: -0.065 },
  },
  {
    id: 'earnings_miss',
    icon: '⚡',
    tag: '法說會變法會',
    title: '科技龍頭財測保守，法人連夜調降目標價！',
    headline: '供應鏈庫存警報突響，外資砍單賣壓出籠，大型電子股全面承壓！',
    tone: 'bear',
    markets: ['us', 'tw'],
    broadPct: -0.03,
    sectorPct: { tech: -0.048, meme: -0.04 },
  },
  {
    id: 'twse_attention',
    icon: '🛑',
    tag: '證交所分盤處置',
    title: '多檔飆股遭證交所列入注意處置，改每 5 分鐘撮合！',
    headline: '當沖隔日沖籌碼急殺鎖死，高檔題材股獲利了結賣壓湧現！',
    tone: 'bear',
    markets: ['tw'],
    broadPct: -0.012,
    sectorPct: { meme: -0.055 },
  },
  {
    id: 'foreign_buyback',
    icon: '💰',
    tag: '外資認錯大回補',
    title: '外資單日狂掃現貨 800 億，權值股集體衝高！',
    headline: '資金行情猛烈湧入，大型權值股與指數 ETF 強勢墊高推升大盤！',
    tone: 'bull',
    markets: ['us', 'tw'],
    broadPct: 0.04,
    sectorPct: { tech: 0.05, financial: 0.032, twEtf: 0.038 },
  },
]

const EVENT_BY_ID = new Map<MarketEventId, MarketEvent>(MARKET_EVENTS.map(e => [e.id, e]))

export function getMarketEvent(id: MarketEventId): MarketEvent {
  return EVENT_BY_ID.get(id)!
}

/** 計算某事件對指定股票的目標單波漲跌幅（例如川普戰爭造成能源股大漲、科技股大跌） */
export function getEventImpactPct(event: MarketEvent, symbol: string): number {
  if (event.specificPct && event.specificPct[symbol] !== undefined) {
    return event.specificPct[symbol]!
  }
  const s = event.sectorPct
  if (s) {
    if (s.energyShipping !== undefined && ENERGY_SHIPPING_SYMBOLS.has(symbol)) return s.energyShipping
    if (s.meme !== undefined && MEME_SYMBOLS.has(symbol)) return s.meme
    if (s.twEtf !== undefined && TW_ETF_SYMBOLS.has(symbol)) return s.twEtf
    if (s.financial !== undefined && FINANCIAL_SYMBOLS.has(symbol)) return s.financial
    if (s.tech !== undefined && TECH_SYMBOLS.has(symbol)) return s.tech
  }
  return event.broadPct
}

export interface EventBannerState {
  event: MarketEvent
  isWarning: boolean
  triggeredAt: number
  expiresAt: number
}

interface PendingTrigger {
  event: MarketEvent
  fireAt: number
  isWarning: boolean
}

interface ActiveImpulse {
  event: MarketEvent
  startAt: number
  endAt: number
}

/** 管理突發財經事件觸發、內線天線預警、連動事件（如川普關稅→TACO）與衝擊衰減 */
export class EventDirector {
  preWarnMs: number
  private lastFiredId: MarketEventId | null = null
  private pending: PendingTrigger[] = []
  private impulses: ActiveImpulse[] = []
  private banner: EventBannerState | null = null
  readonly history: { event: MarketEvent; firedAt: number }[] = []

  constructor(preWarnMs = 0) {
    this.preWarnMs = Math.max(0, preWarnMs)
  }

  triggerEvent(id: MarketEventId, now: number, usePreWarn = this.preWarnMs > 0): EventBannerState {
    const event = getMarketEvent(id)
    if (usePreWarn && this.preWarnMs > 0) {
      const fireAt = now + this.preWarnMs
      this.pending.push({ event, fireAt, isWarning: true })
      this.banner = {
        event,
        isWarning: true,
        triggeredAt: now,
        expiresAt: fireAt,
      }
      return this.banner
    }
    return this.activateEvent(event, now)
  }

  private activateEvent(event: MarketEvent, now: number): EventBannerState {
    this.lastFiredId = event.id
    this.history.push({ event, firedAt: now })
    this.impulses.push({
      event,
      startAt: now,
      endAt: now + 4500,
    })
    if (event.chainEventId && event.chainDelayMs) {
      const next = getMarketEvent(event.chainEventId)
      this.pending.push({
        event: next,
        fireAt: now + event.chainDelayMs,
        isWarning: false,
      })
    }
    this.banner = {
      event,
      isWarning: false,
      triggeredAt: now,
      expiresAt: now + 7500,
    }
    return this.banner
  }

  triggerRandom(
    now: number,
    market: MarketMode,
    rng: () => number = Math.random,
    allowedIds?: readonly MarketEventId[],
  ): EventBannerState {
    const pool = MARKET_EVENTS.filter(
      e => e.markets.includes(market)
        && (!allowedIds || allowedIds.includes(e.id))
        && e.id !== this.lastFiredId,
    )
    const fallback = pool.length ? pool : MARKET_EVENTS.filter(e => e.markets.includes(market))
    const picked = fallback[Math.floor(rng() * fallback.length)] ?? MARKET_EVENTS[0]!
    return this.triggerEvent(picked.id, now)
  }

  step(now: number): MarketEvent | null {
    let fired: MarketEvent | null = null
    const remaining: PendingTrigger[] = []
    for (const item of this.pending) {
      if (now >= item.fireAt) {
        if (!fired) {
          this.activateEvent(item.event, now)
          fired = item.event
        } else {
          // 避免同一輪搶撞，延後 1 秒
          remaining.push({ ...item, fireAt: now + 1000 })
        }
      } else {
        remaining.push(item)
      }
    }
    this.pending = remaining
    this.impulses = this.impulses.filter(imp => now < imp.endAt)
    if (this.banner && now >= this.banner.expiresAt) {
      this.banner = null
    }
    return fired
  }

  /** 取得指定標的在此刻單位秒數應疊加的價格變動率 */
  getStepDrift(symbol: string, now: number, dtSec = 1): number {
    let drift = 0
    for (const imp of this.impulses) {
      if (now < imp.startAt || now > imp.endAt) continue
      const durationSec = Math.max(1, (imp.endAt - imp.startAt) / 1000)
      drift += (getEventImpactPct(imp.event, symbol) / durationSec) * dtSec
    }
    return drift
  }

  getBanner(now: number): EventBannerState | null {
    if (this.banner && now >= this.banner.expiresAt) this.banner = null
    return this.banner
  }
}

export interface ScenarioScriptCue {
  step: number
  eventId: MarketEventId
}

export interface HistoricalScenario {
  id: ScenarioId
  title: string
  subtitle: string
  era: string
  description: string
  totalSteps: number
  startDate: string
  endDate: string
  macroCurve: readonly number[]
  cues: readonly ScenarioScriptCue[]
}

export const HISTORICAL_SCENARIOS: readonly HistoricalScenario[] = [
  {
    id: 'ai_tariff2025',
    title: '2024–2025 AI 狂潮 × 川普 TACO 關稅戰',
    subtitle: '皮衣救主 → 145% 關稅大逃殺 → 🌮 TACO 神級 V 轉',
    era: '2024/11 – 2025/05',
    description: '見證 AI 算力飆漲、川普凌晨突襲關稅核彈造成熔斷急殺，緊接著 TACO 暫緩 90 天原地起飛的高震盪劇本！',
    totalSteps: 60,
    startDate: '2024/11/05',
    endDate: '2025/05/30',
    macroCurve: [0.008, 0.01, 0.005, -0.02, -0.032, 0.028, 0.032, -0.015, 0.018, 0.012],
    cues: [
      { step: 6, eventId: 'jensen_keynote' },
      { step: 16, eventId: 'powell_hawk' },
      { step: 23, eventId: 'trump_tariff_shock' },
      { step: 30, eventId: 'trump_taco_flip' },
      { step: 42, eventId: 'trump_war' },
      { step: 50, eventId: 'musk_tweet_pump' },
      { step: 55, eventId: 'foreign_buyback' },
    ],
  },
  {
    id: 'covid2020',
    title: '2020 疫情大熔斷 → 無限 QE',
    subtitle: '連續熔斷絕望殺盤 → 聯準會印鈔機救世 V 轉',
    era: '2020/03 – 2020/07',
    description: '開局連環重挫考驗停損與做空紀律，撐過暴動後聯準會啟動無限 QE 與哲哲大買 0050，把握 V 轉抄底契機！',
    totalSteps: 60,
    startDate: '2020/03/02',
    endDate: '2020/07/15',
    macroCurve: [-0.025, -0.035, -0.03, -0.012, 0.032, 0.028, 0.024, 0.018, 0.016, 0.012],
    cues: [
      { step: 5, eventId: 'earnings_miss' },
      { step: 13, eventId: 'powell_hawk' },
      { step: 22, eventId: 'fed_qe' },
      { step: 32, eventId: 'zhezhe_0050' },
      { step: 44, eventId: 'foreign_buyback' },
    ],
  },
  {
    id: 'meme2021',
    title: '2021 航海王與迷因狂潮',
    subtitle: '馬斯克喊單火箭 🚀・長榮陽明衝浪・巴逆逆終極反指標',
    era: '2021/01 – 2021/07',
    description: '迷因妖股與航運三雄狂飆百倍的黃金年代，小心證交所分盤處置與馬斯克失言引發的多殺多翻船風險！',
    totalSteps: 60,
    startDate: '2021/01/15',
    endDate: '2021/07/28',
    macroCurve: [0.014, 0.018, 0.022, -0.01, 0.02, 0.015, -0.022, -0.018, 0.012, 0.008],
    cues: [
      { step: 6, eventId: 'musk_tweet_pump' },
      { step: 14, eventId: 'red_sea_shipping' },
      { step: 26, eventId: 'banini_jinx' },
      { step: 36, eventId: 'musk_tweet_dump' },
      { step: 45, eventId: 'twse_attention' },
      { step: 53, eventId: 'jensen_keynote' },
    ],
  },
]

const SCENARIO_BY_ID = new Map<ScenarioId, HistoricalScenario>(HISTORICAL_SCENARIOS.map(s => [s.id, s]))

export function getHistoricalScenario(id: ScenarioId): HistoricalScenario {
  return SCENARIO_BY_ID.get(id)!
}

export interface ScenarioStepResult {
  prices: Record<string, number>
  dateLabel: string
  stepIndex: number
  totalSteps: number
  progressPct: number
  finished: boolean
  firedEvent: MarketEvent | null
}

function interpolateDateLabel(startStr: string, endStr: string, fraction: number): string {
  const s = Date.parse(startStr.replace(/\//g, '-'))
  const e = Date.parse(endStr.replace(/\//g, '-'))
  if (!Number.isFinite(s) || !Number.isFinite(e)) return startStr
  const cur = new Date(s + (e - s) * Math.max(0, Math.min(1, fraction)))
  const y = cur.getUTCFullYear()
  const m = String(cur.getUTCMonth() + 1).padStart(2, '0')
  const d = String(cur.getUTCDate()).padStart(2, '0')
  return `${y}/${m}/${d}`
}

/** 離線／歷史劇本引擎：可調整 1x / 2x / 5x 倍速與暫停，逐拍產生真實波動並觸發歷史事件 */
export class ScenarioRunner {
  readonly scenario: HistoricalScenario
  readonly market: MarketMode
  readonly director: EventDirector
  readonly prices: Record<string, number>
  speed: 1 | 2 | 5 = 1
  paused = false
  stepIndex = 0
  private readonly firedCues = new Set<number>()
  private seed: number

  constructor(
    scenarioId: ScenarioId,
    market: MarketMode,
    initialPrices: Record<string, number>,
    preWarnMs = 0,
    seed = 20261201,
  ) {
    this.scenario = getHistoricalScenario(scenarioId)
    this.market = market
    this.director = new EventDirector(preWarnMs)
    this.prices = { ...initialPrices }
    this.seed = seed >>> 0
  }

  private rand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0
    return this.seed / 0x100000000
  }

  get finished(): boolean {
    return this.stepIndex >= this.scenario.totalSteps
  }

  step(nowMs: number, symbols: readonly string[]): ScenarioStepResult {
    if (this.finished) {
      return {
        prices: this.prices,
        dateLabel: this.scenario.endDate,
        stepIndex: this.stepIndex,
        totalSteps: this.scenario.totalSteps,
        progressPct: 100,
        finished: true,
        firedEvent: null,
      }
    }

    this.stepIndex += 1
    let firedEvent: MarketEvent | null = null

    for (const cue of this.scenario.cues) {
      if (cue.step === this.stepIndex && !this.firedCues.has(cue.step)) {
        const ev = getMarketEvent(cue.eventId)
        if (ev.markets.includes(this.market)) {
          this.firedCues.add(cue.step)
          this.director.triggerEvent(cue.eventId, nowMs, false)
          firedEvent = ev
        }
      }
    }

    const scheduledEvent = this.director.step(nowMs)
    if (!firedEvent && scheduledEvent) firedEvent = scheduledEvent

    const curveIdx = Math.min(
      this.scenario.macroCurve.length - 1,
      Math.floor(((this.stepIndex - 1) / this.scenario.totalSteps) * this.scenario.macroCurve.length),
    )
    const macroBase = this.scenario.macroCurve[curveIdx]! * 0.45

    for (const sym of symbols) {
      const cur = this.prices[sym]
      if (!cur || !Number.isFinite(cur) || cur <= 0) continue
      const beta = MEME_SYMBOLS.has(sym) ? 1.55 : TECH_SYMBOLS.has(sym) ? 1.2 : 0.9
      const noise = (this.rand() - 0.5) * (MEME_SYMBOLS.has(sym) ? 0.022 : 0.012)
      const eventDrift = firedEvent ? getEventImpactPct(firedEvent, sym) * 0.55 : 0
      const activeDrift = this.director.getStepDrift(sym, nowMs, 0.8)
      const totalMove = Math.max(-0.18, Math.min(0.22, macroBase * beta + noise + eventDrift + activeDrift * 0.35))
      const next = Math.max(1, Math.round(cur * (1 + totalMove) * 100) / 100)
      this.prices[sym] = next
    }

    const progressPct = Math.min(100, Math.round((this.stepIndex / this.scenario.totalSteps) * 100))
    return {
      prices: this.prices,
      dateLabel: interpolateDateLabel(this.scenario.startDate, this.scenario.endDate, this.stepIndex / this.scenario.totalSteps),
      stepIndex: this.stepIndex,
      totalSteps: this.scenario.totalSteps,
      progressPct,
      finished: this.finished,
      firedEvent,
    }
  }
}
