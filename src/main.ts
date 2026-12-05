import {
  TW_MONITOR_SYMBOLS,
  US_MONITOR_SYMBOLS,
  boardGroups,
  boardSymbols,
  marketRows,
  twBoardGroups,
  twBoardSymbols,
  twMarketRows,
  usSectorBoardData,
  usSectorSymbols,
} from './market-board';
import { createRoom } from './room';
import type { RaidEvent, RoomTarget, WeaponId } from './room';
import { TradingEngine, SYMBOLS, QUOTE_FRESH_MS, buildCandles, computeMa, holdingStats, isEtfSymbol } from './engine';
import type { EngineOptions, Order, OrderType, Side, Snapshot, SymbolId, Tick } from './engine';
import { getLiveStatus, LiveClient } from './live';
import type { LiveStatus, LivePhase } from './live';
import { classifyTwSession, classifyUsSession } from './sessions';
import type { SessionInfo } from './sessions';
import {
  ALL_INSTRUMENTS,
  POPULAR_SYMBOLS,
  US_ETFS,
  getInstrument,
  searchInstruments,
} from './universe';
import type { InstrumentInfo, WatchCategory } from './universe';
import {
  TW_ALL_INSTRUMENTS,
  TW_POPULAR_SYMBOLS,
  displaySymbol,
  formatTwLabel,
  getTwInstrument,
  isTwSymbol,
  searchTwInstruments,
} from './tw-universe';
import { RAID_TRIGGER_RETURN_PCT, RivalLeague } from './rivals';
import type { CompetitorStanding, MarketMode } from './rivals';
import {
  NIGHT_MARKET_TOURIST_LINES,
  ZHEZHE_NEWS_ITEMS,
  createComedyStats,
  drawClawPrize,
  drawFortune,
  drawNightMarketGame,
  evaluateShiftRoast,
  flipDestinyCoin,
  getNpcReaction,
  getZhezheNewsItem,
} from './comedy';
import type { InteractId, NpcId, NpcState, SceneId } from './comedy';
import { SoundBoard } from './sfx';
import {
  EventDirector,
  HISTORICAL_SCENARIOS,
  ScenarioRunner,
  getEventImpactPct,
} from './events';
import type { MarketEvent, ScenarioId } from './events';
import {
  ACHIEVEMENT_CATALOG,
  ER_MEDICAL_FEE_TWD,
  NIGHT_MARKET_PRICES,
  UPGRADE_CATALOG,
  buyUpgrade,
  earnWallet,
  getCareerRank,
  getDailyGoal,
  getSceneUnlockRequirement,
  isSceneUnlocked,
  loadCareer,
  recordShiftSettlement,
  resetCareer,
  saveCareer,
  spendWallet,
} from './career';
import {
  renderStatementCard,
  downloadCanvasPng,
  copyCanvasToClipboard,
} from './share-card';
import {
  UI_MODE_STORAGE_KEY,
  attachVirtualJoystick,
  resolveUiMode,
  type UiMode,
  type VirtualJoystickHandle,
} from './mobile';
import type { CareerSave, SettlementOutcome, UpgradeId } from './career';

type Panel = 'terminal' | 'book' | 'finish' | 'summary' | 'help' | 'mode' | 'fortune' | 'outing' | 'news' | 'pk' | 'wall' | 'menu' | 'career' | 'tutorial' | 'map' | 'loan' | 'statement' | 'leaderboard';
type Mode = 'auto' | 'practice' | 'scenario' | 'holiday' | 'live';

interface UpstreamQuote {
  price: number;
  regularClose: number;
  referenceClose: number;
  changePercent: number;
  marketTime: number;
  series: number[];
}

interface QuotesResponse {
  available: boolean;
  market?: MarketMode;
  source?: string;
  fetchedAt?: number;
  stale?: boolean;
  session?: SessionInfo;
  quotes?: Record<SymbolId, UpstreamQuote>;
  closes?: CloseRow[];
}

let activeMarket: MarketMode = 'us';
let twOrderUnit: 'lot' | 'odd' = 'lot';

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const dialog = get<HTMLDialogElement>('dialog');
const content = get('dialog-content');
const activeInstrument = (symbol: SymbolId): InstrumentInfo | undefined =>
  isTwSymbol(symbol) ? getTwInstrument(symbol) : getInstrument(symbol);
const companyName = (symbol: SymbolId): string => activeInstrument(symbol)?.name ?? symbol;
const heldSymbols = (account?: Snapshot): SymbolId[] => account
  ? Object.keys(account.positions).filter(s => (account.positions[s] ?? 0) !== 0).sort((a, b) => a.localeCompare(b))
  : [];
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const twd = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const marketClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const tpeClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const clock = (time: number) => activeMarket === 'tw' ? tpeClock.format(time) + ' TPE' : marketClock.format(time) + ' ET';
const formatCurrency = (value: number, m: MarketMode = activeMarket) =>
  m === 'tw' ? 'NT$' + twd.format(value) : usd.format(value);
const signed = (value: number) => (value < 0 ? '−' : '+') + formatCurrency(Math.abs(value));
const percent = (change: number) => (change < 0 ? '−' : '+') + Math.abs(change).toFixed(2) + '%';
const money = (value?: number) => value === undefined ? '—' : formatCurrency(value);
const closeBase = import.meta.env.VITE_LIVE_BASE_URL?.trim();
const quotesUrl = closeBase ? closeBase.replace(/\/$/, '') + '/api/quotes' : '/api/quotes';

type CloseRow = { date: string; prices: Record<SymbolId, number> };
// Verified regular-session closes fallback, ascending by trading date.
const closeHistoryByMarket: Record<MarketMode, CloseRow[]> = {
  us: [
    { date: '2026-11-20', prices: { AAPL: 342.56, MSFT: 484.52, NVDA: 125.53 } },
    { date: '2026-11-23', prices: { AAPL: 349.08, MSFT: 492.50, NVDA: 165.05 } },
    { date: '2026-11-24', prices: { AAPL: 354.07, MSFT: 496.13, NVDA: 155.38 } },
    { date: '2026-11-25', prices: { AAPL: 355.58, MSFT: 489.93, NVDA: 149.30 } },
    { date: '2026-11-27', prices: { AAPL: 358.54, MSFT: 492.85, NVDA: 150.49 } },
  ],
  tw: [
    {
      date: '近期收盤',
      prices: {
        '2330.TW': getTwInstrument('2330.TW')?.basePrice ?? 2280,
        '0050.TW': getTwInstrument('0050.TW')?.basePrice ?? 96.9,
        '00713.TW': getTwInstrument('00713.TW')?.basePrice ?? 60,
      },
    },
  ],
};
const activeCloses = () => closeHistoryByMarket[activeMarket];
const latestClose = () => activeCloses()[activeCloses().length - 1]!;

const orderNames = { filled: '已成交', pending: '等待成交', rejected: '已退單', cancelled: '已取消' };
const orderSide = (side: Side) => side === 'buy' ? '買入' : '賣出';
const node = (tag: string, value: string, cls?: string) => {
  const element = document.createElement(tag);
  element.textContent = value;
  if (cls) element.className = cls;
  return element;
};

let careerSave: CareerSave = loadCareer();
let currentLeverage: 1 | 2 | 5 = 2;
let chartKind: 'line' | 'candles' = 'candles';
let orderKind: OrderType = 'market';
let careerTab: 'shop' | 'achievements' | 'history' = 'shop';
let tutorialStep = 0;

function careerMaxAllowedLeverage(): number {
  return careerSave.upgrades.includes('margin_5x') ? 5 : 2;
}

function engineOptionsFor(m: MarketMode): EngineOptions {
  const vip = careerSave.upgrades.includes('vip_fee');
  const maxLev = Math.min(currentLeverage, careerMaxAllowedLeverage());
  if (m === 'tw') {
    return {
      feeRate: 0.001425 * (vip ? 0.28 : 0.6),
      sellTaxRate: 0.003,
      etfSellTaxRate: 0.001,
      maxLeverage: maxLev,
      allowShort: maxLev >= 1,
      maintenanceRatio: 0.15,
    };
  }
  return {
    feeRate: vip ? 0.00015 : 0.0005,
    sellTaxRate: 0,
    etfSellTaxRate: 0,
    maxLeverage: maxLev,
    allowShort: maxLev >= 1,
    maintenanceRatio: 0.15,
  };
}

const autoEngines: Record<MarketMode, TradingEngine> = {
  us: new TradingEngine(10_000, engineOptionsFor('us')),
  tw: new TradingEngine(300_000, engineOptionsFor('tw')),
};
const autoSeededByMarket: Record<MarketMode, boolean> = { us: false, tw: false };
const lastAutoTickTimeByMarket: Record<MarketMode, number> = { us: 0, tw: 0 };
const lastQuotesSuccessAtByMarket: Record<MarketMode, number> = { us: 0, tw: 0 };
const autoQuotesSourceByMarket: Record<MarketMode, string> = { us: '即時美股報價', tw: '即時台股報價' };
const sessionsByMarket: Record<MarketMode, SessionInfo> = {
  us: classifyUsSession(Date.now()),
  tw: classifyTwSession(Date.now()),
};
const latestUpstreamQuotesByMarket: Record<MarketMode, Record<SymbolId, UpstreamQuote> | undefined> = {
  us: undefined,
  tw: undefined,
};
const closesFromFeedByMarket: Record<MarketMode, boolean> = { us: false, tw: false };

let mode: Mode = 'auto';
let panel: Panel | null = null;
const selectedStockByMarket: Record<MarketMode, SymbolId> = { us: 'AAPL', tw: '2330.TW' };
let stock: SymbolId = selectedStockByMarket.us;
let side: Side = 'buy';
const boardRowsByMarket: Record<MarketMode, ReturnType<typeof marketRows>> = {
  us: marketRows(),
  tw: twMarketRows(),
};
let usSectorsState = usSectorBoardData();
let sectorPollBatchToggle = false;
const boardFeedByMarket: Record<MarketMode, Record<string, UpstreamQuote>> = { us: {}, tw: {} };
let boardNeedsPaint = true;
let room: ReturnType<typeof createRoom> | undefined;
let liveStatus: LiveStatus | undefined;
let livePhase: LivePhase = 'idle';
let liveMessage = '';
let liveAccount: Snapshot | undefined;
let latestOrder = '';
let sendingUntil = 0;
let pendingLiveId = '';
let requestedFinish = false;
let toastTimer = 0;
const anchor: Record<MarketMode, Record<Mode, Partial<Record<SymbolId, number>>>> = {
  us: { auto: {}, practice: {}, scenario: {}, holiday: {}, live: {} },
  tw: { auto: {}, practice: {}, scenario: {}, holiday: {}, live: {} },
};

const eventDirector = new EventDirector(careerSave.upgrades.includes('insider_antenna') ? 3000 : 0);
let scenarioRunner: ScenarioRunner | null = null;
let lastScenarioStepAt = 0;
let lastRandomEventAt = 0;
let shiftRaidsCleared = 0;
let shiftShortProfits = false;
let shiftTacoSeen = 0;
let shiftMarginCalls = 0;
let lastObservedLiqCount = 0;
let lastObservedSettled = false;
let lastSettlementOutcome: SettlementOutcome | null = null;
let lastAnnouncedEventAt = 0;

const activeEngine = () => autoEngines[activeMarket];
const activeSession = () => sessionsByMarket[activeMarket];
const activeCoreSymbols = (): readonly string[] => activeMarket === 'tw' ? TW_POPULAR_SYMBOLS : SYMBOLS;
const activeMonitorSymbols = (): readonly string[] => activeMarket === 'tw' ? TW_MONITOR_SYMBOLS : US_MONITOR_SYMBOLS;
const activeBoardSymbols = (): readonly string[] => activeMarket === 'tw' ? twBoardSymbols : boardSymbols;
const activeBoardGroups = (): readonly string[] => activeMarket === 'tw' ? twBoardGroups : boardGroups;
const classifyForMarket = (m: MarketMode, now: number): SessionInfo =>
  m === 'tw' ? classifyTwSession(now) : classifyUsSession(now);

// Comedy & Taipei & Immersive state
const sfx = new SoundBoard();
let stats = createComedyStats();
let caffeineStacks = 0;
let activeScene: SceneId = 'floor';
let roomTarget: RoomTarget = null;
let panicAlarmUntil = 0;
let summarySceneApplied = false;
let currentWhisper = '';
let whisperUntil = 0;
let immersive = false;
let newsSlide = 0;
let watchQuery = '';
let watchCategory: WatchCategory = 'popular';
let visibleWatchSymbols: SymbolId[] = [];
let termQuery = '';
let equippedWeapon: WeaponId = 'none';
let pointerLocked = false;
let raidReasonText = '';
let lastRaidEventText = '';
let lastCoffeeHealAt = 0;
let shiftZhezheBlessingUsed = false;
let shiftBossBonusClaimed = false;
let shiftLoanPrompted = false;
let bikeState = { riding: false, speedKmh: 0, parked: false };
let walletDeltaTimer = 0;
let uiMode: UiMode = (() => {
  try {
    return resolveUiMode({
      search: window.location.search,
      saved: window.localStorage?.getItem(UI_MODE_STORAGE_KEY),
      coarsePointer: window.matchMedia?.('(pointer: coarse)').matches,
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      viewportWidth: window.innerWidth || 1280,
    });
  } catch {
    return 'desktop';
  }
})();
let mobileJoystick: VirtualJoystickHandle | null = null;
let leaderboardTab: 'heroes' | 'leeks' | 'hospital' = 'heroes';
type LeaderboardRow = {
  playerName: string;
  rankTitle: string;
  market: MarketMode;
  modeLabel: string;
  returnPct: number;
  pnlTwd: number;
  totalNetProfitTwd: number;
  hospitalVisitsCount: number;
  badge: string;
  updatedAt: string;
};
let cachedLeaderboard: { heroes: LeaderboardRow[]; leeks: LeaderboardRow[]; hospital: LeaderboardRow[] } | null = null;
let leaderboardLoading = false;
const rivalLeagues: Record<MarketMode, RivalLeague> = {
  us: new RivalLeague(10_000, undefined, 'us'),
  tw: new RivalLeague(300_000, undefined, 'tw'),
};
const activeLeague = () => rivalLeagues[activeMarket];
const subscribedSymbols = new Set<SymbolId>([
  ...POPULAR_SYMBOLS,
  ...US_MONITOR_SYMBOLS,
  ...US_ETFS.map(e => e.symbol),
  'VT',
  'AXP', 'KO', 'BAC', 'CVX', 'OXY', 'MCO', 'CB', 'KHC', 'DVA',
  'GME', 'AMC', 'MSTR', 'SMCI', 'CVNA', 'MARA', 'RIOT', 'IONQ', 'SOUN', 'PLTR', 'TSLA', 'RKLB', 'HOOD', 'COIN',
  ...TW_POPULAR_SYMBOLS,
  ...TW_MONITOR_SYMBOLS,
  '0056.TW', '00878.TW', '00919.TW',
  ...rivalLeagues.us.getWatchedSymbols(),
  ...rivalLeagues.tw.getWatchedSymbols(),
]);
const liveMarks: Record<SymbolId, number> = {
  VT: 126.4,
  COIN: 268.5,
  HOOD: 46.8,
  RDDT: 162.3,
  RKLB: 24.6,
  ...Object.fromEntries(ALL_INSTRUMENTS.map(item => [item.symbol, item.price])),
  ...Object.fromEntries(TW_ALL_INSTRUMENTS.map(item => [item.symbol, item.basePrice])),
};
const npcVariants: Record<NpcId, number> = {
  kevin: 0, ahzhe: 0, auntie: 0, kai: 0, senpai: 0, banini: 0, qingliu: 0, buffett: 0, doctor: 0, zhezhe: 0, boss: 0, butler: 0,
};
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const sceneMeta: Record<SceneId, { kicker: string; title: string; location: string }> = {
  floor: { kicker: 'FIRST-PERSON VIEW · 42F', title: '台北信義交易室', location: 'TAIPEI, TW · 42F' },
  rooftop: { kicker: '43F VIP COOL-DOWN ZONE', title: '信義頂樓天台', location: 'TAIPEI · ROOFTOP' },
  taipei: { kicker: 'HOLIDAY OUTING · XINYI', title: '台北信義街頭夜市', location: 'TAIPEI STREET · 1F' },
  yacht: { kicker: 'PROFIT CELEBRATION', title: '大稻埕私人遊艇', location: 'TAMSUI RIVER · VIP' },
  park: { kicker: 'BUDGET HOUSING', title: '大安森林公園紙箱區', location: 'DAAN PARK · BENCH #4' },
  er: { kicker: 'EMERGENCY ROOM · XINYI 1F', title: '台北信義區急診室', location: 'XINYI HOSPITAL · ER' },
  mansion: { kicker: 'TAO ZHU SKY PENTHOUSE · 42F+', title: '信義區旋轉豪宅', location: 'XINYI PENTHOUSE · VIP' },
};

function toast(message: string) {
  get('toast').textContent = message;
  get('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { get('toast').hidden = true; }, 3500);
}

function spawnFx(text: string) {
  const host = get('floating-fx');
  while (host.children.length >= 4) host.firstElementChild?.remove();
  const pop = node('span', text, 'fx-pop');
  host.append(pop);
  window.setTimeout(() => pop.remove(), 1600);
}

function showWalletDelta(deltaTwd: number) {
  const deltaEl = document.getElementById('wallet-delta');
  if (!deltaEl || !deltaTwd) return;
  deltaEl.textContent = deltaTwd > 0 ? `+NT$${deltaTwd.toLocaleString()}` : `-NT$${Math.abs(deltaTwd).toLocaleString()}`;
  deltaEl.className = `wallet-delta ${deltaTwd > 0 ? 'gain' : 'spend'}`;
  deltaEl.hidden = false;
  clearTimeout(walletDeltaTimer);
  walletDeltaTimer = window.setTimeout(() => {
    deltaEl.hidden = true;
  }, 2200);
}

function syncWalletElements() {
  const cashText = `NT$${careerSave.walletTwd.toLocaleString()}`;
  const walletCashEl = document.getElementById('wallet-cash');
  if (walletCashEl) walletCashEl.textContent = cashText;
  const hudWalletEl = document.getElementById('hud-wallet');
  if (hudWalletEl) hudWalletEl.textContent = cashText;
  const rank = getCareerRank(careerSave);
  const badgeEl = document.getElementById('career-badge');
  if (badgeEl) {
    badgeEl.textContent = `Day ${careerSave.day} · Lv.${rank.level} · ${cashText}`;
  }
}

function chargeNightMarket(costTwd: number, itemLabel: string): boolean {
  const res = spendWallet(careerSave, costTwd, itemLabel);
  if (!res.ok) {
    sfx.play('talk');
    spawnFx('💸 現金不足！回 42F 操盤賺錢吧');
    toast(res.reason ?? '現金不足！');
    return false;
  }
  careerSave = res.save;
  saveCareer(careerSave);
  sfx.play('cash');
  showWalletDelta(-res.spent);
  syncWalletElements();
  return true;
}

function creditWallet(amountTwd: number) {
  if (amountTwd <= 0) return;
  careerSave = earnWallet(careerSave, amountTwd);
  saveCareer(careerSave);
  showWalletDelta(amountTwd);
  syncWalletElements();
}

function ringYouBikeBell() {
  sfx.play('bike-bell');
  const alerted = room?.ringBikeBell() ?? 0;
  spawnFx(alerted > 0 ? `🔔 叮鈴鈴！（驚動 ${alerted} 名夜市遊客讓路）` : '🔔 叮鈴鈴！YouBike 借過喔～');
}

function toggleOrRentYouBike() {
  const curBike = room?.getBikeState() ?? bikeState;
  if (activeScene !== 'taipei') return;
  if (curBike.riding) {
    room?.dismountBike(false);
    sfx.play('talk');
    spawnFx('🚲 已停好 YouBike 2.0');
    toast('🚲 已在夜市路邊停好 YouBike 2.0！走到車旁按 E 可免費再騎上車。');
    render();
    return;
  }
  if (curBike.parked) {
    room?.mountBike();
    sfx.play('bike-bell');
    spawnFx('🚲 重新騎上 YouBike 2.0！');
    toast('🚲 已重新騎上路邊停好的 YouBike 2.0！（W 加速 / A D 轉向 / Space 車鈴 / Q 下車）');
    render();
    return;
  }
  if (!chargeNightMarket(NIGHT_MARKET_PRICES.ubikeRent, '租借 YouBike 2.0')) return;
  room?.mountBike();
  sfx.play('bike-bell');
  spawnFx(`🚲 扣款 NT$${NIGHT_MARKET_PRICES.ubikeRent} · YouBike 2.0 出發！`);
  toast(`🚲 已刷悠遊卡扣除 NT$${NIGHT_MARKET_PRICES.ubikeRent} 租借 YouBike 2.0！W 加速、S 煞車、A/D 轉向、Space 按車鈴、Q 下車！`);
  render();
}

function setWhisper(text: string, durationMs = 7000) {
  currentWhisper = text;
  whisperUntil = Date.now() + durationMs;
}

function setScene(next: SceneId) {
  cancelPhoneDraw();
  activeScene = next;
  room?.setScene(next);
  render();
}

function syncCareerBuffs() {
  eventDirector.preWarnMs = careerSave.upgrades.includes('insider_antenna') ? 3000 : 0;
  if (scenarioRunner) {
    scenarioRunner.director.preWarnMs = eventDirector.preWarnMs;
  }
  const hasArmor = careerSave.upgrades.includes('riot_door');
  room?.setCombatBonuses({
    damageMult: hasArmor ? 1.4 : 1,
    damageTakenMult: hasArmor ? 0.65 : 1,
  });
  room?.setLuxuryUpgrades(careerSave.upgrades);
  currentLeverage = Math.min(currentLeverage, careerMaxAllowedLeverage()) as 1 | 2 | 5;
  autoEngines.us.updateOptions(engineOptionsFor('us'));
  autoEngines.tw.updateOptions(engineOptionsFor('tw'));
}

function announceMarketEvent(ev: MarketEvent) {
  const now = Date.now();
  if (now - lastAnnouncedEventAt < 600) return;
  lastAnnouncedEventAt = now;
  if (ev.id === 'trump_taco_flip' || ev.id === 'trump_tariff_shock') shiftTacoSeen += 1;
  sfx.play(ev.tone === 'bull' ? 'pop' : 'news');
  spawnFx(`${ev.icon} ${ev.title}`);
  setWhisper(`【${ev.tag}】${ev.headline}`, 8500);
}

function ensureAutoSeededSymbol(symbol: SymbolId, now = Date.now(), m: MarketMode = activeMarket) {
  const engine = autoEngines[m];
  const canTrade = mode === 'practice' || mode === 'scenario' || (mode === 'auto' && sessionsByMarket[m].tradable);
  if (!canTrade || engine.snapshot().settled) return;
  const snap = engine.snapshot();
  if (snap.quotes[symbol] && now - snap.quotes[symbol]!.time < QUOTE_FRESH_MS) return;
  const uq = latestUpstreamQuotesByMarket[m]?.[symbol];
  const inst = isTwSymbol(symbol) ? getTwInstrument(symbol) : getInstrument(symbol);
  const px = uq?.price ?? liveMarks[symbol] ?? inst?.price;
  if (!px || !Number.isFinite(px) || px <= 0) return;
  liveMarks[symbol] = px;
  anchor[m][mode][symbol] ??= uq && uq.referenceClose > 0 ? uq.referenceClose : px;
  const tickTime = Math.max(now, lastAutoTickTimeByMarket[m] + 1);
  lastAutoTickTimeByMarket[m] = tickTime;
  engine.setMarket('open', tickTime);
  engine.tick({ symbol, price: px, time: tickTime }, tickTime);
}

function scheduleAutoFillTick(symbol: SymbolId, m: MarketMode = activeMarket) {
  const engine = autoEngines[m];
  const canTrade = mode === 'practice' || mode === 'scenario' || (mode === 'auto' && sessionsByMarket[m].tradable);
  if (!canTrade || engine.snapshot().settled) return;
  window.setTimeout(() => {
    const now = Date.now();
    const uq = latestUpstreamQuotesByMarket[m]?.[symbol];
    const snap = engine.snapshot();
    const inst = isTwSymbol(symbol) ? getTwInstrument(symbol) : getInstrument(symbol);
    const basePx = uq?.price ?? liveMarks[symbol] ?? snap.quotes[symbol]?.price ?? inst?.price;
    if (basePx && Number.isFinite(basePx) && basePx > 0 && !snap.settled) {
      const jitter = (mode === 'practice' || mode === 'scenario') ? 1 + (Math.random() - 0.5) * 0.002 : 1;
      const px = Math.round(basePx * jitter * 100) / 100;
      const tickTime = Math.max(now, lastAutoTickTimeByMarket[m] + 1);
      lastAutoTickTimeByMarket[m] = tickTime;
      engine.setMarket('open', tickTime);
      engine.tick({ symbol, price: px, time: tickTime }, tickTime);
      liveMarks[symbol] = px;
    }
    if (mode === 'auto') void pollQuotes();
    render();
  }, 350);
}

function selectStock(symbol: SymbolId, openTerm = false) {
  stock = symbol.toUpperCase();
  selectedStockByMarket[activeMarket] = stock;
  subscribedSymbols.add(stock);
  ensureAutoSeededSymbol(stock);
  void pollQuotes();
  if (openTerm) openPanel('terminal');
  else render();
}

function extractUpstreamPrices(targetMarket: MarketMode): Record<string, number> {
  const out: Record<string, number> = {};
  const upstream = latestUpstreamQuotesByMarket[targetMarket];
  if (!upstream) return out;
  for (const [sym, q] of Object.entries(upstream)) {
    if (!sym.startsWith('^') && q && Number.isFinite(q.price) && q.price > 0) {
      out[sym] = q.price;
    }
  }
  return out;
}

function applyAutoQuotes(data: QuotesResponse, targetMarket: MarketMode) {
  const now = Date.now();
  if (data.session) sessionsByMarket[targetMarket] = data.session;
  else sessionsByMarket[targetMarket] = classifyForMarket(targetMarket, now);

  const core = targetMarket === 'tw' ? TW_POPULAR_SYMBOLS : SYMBOLS;
  if (Array.isArray(data.closes) && data.closes.length > 0) {
    const valid = data.closes.filter(
      row => /^\d{4}-\d{2}-\d{2}$/.test(row.date) && core.every(s => Number.isFinite(row.prices?.[s]) && row.prices[s] > 0),
    );
    if (valid.length > 0) {
      closeHistoryByMarket[targetMarket].splice(0, closeHistoryByMarket[targetMarket].length, ...valid.slice(-5));
      closesFromFeedByMarket[targetMarket] = true;
    }
  }

  const quotes = data.quotes;
  if (!quotes || !core.every(s => Number.isFinite(quotes[s]?.price) && quotes[s].price > 0)) {
    return;
  }

  latestUpstreamQuotesByMarket[targetMarket] = {
    ...(latestUpstreamQuotesByMarket[targetMarket] ?? {}),
    ...quotes,
  };
  for (const [sym, q] of Object.entries(quotes)) {
    if (!sym.startsWith('^') && q && Number.isFinite(q.price) && q.price > 0) {
      liveMarks[sym] = q.price;
    }
  }
  rivalLeagues[targetMarket].syncUpstreamQuotes(extractUpstreamPrices(targetMarket));
  lastQuotesSuccessAtByMarket[targetMarket] = now;
  autoQuotesSourceByMarket[targetMarket] = data.source || (targetMarket === 'tw' ? '即時台股報價' : '即時美股報價');

  if (mode === 'practice' || mode === 'scenario') return;

  const engine = autoEngines[targetMarket];
  if (!sessionsByMarket[targetMarket].tradable) {
    engine.setMarket('closed', now);
    return;
  }

  const quoteEntries = Object.entries(quotes).filter(
    ([symbol, q]) => !symbol.startsWith('^') && q && Number.isFinite(q.price) && q.price > 0,
  );
  if (!autoSeededByMarket[targetMarket]) {
    const freshEngine = new TradingEngine(targetMarket === 'tw' ? 300_000 : 10_000, engineOptionsFor(targetMarket));
    autoEngines[targetMarket] = freshEngine;
    anchor[targetMarket].auto = {};
    let seedTime = now - 6000;
    for (const [symbol, q] of quoteEntries) {
      const series = Array.isArray(q.series) && q.series.length > 0 ? q.series : [q.price];
      anchor[targetMarket].auto[symbol] = q.referenceClose > 0 ? q.referenceClose : series[0];
      const start = now - (series.length - 1) * 10;
      for (let i = 0; i < series.length; i++) {
        const ptTime = start + i * 10;
        freshEngine.tick({ symbol, price: series[i]!, time: ptTime }, ptTime);
        seedTime = Math.max(seedTime, ptTime);
      }
    }
    autoSeededByMarket[targetMarket] = true;
    lastAutoTickTimeByMarket[targetMarket] = seedTime;
  } else if (!engine.snapshot().settled) {
    const tickTime = Math.max(now, lastAutoTickTimeByMarket[targetMarket] + 1);
    lastAutoTickTimeByMarket[targetMarket] = tickTime;
    engine.setMarket('open', tickTime);
    for (const [symbol, q] of quoteEntries) {
      anchor[targetMarket].auto[symbol] = q.referenceClose > 0 ? q.referenceClose : anchor[targetMarket].auto[symbol] ?? q.price;
      engine.tick({ symbol, price: q.price, time: tickTime }, tickTime);
    }
    const extras = new Set<SymbolId>([selectedStockByMarket[targetMarket], ...heldSymbols(engine.snapshot())]);
    for (const sym of extras) {
      if (!quotes[sym] && liveMarks[sym] > 0) {
        engine.tick({ symbol: sym, price: liveMarks[sym]!, time: tickTime }, tickTime);
      }
    }
  }
}

async function pollQuotes() {
  if (document.hidden || mode === 'scenario') return;
  const targetMarket = activeMarket;
  try {
    const engineSnap = autoEngines[targetMarket].snapshot();
    const leagueSymbols = rivalLeagues[targetMarket].getWatchedSymbols();
    const targetBoardSymbols = targetMarket === 'tw' ? twBoardSymbols : boardSymbols;
    const targetMonitorSymbols = targetMarket === 'tw' ? TW_MONITOR_SYMBOLS : US_MONITOR_SYMBOLS;
    const marketSubs = Array.from(subscribedSymbols).filter(s =>
      targetMarket === 'tw' ? isTwSymbol(s) : !isTwSymbol(s),
    );
    const sectorHalf = targetMarket === 'us'
      ? (sectorPollBatchToggle = !sectorPollBatchToggle,
         sectorPollBatchToggle ? usSectorSymbols.slice(0, 28) : usSectorSymbols.slice(28))
      : [];
    const extra = Array.from(
      new Set<string>([
        selectedStockByMarket[targetMarket],
        ...(targetMarket === 'us' && watchCategory === 'etf' ? visibleWatchSymbols : []),
        ...targetMonitorSymbols,
        ...targetBoardSymbols,
        ...leagueSymbols,
        ...heldSymbols(engineSnap),
        ...sectorHalf,
        ...marketSubs,
      ]),
    ).slice(0, 56);
    const params = new URLSearchParams();
    params.set('market', targetMarket);
    if (extra.length) params.set('symbols', extra.join(','));
    const reqUrl = `${quotesUrl}?${params.toString()}`;
    const res = await fetch(reqUrl, { cache: 'no-store', signal: AbortSignal.timeout(7000) });
    if (!res.ok) return;
    const data = (await res.json()) as QuotesResponse;
    if (!data?.available) return;
    const feed = boardFeedByMarket[targetMarket];
    const feedWatchList = targetMarket === 'tw' ? targetBoardSymbols : [...targetBoardSymbols, ...usSectorSymbols];
    for (const symbol of feedWatchList) {
      const quote = data.quotes?.[symbol];
      if (quote && Number.isFinite(quote.price) && quote.price > 0 && Number.isFinite(quote.changePercent)
          && quote.marketTime >= (feed[symbol]?.marketTime ?? 0)) feed[symbol] = quote;
    }
    const nextRows = targetMarket === 'tw' ? twMarketRows(feed) : marketRows(feed);
    const nextSectors = targetMarket === 'us' ? usSectorBoardData(feed) : undefined;
    const rowsChanged = JSON.stringify(nextRows) !== JSON.stringify(boardRowsByMarket[targetMarket]);
    const sectorsChanged = nextSectors !== undefined && JSON.stringify(nextSectors) !== JSON.stringify(usSectorsState);
    if (rowsChanged || sectorsChanged) {
      boardRowsByMarket[targetMarket] = nextRows;
      if (nextSectors) usSectorsState = nextSectors;
      if (targetMarket === activeMarket) {
        boardNeedsPaint = true;
        if (panel === 'wall') renderWall();
      }
    }
    if (mode !== 'live') applyAutoQuotes(data, targetMarket);
    if (targetMarket === activeMarket) render();
  } catch {
    /* Keep existing market marks until upstream quote feed recovers. */
  }
}

const client = new LiveClient({
  onState(account, status) {
    liveAccount = account;
    liveStatus = status;
    if (pendingLiveId && account.orders.some(order => order.id === pendingLiveId)) pendingLiveId = '';
    if (mode !== 'live') return;
    if (account.settled && requestedFinish) { requestedFinish = false; openPanel('summary'); }
    render();
  },
  onConnection(phase, message) {
    livePhase = phase;
    liveMessage = message;
    if (mode === 'live') {
      if (phase !== 'connected') { pendingLiveId = ''; requestedFinish = false; }
      render();
    }
  },
  onError(message) {
    pendingLiveId = ''; requestedFinish = false;
    if (mode === 'live') { toast(message); render(); }
  },
});

const current = () => (mode === 'live' && activeMarket === 'us') ? liveAccount : activeEngine().snapshot();
const isHolidayOpen = () => mode === 'holiday' || (mode === 'auto' && !activeSession().tradable) || (mode === 'live' && activeMarket === 'us' && liveStatus?.market === 'closed');
const showingCloses = () => mode === 'holiday' || (mode === 'auto' && !activeSession().tradable) || (mode === 'live' && activeMarket === 'us' && liveStatus?.market === 'closed');

function source() {
  if (mode === 'scenario' && scenarioRunner) return `歷史劇本 · ${scenarioRunner.scenario.title}`;
  if (mode === 'practice') return activeMarket === 'tw' ? '模擬練習盤 · 台股參考波動' : '模擬練習盤 · 美股參考波動';
  if (mode === 'live' && activeMarket === 'us') return liveStatus?.source || '授權即時行情';
  return autoQuotesSourceByMarket[activeMarket];
}

function marketInfo() {
  if (mode === 'holiday') return '休市放假 · 收盤行情';
  if (mode === 'scenario' && scenarioRunner) return `🎬 歷史劇本 (${scenarioRunner.speed}x) · ${scenarioRunner.paused ? '已暫停' : '進行中'}`;
  if (mode === 'practice') return activeMarket === 'tw' ? '🎮 台股模擬盤 · 24H練習中' : '🎮 美股模擬盤 · 24H練習中';
  if (mode === 'auto') {
    const sess = activeSession();
    if (!sess.tradable) return `${sess.label} · 休市收盤`;
    return sess.label + (autoSeededByMarket[activeMarket] ? '' : ' · 連線中');
  }
  if (livePhase === 'expired') return '本輪連線已到期';
  if (livePhase !== 'connected') return livePhase === 'reconnecting' ? '專線即時 · 重新連線中' : '專線即時 · 連線中';
  if (liveStatus?.market === 'closed') return '專線即時 · 休市';
  if (liveStatus?.connection !== 'online' || liveStatus.market !== 'open') return '專線即時 · 等待行情';
  return '專線即時 · 盤中';
}

function drawCandles(canvas: HTMLCanvasElement, ticks: readonly Tick[], fallbackPositive: boolean) {
  const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  ctx.strokeStyle = '#34393b'; ctx.lineWidth = .6;
  for (let y = 12; y < height; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }

  const candles = buildCandles(ticks, Math.max(1, Math.ceil(ticks.length / 24)));
  if (candles.length < 2) {
    draw(canvas, ticks.map(t => t.price), fallbackPositive, true);
    return;
  }

  let lo = Infinity, hi = -Infinity;
  for (const c of candles) {
    if (c.low < lo) lo = c.low;
    if (c.high > hi) hi = c.high;
  }
  const y = (p: number) => hi === lo ? height / 2 : 5 + (hi - p) * (height - 10) / (hi - lo);
  const slotW = (width - 8) / candles.length;
  const bodyW = Math.max(3, Math.min(11, slotW * 0.65));
  const upTone = activeMarket === 'tw' ? '#ff7b72' : '#73d6aa';
  const downTone = activeMarket === 'tw' ? '#6cd9a5' : '#fc948a';

  candles.forEach((c, idx) => {
    const cx = 4 + (idx + 0.5) * slotW;
    const isUp = c.close >= c.open;
    const tone = isUp ? upTone : downTone;
    ctx.strokeStyle = tone;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, y(c.high));
    ctx.lineTo(cx, y(c.low));
    ctx.stroke();

    const top = Math.min(y(c.open), y(c.close));
    const barH = Math.max(2, Math.abs(y(c.close) - y(c.open)));
    ctx.fillStyle = tone;
    ctx.fillRect(cx - bodyW / 2, top, bodyW, barH);
  });

  const ma5 = computeMa(candles.map(c => c.close), 5);
  ctx.beginPath();
  let started = false;
  ma5.forEach((val, idx) => {
    if (val === null) return;
    const cx = 4 + (idx + 0.5) * slotW;
    const cy = y(val);
    if (!started) { ctx.moveTo(cx, cy); started = true; }
    else ctx.lineTo(cx, cy);
  });
  if (started) {
    ctx.strokeStyle = '#ffd56b';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

// All chart points originate in the account's accepted trade stream.
function draw(canvas: HTMLCanvasElement, prices: number[], positive: boolean, grid = false) {
  const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  if (grid) {
    ctx.strokeStyle = '#34393b'; ctx.lineWidth = .6;
    for (let y = 12; y < height; y += 20) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(width,y); ctx.stroke(); }
  }
  if (!prices.length) return;
  const lo = Math.min(...prices), hi = Math.max(...prices);
  const x = (i: number) => 1 + i * (width - 3) / Math.max(1, prices.length - 1);
  const y = (p: number) => hi === lo ? height / 2 : 3 + (hi - p) * (height - 6) / (hi-lo);
  // 台股紅漲綠跌，美股綠漲紅跌
  const upTone = activeMarket === 'tw' ? '#f78d84' : '#75d8a8';
  const downTone = activeMarket === 'tw' ? '#75d8a8' : '#f78d84';
  const color = positive ? upTone : downTone;
  ctx.beginPath();
  prices.forEach((p,i) => i ? ctx.lineTo(x(i),y(p)) : ctx.moveTo(x(i),y(p)));
  ctx.strokeStyle = color; ctx.lineWidth = grid ? 1.8 : 1.3; ctx.stroke();
  if (grid) {
    ctx.lineTo(x(prices.length-1),height); ctx.lineTo(1,height); ctx.closePath();
    const fill = ctx.createLinearGradient(0,0,0,height); fill.addColorStop(0,color+'38'); fill.addColorStop(1,color+'02'); ctx.fillStyle=fill; ctx.fill();
  }
  if (prices.length === 1) { ctx.fillStyle=color; ctx.beginPath(); ctx.arc(x(0),y(prices[0]),2,0,Math.PI*2); ctx.fill(); }
}

function changeFor(account: Snapshot | undefined, symbol: SymbolId) {
  const m: MarketMode = isTwSymbol(symbol) ? 'tw' : 'us';
  const reference = anchor[m][mode][symbol], latest = account?.quotes[symbol];
  return !reference || !latest ? undefined : (latest.price / reference - 1) * 100;
}

const coreEmblems: Record<string, string> = {
  AAPL: '<span class="stock-emblem" aria-hidden="true">a</span>',
  MSFT: '<span class="stock-emblem msft" aria-hidden="true"><span class="windows-logo"><i></i><i></i><i></i><i></i></span></span>',
  NVDA: '<span class="stock-emblem nvda" aria-hidden="true">N</span>',
};
function emblemHtml(info: InstrumentInfo): string {
  if (coreEmblems[info.symbol]) return coreEmblems[info.symbol]!;
  if (info.kind === 'etf') return '<span class="stock-emblem etf" aria-hidden="true">ETF</span>';
  const code = displaySymbol(info.symbol);
  return '<span class="stock-emblem stock" aria-hidden="true">' + code.slice(0, 2) + '</span>';
}

function renderWatchRows() {
  const items = activeMarket === 'tw'
    ? searchTwInstruments(watchQuery, watchCategory, 60, activeLeague().getWatchedSymbols())
    : searchInstruments(watchQuery, watchCategory, 60);
  const nextSymbols = items.map(i => i.symbol);
  const unchanged =
    nextSymbols.length === visibleWatchSymbols.length
    && nextSymbols.every((s, idx) => s === visibleWatchSymbols[idx]);
  if (unchanged) return;
  visibleWatchSymbols = nextSymbols;

  const listEl = get('watch-list');
  listEl.replaceChildren();
  if (!items.length) {
    listEl.append(node('p', activeMarket === 'tw' ? '找不到符合的台股或 ETF 代號。' : '找不到符合的美股或 ETF 代號。', 'empty'));
    return;
  }
  for (const item of items) {
    const row = document.createElement('button');
    row.className = 'stock-row';
    row.dataset.symbol = item.symbol;
    row.setAttribute('aria-label', '開啟 ' + displaySymbol(item.symbol) + ' 交易終端');
    const tag = activeMarket === 'tw'
      ? (item.kind === 'etf' ? '台股 ETF' : isTwSymbol(item.symbol) && getTwInstrument(item.symbol)?.exchange === 'TPEX' ? '上櫃' : '上市')
      : (item.kind === 'etf' ? (item.rank ? `ETF #${item.rank}` : '美股 ETF') : `市值 #${item.rank}`);
    row.innerHTML = emblemHtml(item)
      + `<span class="stock-label"><strong>${displaySymbol(item.symbol)}</strong><small>${tag} · ${item.name}</small></span>`
      + `<canvas class="spark" id="spark-${item.symbol}" aria-hidden="true"></canvas>`
      + `<span class="stock-values"><strong id="price-${item.symbol}">—</strong><small id="change-${item.symbol}">—</small></span>`;
    row.onclick = () => selectStock(item.symbol, true);
    listEl.append(row);
  }
}

function rebuildHudTickers() {
  const host = get('hud-tickers');
  host.replaceChildren();
  for (const symbol of activeCoreSymbols()) {
    const hudRow = document.createElement('button');
    hudRow.type = 'button';
    hudRow.className = 'hud-ticker';
    hudRow.innerHTML = '<strong>'+displaySymbol(symbol)+'</strong><span id="hud-price-'+symbol+'">—</span><small id="hud-chg-'+symbol+'">—</small>';
    hudRow.onclick = () => selectStock(symbol, true);
    host.append(hudRow);
  }
}
rebuildHudTickers();
renderWatchRows();

function tradeBlock(account?: Snapshot) {
  if (showingCloses()) return activeMarket === 'tw'
    ? '台股目前休市 · 收盤價僅供查看（可切「模擬盤」練習）'
    : '美股休市放假 · 收盤價僅供查看';
  if (mode === 'live' && livePhase !== 'connected') return liveMessage || '等待行情連線';
  if (!account) return '等待帳戶資料';
  if (account.settled) return '本輪已結算';
  if (account.market === 'closed') return '市場已休市';
  if (account.market !== 'open') return '等待行情連線';
  if (account.halted.includes(stock)) return '此股票暫停交易';
  const quote = account.quotes[stock];
  if (!quote || Date.now()-quote.time >= QUOTE_FRESH_MS) return '等待最新成交';
  return '';
}

function displayedQuote(account: Snapshot | undefined, symbol: SymbolId) {
  const m: MarketMode = isTwSymbol(symbol) ? 'tw' : 'us';
  const info = activeInstrument(symbol);
  if (showingCloses()) {
    const last = activeCloses()[activeCloses().length - 1]!;
    if (last.prices[symbol] !== undefined) {
      const history = activeCloses().map(day => day.prices[symbol]).filter((n): n is number => Number.isFinite(n));
      const price = last.prices[symbol]!, previous = history.at(-2);
      return {price, history, change:previous ? (price/previous-1)*100 : undefined,
        time:Date.parse(last.date) || Date.now(), marketDate:last.date, referenceOnly:true, source:'SESSION CLOSE'};
    }
    const uq = latestUpstreamQuotesByMarket[m]?.[symbol];
    const price = uq?.regularClose ?? uq?.price ?? info?.price;
    if (price !== undefined) {
      return {
        price,
        history: uq?.series?.length ? uq.series : [price],
        change: uq?.changePercent ?? info?.changePct,
        time: uq?.marketTime ?? (Date.parse(last.date) || Date.now()),
        marketDate: last.date,
        referenceOnly: true,
        source: info?.kind === 'etf' ? (m === 'tw' ? 'TW ETF' : 'US ETF') : 'SESSION CLOSE',
      };
    }
    return undefined;
  }
  const tick = account?.quotes[symbol];
  const uq = latestUpstreamQuotesByMarket[m]?.[symbol];
  if (mode === 'auto' && !uq && info) {
    return { price: info.price, time: 0, history: [], change: info.changePct,
      referenceOnly: false, marketDate: '', source: 'CATALOG' };
  }
  if (!tick) {
    const fallbackPrice = liveMarks[symbol] ?? uq?.price ?? info?.price;
    if (fallbackPrice === undefined) return undefined;
    return {
      symbol,
      price: fallbackPrice,
      time: uq?.marketTime ?? Date.now(),
      history: uq?.series?.length ? uq.series : [fallbackPrice],
      change: uq?.changePercent ?? info?.changePct,
      referenceOnly: false,
      marketDate: '',
      source: info?.kind === 'etf' ? (m === 'tw' ? 'TW ETF' : 'ETF CATALOG') : (m === 'tw' ? 'TWSE/TPEX' : 'US 3000'),
    };
  }
  const history = (account!.history[symbol] ?? []).map(t => t.price);
  anchor[m][mode][symbol] ??= uq?.referenceClose && uq.referenceClose > 0 ? uq.referenceClose : history[0] ?? tick.price;
  const sess = sessionsByMarket[m];
  const label = mode === 'live'
    ? source()
    : mode === 'scenario'
      ? 'HISTORICAL SCENARIO'
      : mode === 'practice'
        ? 'PRACTICE SIM'
        : sess.session === 'regular'
          ? 'REGULAR SESSION'
          : sess.session === 'pre'
            ? 'PRE-MARKET'
            : sess.session === 'post'
              ? 'AFTER-HOURS'
              : '24H OVERNIGHT';
  return {...tick, time: mode === 'auto' && uq ? uq.marketTime : tick.time, history, change:changeFor(account,symbol), referenceOnly:false, marketDate:'', source: label};
}

function buildNpcStates(account: Snapshot | undefined, standings?: readonly CompetitorStanding[]): Record<NpcId, NpcState> {
  const ctx = {
    account,
    mode: ((mode === 'practice' || mode === 'scenario') ? 'auto' : mode) as 'auto' | 'holiday' | 'live',
    session: activeSession().session,
    scene: activeScene,
  };
  const states: Record<NpcId, NpcState> = {
    kevin: getNpcReaction('kevin', { ...ctx, variant: npcVariants.kevin }),
    ahzhe: getNpcReaction('ahzhe', { ...ctx, variant: npcVariants.ahzhe }),
    auntie: getNpcReaction('auntie', { ...ctx, variant: npcVariants.auntie }),
    kai: getNpcReaction('kai', { ...ctx, variant: npcVariants.kai }),
    senpai: getNpcReaction('senpai', { ...ctx, variant: npcVariants.senpai }),
    banini: getNpcReaction('banini', { ...ctx, variant: npcVariants.banini }),
    qingliu: getNpcReaction('qingliu', { ...ctx, variant: npcVariants.qingliu }),
    buffett: getNpcReaction('buffett', { ...ctx, variant: npcVariants.buffett }),
    doctor: getNpcReaction('doctor', { ...ctx, variant: npcVariants.doctor }),
    zhezhe: getNpcReaction('zhezhe', { ...ctx, variant: npcVariants.zhezhe }),
    boss: getNpcReaction('boss', { ...ctx, variant: npcVariants.boss }),
    butler: getNpcReaction('butler', { ...ctx, variant: npcVariants.butler }),
  };
  if (standings) {
    for (const id of ['banini', 'qingliu', 'buffett'] as const) {
      const row = standings.find(r => r.id === id);
      if (row) {
        states[id] = {
          ...states[id],
          line: `【PK #${row.rank} · ${percent(row.returnPercent)}】${states[id].line}`,
        };
      }
    }
  }
  return states;
}

function submitOrder(targetSymbol: SymbolId, targetSide: Side, quantity: number, silentSuccess = false): boolean {
  subscribedSymbols.add(targetSymbol);
  ensureAutoSeededSymbol(targetSymbol);
  const account = current();
  if (showingCloses()) return false;
  if (mode === 'live' && livePhase !== 'connected') return false;
  if (!account || account.settled || account.market !== 'open' || account.halted.includes(targetSymbol)) return false;
  const quote = account.quotes[targetSymbol];
  if (!quote || Date.now() - quote.time >= QUOTE_FRESH_MS) return false;
  const order = { id: crypto.randomUUID(), symbol: targetSymbol, side: targetSide, quantity };
  if (mode === 'live') {
    if (!client.submit(order)) {
      if (!silentSuccess) toast('無法送單，請確認行情連線');
      return false;
    }
    pendingLiveId = order.id;
  } else {
    activeEngine().submit(order);
    scheduleAutoFillTick(targetSymbol);
  }
  latestOrder = order.id;
  sendingUntil = Date.now() + 650;
  return true;
}

function toggleImmersive(force?: boolean) {
  const next = force ?? !immersive;
  immersive = next;
  document.body.classList.toggle('immersive', immersive);
  try {
    if (immersive && !document.fullscreenElement && document.documentElement.requestFullscreen) {
      void document.documentElement.requestFullscreen().catch(() => {});
    } else if (!immersive && document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    }
  } catch {
    /* CSS full-viewport immersive mode remains active. */
  }
  window.setTimeout(() => {
    room?.resize();
    render();
  }, 50);
  render();
}

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && immersive) {
    immersive = false;
    document.body.classList.remove('immersive');
    room?.resize();
    render();
  }
});

function equipWeapon(next: WeaponId, toggleSame = false) {
  const chosen: WeaponId = toggleSame && equippedWeapon === next ? 'none' : next;
  equippedWeapon = chosen;
  room?.setWeapon(chosen);
  sfx.play('equip');
  if (chosen === 'pistol') {
    spawnFx('🔫 裝備：鎮暴手槍');
    toast('🔫 已裝備鎮暴手槍！點擊畫面鎖定視角後按左鍵，或按空白鍵射擊！');
  } else if (chosen === 'knife') {
    spawnFx('🔪 裝備：華西街西瓜刀');
    toast('🔪 已裝備華西街西瓜刀！近距離按左鍵或空白鍵揮砍制服散戶！');
  } else {
    spawnFx('🛡️ 已收起武器');
    toast('🛡️ 已將武器收回防暴架。');
  }
  renderComedyHud(current());
}

function triggerRetailRaid(reason: string) {
  cancelPhoneDraw();
  raidReasonText = reason;
  lastRaidEventText = `⚠️ 6 名賠破 ${RAID_TRIGGER_RETURN_PCT}% 的憤怒散戶剛踹開後門衝進交易大廳！`;
  if (dialog.open) closePanel();
  if (activeScene !== 'floor') setScene('floor');
  if (equippedWeapon === 'none') {
    equippedWeapon = 'pistol';
    room?.setWeapon('pistol');
  }
  sfx.play('siren');
  room?.startRaid();
  spawnFx(`🚨 績效跌破 ${RAID_TRIGGER_RETURN_PCT}% · 散戶暴動衝進來了！！`);
  toast(`🚨 襲擊警報：${reason} 憤怒散戶已衝進交易室！按 1 拿槍 / 2 拿刀、左鍵或空白鍵制服他們！`);
  renderComedyHud(current());
}

function performAttack() {
  const combat = room?.getCombatState();
  if (equippedWeapon === 'none') {
    if (combat?.raidActive) {
      equipWeapon('pistol');
    } else {
      toast('請先按 1 拿手槍、按 2 拿西瓜刀，或走去武器架領取裝備！');
    }
    return;
  }
  const res = room?.attack();
  if (!res || !res.swung) return;
  sfx.play(res.weapon === 'pistol' ? 'gunshot' : 'slash');
  if (res.hit) {
    window.setTimeout(() => sfx.play('hit'), 45);
    if (res.subduedName) {
      spawnFx(`🏳️ 成功制服 ${res.subduedName}！剩 ${res.remaining} 人`);
      lastRaidEventText = `🏳️ 已制服【${res.subduedName}】！場上剩餘 ${res.remaining} 名暴走散戶`;
    } else {
      spawnFx(`💥 命中 ${res.targetName ?? '暴民'} -${res.damage} HP`);
      lastRaidEventText = `💥 命中【${res.targetName ?? '暴民'}】造成 ${res.damage} 傷害！`;
    }
  } else {
    spawnFx(res.weapon === 'pistol' ? '🔫 碰！（未命中）' : '🔪 刷！（揮空）');
  }
  if (res.cleared) {
    stats.woodfishHits += 10;
    sfx.play('bell');
    lastRaidEventText = '';
    spawnFx('🏆 暴動全面平息！功德 +10');
    toast('🏆 成功制服全部 6 名憤怒散戶！交易室保全獎勵功德 +10！');
  }
  renderComedyHud(current());
}

function handleRaidEvent(event: RaidEvent) {
  if (event.type === 'player-hit') {
    sfx.play('hit');
    lastRaidEventText = `💢 被【${event.by}】重擊！目前護盾 HP ${event.playerHp}/100`;
    renderComedyHud(current());
  } else if (event.type === 'player-down') {
    stats.knockedOut = true;
    equippedWeapon = 'none';
    room?.setWeapon('none');
    panicAlarmUntil = Date.now() + 2800;
    sfx.play('siren');
    window.setTimeout(() => sfx.play('panic'), 200);
    lastRaidEventText = `🚑 遭【${event.by}】擊倒重傷！救護車緊急送往信義區急診室…`;
    spawnFx('🚑 護盾歸零倒地！緊急送往信義區急診室！！');
    toast(`🚑 你被暴走散戶【${event.by}】敲暈倒地！部位已強制市價平倉，並扣除 NT$${ER_MEDICAL_FEE_TWD.toLocaleString()} 急診與設備維修費！`);

    if (mode === 'live' && activeMarket === 'us') {
      if (client.finish()) requestedFinish = true;
    } else {
      activeEngine().forceLiquidateAndSettle(`遭散戶【${event.by}】擊倒送醫，強制市價平倉`);
    }
    renderComedyHud(current());
    window.setTimeout(() => {
      room?.healPlayer(100);
      setScene('er');
      openPanel('summary');
    }, 850);
  } else if (event.type === 'raid-cleared') {
    shiftRaidsCleared += 1;
    renderComedyHud(current());
  }
}

function renderComedyHud(account: Snapshot | undefined, standings?: readonly CompetitorStanding[]) {
  const now = Date.now();
  if (caffeineStacks > 0 && now >= stats.caffeineUntil) caffeineStacks = 0;
  const combat = room?.getCombatState();
  const activeWeapon = combat?.weapon ?? equippedWeapon;
  equippedWeapon = activeWeapon;
  get('crosshair').hidden = !(pointerLocked || activeWeapon !== 'none' || Boolean(combat?.raidActive));

  get('fullscreen-btn').textContent = immersive ? '✕ 離開全螢幕 (F)' : '⛶ 全螢幕 (F)';
  get('top-fullscreen').textContent = immersive ? '✕ 離開全螢幕' : '⛶ 沉浸全螢幕';
  get('mute-btn').textContent = sfx.muted ? '🔇 靜音中' : '🔊 音效';

  const chips = get('buff-chips');
  chips.replaceChildren();
  if (stats.woodfishHits > 0) chips.append(node('span', '🪵 功德 ' + stats.woodfishHits, 'buff-chip'));
  if (caffeineStacks > 0) {
    chips.append(node('span', '⚡ 體力 x' + caffeineStacks + (caffeineStacks >= 3 ? '（手抖）' : ''), 'buff-chip'));
  }
  if (activeWeapon === 'pistol') chips.append(node('span', '🔫 鎮暴手槍', 'buff-chip'));
  if (activeWeapon === 'knife') chips.append(node('span', '🔪 西瓜刀', 'buff-chip'));
  if (stats.panicArmed) chips.append(node('span', '🚨 PANIC 已掀蓋', 'buff-chip hot'));
  if (combat?.raidActive) chips.append(node('span', `🚨 暴動 ${combat.remaining}/${combat.total}`, 'buff-chip hot'));

  const raidBanner = get('raid-banner');
  raidBanner.hidden = !combat?.raidActive;
  if (combat?.raidActive) {
    raidBanner.innerHTML =
      `<span>🚨 襲擊警報：<strong>${raidReasonText}</strong></span>`
      + `<span>暴走散戶 <strong>${combat.remaining}/${combat.total}</strong></span>`
      + `<span>護盾 HP <strong>${combat.playerHp}</strong></span>`
      + `<span>左鍵 / 空白鍵 攻擊</span>`
      + (lastRaidEventText ? `<span>｜${lastRaidEventText}</span>` : '');
  }

  // Immersive HUD & Wallet updates
  get('hud-session-label').textContent = marketInfo();
  get('hud-equity').textContent = money(account?.equity);
  const hudPnl = get('hud-pnl');
  hudPnl.textContent = account ? signed(account.pnl) : '—';
  hudPnl.className = account?.pnl ? (account.pnl > 0 ? 'up' : 'down') : '';
  syncWalletElements();

  const curBike = room?.getBikeState() ?? bikeState;
  const bikeHudEl = document.getElementById('bike-hud');
  if (bikeHudEl) {
    bikeHudEl.hidden = !(activeScene === 'taipei' && curBike.riding);
  }
  const bikeSpeedEl = document.getElementById('bike-speed');
  if (bikeSpeedEl) {
    bikeSpeedEl.textContent = `${curBike.speedKmh} km/h`;
  }

  get('panic-overlay').hidden = now >= panicAlarmUntil;

  const meta = sceneMeta[activeScene];
  get('scene-kicker').textContent = meta.kicker;
  get('scene-title').textContent = meta.title;
  get('scene-location').textContent = meta.location;

  const whisperEl = get('npc-whisper');
  const shownWhisper = now < whisperUntil ? currentWhisper : '';
  whisperEl.hidden = !shownWhisper;
  if (shownWhisper) whisperEl.textContent = shownWhisper;

  const enterBtn = get<HTMLButtonElement>('enter');
  const quickTerm = get<HTMLButtonElement>('quick-terminal');
  if (roomTarget) {
    get('enter-label').textContent = roomTarget.label;
    quickTerm.hidden = roomTarget.id === 'terminal';
    enterBtn.title = '按 E：' + roomTarget.label;
  } else if (activeScene === 'floor') {
    get('enter-label').textContent = '使用交易終端';
    quickTerm.hidden = true;
    enterBtn.title = '點擊可直接使用交易終端，或走近桌邊道具 / 同事按 E';
  } else {
    get('enter-label').textContent = '回 42F 交易室';
    quickTerm.hidden = false;
    enterBtn.title = '點擊返回 42F 台北信義交易室';
  }

  // Toggle floor vs taipei street vs ER vs mansion quick action strip
  get('floor-strip').hidden = activeScene === 'taipei' || activeScene === 'er' || activeScene === 'mansion';
  get('taipei-strip').hidden = activeScene !== 'taipei';
  get('er-strip').hidden = activeScene !== 'er';
  const mansionStrip = document.getElementById('mansion-strip');
  if (mansionStrip) mansionStrip.hidden = activeScene !== 'mansion';
  get('btn-wpn-pistol').classList.toggle('armed-wpn', activeWeapon === 'pistol');
  get('btn-wpn-knife').classList.toggle('armed-wpn', activeWeapon === 'knife');
  get('btn-wpn-fire').hidden = activeWeapon === 'none' && !combat?.raidActive;
  get('btn-panic').classList.toggle('armed', stats.panicArmed);
  get('btn-scene').textContent = activeScene === 'floor' ? '🌬️ 43F天台' : '🏢 回 42F';
  get('btn-taipei').textContent = isHolidayOpen() ? '🏖️ 逛台北（已開放）' : '🏖️ 逛台北（休假）';
  const ubikeBtn = document.getElementById('btn-ubike');
  if (ubikeBtn) {
    ubikeBtn.classList.toggle('riding', curBike.riding);
    ubikeBtn.textContent = curBike.riding
      ? '🚲 停好下車 (Q)'
      : curBike.parked
        ? '🚲 續騎 YouBike (免費)'
        : `🚲 騎 YouBike ($${NIGHT_MARKET_PRICES.ubikeRent})`;
  }
  const ubikeBellBtn = document.getElementById('btn-ubike-bell');
  if (ubikeBellBtn) {
    ubikeBellBtn.hidden = !(activeScene === 'taipei' && curBike.riding);
  }
  syncMobileHud(curBike, activeWeapon, Boolean(combat?.raidActive));

  const board = standings ?? activeLeague().standings(account, liveMarks);
  const allNpcStates = buildNpcStates(account, board);
  const holidayOpen = isHolidayOpen();
  const sess = activeSession();
  const tickerText = combat?.raidActive
    ? `🚨 暴動！${raidReasonText} — 按 1 拿手槍 / 按 2 拿西瓜刀、左鍵或空白鍵制服散戶！`
    : holidayOpen
      ? `${sess.label}！按 Shift 跟巴逆逆/清流君/巴菲特 PK，或搭電梯逛台北！`
      : `${sess.label} · 按 Shift 跟巴逆逆/清流君/巴菲特 PK（跌破 ${RAID_TRIGGER_RETURN_PCT}% 散戶衝進來！）`;

  room?.setComedyState({
    scene: activeScene,
    npcStates: allNpcStates,
    tickerText,
    panicArmed: stats.panicArmed,
    panicAlarmUntil,
    caffeineLevel: caffeineStacks,
    pnl: account?.pnl ?? 0,
    holidayOpen,
    reducedMotion: reducedMotion(),
  });
}

function pnlClass(value: number): string {
  return value > 0 ? 'up' : value < 0 ? 'down' : '';
}

function buildHoldingsTable(account: Snapshot): HTMLElement {
  const table = node('div', '', 'holdings-table');
  const head = node('div', '', 'holdings-head');
  for (const label of ['標的 / 股數', '成本均價', '現價', '未實現損益', '報酬率']) {
    head.append(node('span', label));
  }
  table.append(head);

  const held = heldSymbols(account);
  for (const symbol of held) {
    const qty = account.positions[symbol] ?? 0;
    const mark = displayedQuote(account, symbol)?.price ?? account.quotes[symbol]?.price;
    const hs = holdingStats(account, symbol, mark);
    const cls = hs ? pnlClass(hs.unrealizedPnl) : '';

    const row = node('div', '', 'holding-row');
    const main = node('div', '', 'holding-main');
    const labelName = isTwSymbol(symbol) ? `${displaySymbol(symbol)} ${companyName(symbol)}` : symbol;
    const dirLabel = qty < 0 ? `空單 ${Math.abs(qty)} 股` : `${qty} 股`;
    main.append(
      node('strong', labelName + (qty < 0 ? ' [放空]' : '')),
      node('small', `${dirLabel} · 淨曝險 ${money(hs ? Math.abs(hs.marketValue) : undefined)}`),
    );

    const costCell = node('span', money(hs?.averageCost), 'holding-num');
    costCell.dataset.label = '成本均價';
    const markCell = node('span', money(hs?.currentPrice), 'holding-num');
    markCell.dataset.label = '現價';
    const pnlCell = node('span', hs ? signed(hs.unrealizedPnl) : '—', `holding-num ${cls}`.trim());
    pnlCell.dataset.label = '未實現損益';
    const retCell = node('span', hs ? percent(hs.returnPercent) : '—', `holding-num ${cls}`.trim());
    retCell.dataset.label = '報酬率';

    row.append(main, costCell, markCell, pnlCell, retCell);
    table.append(row);
  }
  return table;
}

function render() {
  const now = Date.now();
  const account = current();
  if (account && account.liquidatedCount > lastObservedLiqCount) {
    lastObservedLiqCount = account.liquidatedCount;
    shiftMarginCalls += 1;
    panicAlarmUntil = now + 3500;
    sfx.play('siren');
    spawnFx('💀 MARGIN CALL！維持率低於 15% 遭斷頭強制平倉！！');
    toast('💀 斷頭警報！融資／融券維持率低於 15%，部位已遭強制市價平倉！');
  }

  const league = activeLeague();
  const canStepRivals = (mode === 'auto' && activeSession().tradable) || mode === 'practice' || (mode === 'scenario' && !scenarioRunner?.paused);
  league.step(now, liveMarks, canStepRivals);
  const standings = league.standings(account, liveMarks);
  const raidBreach = league.checkNewRaidBreach(standings);
  if (raidBreach) {
    triggerRetailRaid(`${raidBreach.name} 績效跌至 ${percent(raidBreach.returnPercent)}（跌破 ${RAID_TRIGGER_RETURN_PCT}% 門檻）`);
  }
  if (
    !shiftLoanPrompted
    && mode !== 'holiday'
    && mode !== 'live'
    && !dialog.open
    && activeScene === 'floor'
    && account
    && !account.settled
    && account.startingCash > 0
  ) {
    const retPct = (account.pnl / account.startingCash) * 100;
    if (retPct <= -12) {
      shiftLoanPrompted = true;
      toast('📱 老王來電：「看你綠到發慌，要不要信貸緊急週轉一波翻身？」');
      openPanel('loan');
    }
  }

  syncWalletElements();

  const activeDirector = mode === 'scenario' && scenarioRunner ? scenarioRunner.director : eventDirector;
  const banner = activeDirector.getBanner(now);
  const bannerEl = document.getElementById('event-banner');
  if (bannerEl) {
    bannerEl.hidden = !banner;
    if (banner) {
      bannerEl.className = 'event-banner ' + (banner.isWarning ? 'warning' : banner.event.tone);
      bannerEl.innerHTML = banner.isWarning
        ? `<small>📡 內線天線預警 · 3 秒後市場即將引爆！</small><strong>${banner.event.icon} 預警：${banner.event.title}</strong><span>準備調整多空與槓桿部位！</span>`
        : `<small>${banner.event.tag}</small><strong>${banner.event.icon} ${banner.event.title}</strong><span>${banner.event.headline}</span>`;
    }
  }

  const scenBar = document.getElementById('scenario-bar');
  if (scenBar) {
    scenBar.hidden = !(mode === 'scenario' && scenarioRunner);
    if (mode === 'scenario' && scenarioRunner) {
      const pct = Math.min(100, Math.round((scenarioRunner.stepIndex / scenarioRunner.scenario.totalSteps) * 100));
      get('scenario-name').textContent = scenarioRunner.scenario.title;
      get('scenario-progress').textContent = `${scenarioRunner.stepIndex}/${scenarioRunner.scenario.totalSteps} (${pct}%)`;
      get('scen-pause').textContent = scenarioRunner.paused ? '▶ 繼續' : '⏸ 暫停';
      scenBar.querySelectorAll<HTMLButtonElement>('.scen-spd').forEach(btn => {
        btn.classList.toggle('chosen', Number(btn.dataset.spd) === scenarioRunner?.speed);
      });
    }
  }

  renderWatchRows();
  const quotes: Record<string, NonNullable<ReturnType<typeof displayedQuote>>> = {};
  let last = 0;
  const qingliuMonitorSym = activeMarket === 'tw' ? '0050.TW' : 'VT';
  for (const symbol of new Set<string>([
    ...activeCoreSymbols(),
    ...activeMonitorSymbols(),
    ...league.getWatchedSymbols(),
    qingliuMonitorSym,
    stock,
    ...visibleWatchSymbols,
    ...heldSymbols(account),
  ])) {
    const quote = displayedQuote(account, symbol);
    if (quote) {
      quotes[symbol] = quote;
      last = Math.max(last, quote.time);
    }
    const priceEl = document.getElementById('price-' + symbol);
    const changeEl = document.getElementById('change-' + symbol);
    const sparkEl = document.getElementById('spark-' + symbol) as HTMLCanvasElement | null;
    if (priceEl && changeEl && sparkEl) {
      const change = quote?.change;
      priceEl.textContent = money(quote?.price);
      changeEl.textContent = change === undefined ? '—' : percent(change);
      changeEl.className = change === undefined ? '' : change >= 0 ? 'up' : 'down';
      draw(sparkEl, quote?.history ?? [], (change ?? 0) >= 0);
      sparkEl.closest('.stock-row')?.classList.toggle('chosen', symbol === stock);
    }
  }
  for (const symbol of activeCoreSymbols()) {
    const quote = quotes[symbol];
    const change = quote?.change;
    const hudPriceEl = document.getElementById('hud-price-' + symbol);
    const hudChgEl = document.getElementById('hud-chg-' + symbol);
    if (hudPriceEl) hudPriceEl.textContent = money(quote?.price);
    if (hudChgEl) {
      hudChgEl.textContent = change === undefined ? '—' : percent(change);
      hudChgEl.className = change === undefined ? '' : change >= 0 ? 'up' : 'down';
    }
  }
  if (room && boardNeedsPaint) {
    room.setMarketBoard(boardRowsByMarket[activeMarket], activeMarket, usSectorsState);
    boardNeedsPaint = false;
  }
  room?.setQuotes(quotes, stock);
  if (room) {
    const buffettStanding = standings.find(r => r.id === 'buffett');
    const baniniStanding = standings.find(r => r.id === 'banini');
    const buffettWeightSyms = league.getBuffettWeights().map(w => w.symbol);
    const buffettMap = new Map((buffettStanding?.holdings ?? []).map(h => [h.symbol, h.shares]));
    const buffettHoldings = buffettWeightSyms.slice(0, 10).map(sym => ({
      symbol: sym,
      shares: buffettMap.get(sym) ?? 0,
    }));

    const baniniActiveSyms = league.getBaniniActiveSymbols();
    const baniniMap = new Map((baniniStanding?.holdings ?? []).map(h => [h.symbol, h.shares]));
    const baniniHoldings = baniniActiveSyms.slice(0, 10).map(sym => ({
      symbol: sym,
      shares: baniniMap.get(sym) ?? 0,
    }));

    const baniniTop3 = baniniHoldings.slice(0, 3).map(h => formatTwLabel(h.symbol)).join(' · ');
    const buffettTop4 = buffettHoldings.slice(0, 4).map(h => formatTwLabel(h.symbol)).join(' · ');

    room.setRivalMonitors(quotes, {
      market: activeMarket,
      buffettHoldings,
      baniniHoldings,
      qingliuSymbol: qingliuMonitorSym,
      baniniSignSub: `當下 5x 重倉 ${baniniTop3} 等 10 檔即時連動`,
      buffettSignSub: activeMarket === 'tw'
        ? `台股價值十強：${buffettTop4} 等 10 檔`
        : '波克夏前十大：AAPL · AXP · KO · BAC · CVX 等 10 檔',
    });
  }
  const reference = showingCloses();
  const sess = activeSession();
  const closes = activeCloses();
  const tzTag = activeMarket === 'tw' ? ' 台北' : ' 美東';
  get('quote-time').textContent = reference
    ? latestClose().date + tzTag
    : last
      ? clock(last)
      : activeMarket === 'tw' ? '— TPE' : '— ET';
  get('watch-columns').textContent = reference
    ? '收盤價 / 較上筆收盤'
    : mode === 'practice'
      ? '模擬即時 / 漲跌幅'
      : sess.session === 'regular' ? '即時成交 / 漲跌幅' : `${sess.label} / 較收盤`;
  get('watch-series').textContent = reference
    ? '近 ' + closes.length + ' 筆收盤'
    : mode === 'practice' ? '模擬走勢' : `${sess.label}走勢`;
  const waitingForFeed = mode === 'auto' && !reference && !lastQuotesSuccessAtByMarket[activeMarket];
  if (waitingForFeed) {
    get('quote-time').textContent = '等待行情連線';
    get('watch-columns').textContent = '名錄參考價 / 漲跌幅';
    get('watch-series').textContent = '名錄快照';
  }
  const link = get<HTMLAnchorElement>('close-source');
  link.hidden = !reference;
  link.href = closesFromFeedByMarket[activeMarket] || activeMarket === 'tw'
    ? 'https://finance.yahoo.com'
    : 'https://www.financecharts.com/compare/NVDA%2CAAPL%2CMSFT/summary/price';
  get('mode-label').textContent = marketInfo();
  get('feed-name').textContent = reference ? '休市收盤價' : waitingForFeed ? '名錄快照' : source();
  get('equity').textContent = money(account?.equity);
  get('cash').textContent = money(account?.cash);
  get('holdings').textContent = money(account ? account.equity - account.cash : undefined);
  get('pnl').textContent = account ? signed(account.pnl) : '—';
  get('pnl').className = account?.pnl ? (account.pnl > 0 ? 'up' : 'down') : '';
  const portHoldings = get('portfolio-holdings');
  const held = heldSymbols(account);
  portHoldings.hidden = held.length === 0;
  if (account && held.length > 0) {
    portHoldings.replaceChildren(buildHoldingsTable(account));
  } else {
    portHoldings.replaceChildren();
  }
  get('finish').firstChild!.textContent = account?.settled ? '本輪結算 ' : '結束本輪 ';
  get<HTMLButtonElement>('finish').disabled = !account || showingCloses();
  renderComedyHud(account, standings);
  if (panel === 'terminal') renderTerminal();
  if (panel === 'book' || panel === 'summary') renderBook();
  if (panel === 'pk') renderPkLeaderboard(standings);
}

const phoneProp = get('phone-draw');
let phoneDraw: Animation | null = null;

function cancelPhoneDraw() {
  if (!phoneDraw) return;
  phoneDraw.onfinish = null;
  phoneDraw.cancel();
  phoneDraw = null;
  phoneProp.hidden = true;
  room?.setEnabled(!dialog.open);
}

function openPhoneTerminal() {
  if (dialog.open || phoneDraw) return;
  if (reducedMotion()) { openPanel('terminal'); return; }
  room?.setEnabled(false);
  get('phone-ticker').textContent = stock;
  phoneProp.hidden = false;
  phoneDraw = phoneProp.animate([
    { transform: 'translate(48%, 155%) rotate(32deg)' },
    { transform: 'translate(0, -2%) rotate(-4deg)', offset: 0.72 },
    { transform: 'translate(0, 0) rotate(-2deg)' },
  ], { duration: 560, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
  phoneDraw.onfinish = () => openPanel('terminal');
}

function closePanel() { if (dialog.open) dialog.close(); }
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  panel = null;
  summarySceneApplied = false;
  room?.setEnabled(true);
  get('nav-floor').classList.add('nav-active'); get('nav-book').classList.remove('nav-active');
});
dialog.addEventListener('click', event => { if (event.target === dialog) closePanel(); });
get('close').onclick = closePanel;

const headings: Record<Panel, [string, string]> = {
  menu: ['HUAXI ST. TRADER','華西街操盤手 · 模式選擇'],
  career: ['CAREER & SHOP','生涯戰績・升級商店・成就圖鑑'],
  tutorial: ['ROOKIE BRIEFING','華西街新人 60 秒實戰導覽'],
  wall: ['MARKET MONITOR','美股行情巨幕'],
  terminal: ['ORDER TERMINAL','交易終端'],
  book: ['LEDGER','我的帳本'],
  finish: ['END OF SHIFT','結束本輪交易？'],
  summary: ['SHIFT SUMMARY','本輪結算'],
  help: ['CONTROLS','操作指南'],
  mode: ['MARKET FEED','行情模式'],
  fortune: ['BULL ALTAR','台北金牛靈籤'],
  outing: ['HOLIDAY PASS','現在還在交易時段喔！'],
  news: ['BREAKING NEWS · LIVE','華西街財經台：哲哲震撼快訊'],
  pk: ['TRADER PK · SHIFT','華西街傳奇操盤 PK 戰績榜'],
  map: ['XINYI DISTRICT MAP · KEY M','信義區・華西街立體導覽地圖'],
  loan: ['UNDERGROUND CREDIT · WANG','🦈 地下錢莊老王：緊急信貸週轉'],
  statement: ['OFFICIAL STATEMENT MEME','📸 一鍵生成華西街對帳單梗圖'],
  leaderboard: ['HUAXI GLOBAL RANKINGS','🌐 全球華西街英雄榜 & 大韭菜榜'],
};

function startScenario(scenarioId: ScenarioId, market: MarketMode = activeMarket) {
  if (activeMarket !== market) switchMarket(market);
  mode = 'scenario';
  latestOrder = '';
  pendingLiveId = '';
  sendingUntil = 0;
  requestedFinish = false;
  summarySceneApplied = false;
  lastSettlementOutcome = null;
  lastObservedLiqCount = 0;
  lastObservedSettled = false;
  shiftRaidsCleared = 0;
  shiftShortProfits = false;
  shiftTacoSeen = 0;
  shiftMarginCalls = 0;
  shiftZhezheBlessingUsed = false;
  shiftBossBonusClaimed = false;
  shiftLoanPrompted = false;

  const startCash = market === 'tw' ? 300_000 : 10_000;
  const eng = new TradingEngine(startCash, engineOptionsFor(market));
  autoEngines[market] = eng;
  autoSeededByMarket[market] = true;
  anchor[market].scenario = {};
  rivalLeagues[market] = new RivalLeague(startCash, undefined, market);
  for (const sym of rivalLeagues[market].getWatchedSymbols()) subscribedSymbols.add(sym);

  const initialPrices: Record<string, number> = { ...liveMarks };
  const preWarn = careerSave.upgrades.includes('insider_antenna') ? 3000 : 0;
  scenarioRunner = new ScenarioRunner(scenarioId, market, initialPrices, preWarn);
  lastScenarioStepAt = 0;

  const now = Date.now();
  eng.setMarket('open', now);
  const seedSyms = new Set<string>([
    ...activeCoreSymbols(),
    ...activeMonitorSymbols(),
    ...activeBoardSymbols(),
    ...rivalLeagues[market].getWatchedSymbols(),
    stock,
  ]);
  for (const sym of seedSyms) {
    if (sym.startsWith('^')) continue;
    const px = initialPrices[sym] ?? activeInstrument(sym)?.price;
    if (!px || !Number.isFinite(px) || px <= 0) continue;
    liveMarks[sym] = px;
    anchor[market].scenario[sym] = px;
    eng.tick({ symbol: sym, price: px, time: now }, now);
  }
  rivalLeagues[market].syncInitialMarks(liveMarks);
  boardNeedsPaint = true;
  closePanel();
  sfx.play('bell');
  toast(`🎬 歷史劇本啟動：【${scenarioRunner.scenario.title}】！善用 1x/2x/5x 速度與做空／融資操作吧！`);
  render();
}

function renderMenu() {
  const rank = getCareerRank(careerSave);
  const goal = getDailyGoal(careerSave.day);
  content.replaceChildren();

  content.append(
    node(
      'div',
      `Day ${careerSave.day}｜${rank.title}｜戰利品錢包：NT$${careerSave.walletTwd.toLocaleString()}｜${goal.title}（獎金 NT$${goal.rewardTwd.toLocaleString()}）`,
      'goal-banner',
    ),
  );

  content.append(node('div', 'REALTIME · 即時當下行情模式', 'menu-section-title'));
  const rtGrid = node('div', '', 'menu-grid');
  const rtTw = document.createElement('button');
  rtTw.type = 'button'; rtTw.className = 'menu-card';
  rtTw.innerHTML = '<strong>🇹🇼 台股當下即時模式 (TWD)</strong><small>2,352 檔上市上櫃／ETF 真實報價，紅漲綠跌，整張／零股／融資融券全支援（休市可切模擬盤）。</small>';
  rtTw.onclick = () => { switchMarket('tw'); switchMode('auto'); };

  const rtUs = document.createElement('button');
  rtUs.type = 'button'; rtUs.className = 'menu-card';
  rtUs.innerHTML = '<strong>🇺🇸 美股當下即時模式 (USD)</strong><small>市值前 3,000＋16 檔 ETF，24/5 美東盤前／盤中／盤後／夜盤真實報價，跟巴菲特＆清流君即時 PK。</small>';
  rtUs.onclick = () => { switchMarket('us'); switchMode('auto'); };

  const pracTw = document.createElement('button');
  pracTw.type = 'button'; pracTw.className = 'menu-card';
  pracTw.innerHTML = '<strong>🎮 台股 24H 模擬練習盤</strong><small>半夜或週末隨時暢玩！自由觸發川普 TACO、川普開戰、馬斯克發推等突發黑天鵝事件。</small>';
  pracTw.onclick = () => { switchMarket('tw'); switchMode('practice'); };

  const pracUs = document.createElement('button');
  pracUs.type = 'button'; pracUs.className = 'menu-card';
  pracUs.innerHTML = '<strong>🎮 美股 24H 模擬練習盤</strong><small>不用等開盤！以最新真實收盤為起點進行即時波動與高槓桿多空對決。</small>';
  pracUs.onclick = () => { switchMarket('us'); switchMode('practice'); };

  rtGrid.append(rtTw, rtUs, pracTw, pracUs);
  content.append(rtGrid);

  content.append(node('div', 'SCENARIO · 歷史行情劇本模式（含川普 TACO・戰爭・馬斯克發推）', 'menu-section-title'));
  const scenGrid = node('div', '', 'menu-grid');
  for (const scen of HISTORICAL_SCENARIOS) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'menu-card';
    card.innerHTML = `<strong>🎬 ${scen.title}</strong><small>${scen.era}｜${scen.subtitle}</small><small>${scen.description}</small>`;
    card.onclick = () => startScenario(scen.id, activeMarket);
    scenGrid.append(card);
  }
  const twBtnNote = document.createElement('button');
  twBtnNote.type = 'button'; twBtnNote.className = 'menu-card';
  twBtnNote.innerHTML = '<strong>🇹🇼 直接用台股跑「川普 TACO 關稅戰」</strong><small>NT$300,000 開局，親身體驗台積電＆0050 從 145% 關稅爆殺到 TACO 原地起飛！</small>';
  twBtnNote.onclick = () => startScenario('ai_tariff2025', 'tw');
  scenGrid.append(twBtnNote);
  content.append(scenGrid);

  const actions = node('div', '', 'dialog-actions');
  actions.append(
    action('📖 新手 60 秒導覽', () => { tutorialStep = 0; openPanel('tutorial'); }),
    action('🏪 前往生涯商店', () => openPanel('career')),
    action('直接進入大廳', closePanel, true),
  );
  content.append(actions);
}

function renderCareer() {
  const rank = getCareerRank(careerSave);
  const goal = getDailyGoal(careerSave.day);
  content.replaceChildren();

  content.append(
    node(
      'div',
      `第 ${careerSave.day} 班｜${rank.title}｜戰利品錢包：NT$${careerSave.walletTwd.toLocaleString()}｜生涯累計淨利：NT$${careerSave.totalNetProfitTwd.toLocaleString()}｜${goal.title}`,
      'goal-banner',
    ),
  );

  const nickRow = node('div', '', 'nick-row');
  const nickLabel = document.createElement('label');
  nickLabel.textContent = '🪪 操盤手稱號（英雄榜＆對帳單署名）：';
  const nickInput = document.createElement('input');
  nickInput.type = 'text';
  nickInput.maxLength = 18;
  nickInput.value = careerSave.playerName;
  nickInput.placeholder = '輸入你的華西街稱號…';
  const saveNickBtn = action('儲存稱號', () => {
    const nextName = nickInput.value.trim().slice(0, 18) || '華西街操盤手';
    careerSave = { ...careerSave, playerName: nextName };
    saveCareer(careerSave);
    toast(`✅ 操盤手稱號已更新為【${nextName}】`);
  });
  nickRow.append(nickLabel, nickInput, saveNickBtn);
  content.append(nickRow);

  const tabs = node('div', '', 'chart-toggle');
  const tabDefs: ['shop' | 'achievements' | 'history', string][] = [
    ['shop', `🏪 升級商店 (${careerSave.upgrades.length}/${UPGRADE_CATALOG.length})`],
    ['achievements', `🏅 成就圖鑑 (${careerSave.achievements.length}/${ACHIEVEMENT_CATALOG.length})`],
    ['history', `📜 生涯紀錄 (${careerSave.history.length})`],
  ];
  for (const [id, label] of tabDefs) {
    const b = action(label, () => { careerTab = id; renderCareer(); });
    b.classList.toggle('chosen', careerTab === id);
    tabs.append(b);
  }
  content.append(tabs);

  if (careerTab === 'shop') {
    const grid = node('div', '', 'shop-grid');
    for (const item of UPGRADE_CATALOG) {
      const owned = careerSave.upgrades.includes(item.id);
      const card = node('div', '', `shop-card${owned ? ' owned' : ''}`);
      card.append(
        node('strong', `${item.icon} ${item.name}`),
        node('p', item.effect),
      );
      const buyBtn = action(
        owned ? '✅ 已擁有並生效中' : `購買（NT$${item.costTwd.toLocaleString()}）`,
        () => {
          const res = buyUpgrade(careerSave, item.id as UpgradeId);
          if (!res.ok) {
            sfx.play('panic');
            toast(res.reason || '購買失敗');
            return;
          }
          careerSave = res.save;
          saveCareer(careerSave);
          syncCareerBuffs();
          sfx.play('pop');
          toast(`🛒 已購入【${item.name}】並永久生效！`);
          renderCareer();
          render();
        },
        !owned && careerSave.walletTwd >= item.costTwd,
      );
      buyBtn.disabled = owned || careerSave.walletTwd < item.costTwd;
      card.append(buyBtn);
      grid.append(card);
    }
    content.append(grid);
  } else if (careerTab === 'achievements') {
    const grid = node('div', '', 'ach-grid');
    for (const ach of ACHIEVEMENT_CATALOG) {
      const unlocked = careerSave.achievements.includes(ach.id);
      const card = node('div', '', `ach-card ${unlocked ? 'unlocked' : 'locked'}`);
      card.append(
        node('strong', `${unlocked ? ach.icon : '🔒'} ${ach.name}`),
        node('p', ach.desc),
      );
      grid.append(card);
    }
    content.append(grid);
  } else {
    if (!careerSave.history.length) {
      content.append(node('p', '尚未有結算紀錄，完成一輪「結束本輪」即可累積生涯戰績與獎金！', 'empty'));
    } else {
      for (const rec of careerSave.history) {
        const row = node('div', '', 'book-row');
        const left = node('div', `Day ${rec.day} · ${rec.modeLabel} (${rec.market === 'tw' ? '台股' : '美股'})`);
        left.append(node('small', `${rec.date} · 贏巴菲特:${rec.beatBuffett ? '✔' : '✘'} · 贏清流君:${rec.beatQingliu ? '✔' : '✘'}`));
        const right = node('span', `${rec.returnPct >= 0 ? '+' : ''}${rec.returnPct.toFixed(2)}%`, rec.pnlTwd >= 0 ? 'up' : 'down');
        right.append(node('small', `NT$${rec.pnlTwd.toLocaleString()}`));
        row.append(left, right);
        content.append(row);
      }
    }
  }

  const actions = node('div', '', 'dialog-actions');
  actions.append(
    action('🗑️ 重置生涯存檔', () => {
      careerSave = resetCareer();
      syncCareerBuffs();
      toast('已重置華西街生涯存檔為 Day 1');
      renderCareer();
      render();
    }),
    action('回模式選單', () => openPanel('menu')),
    action('關閉', closePanel, true),
  );
  content.append(actions);
}

function renderTutorial() {
  const steps = [
    {
      title: '1/4 · 歡迎來到台北信義 42F《華西街操盤手》',
      body: '你可以隨時在頂部切換【🇺🇸 美股 USD】與【🇹🇼 台股 TWD（紅漲綠跌）】，還能選擇「當下即時報價」或「歷史劇本模式（川普 TACO 關稅戰・無限 QE・航海王）」！',
    },
    {
      title: '2/4 · K 線看盤・限價停損・融資放空',
      body: '按 E 開啟「交易終端」即可看 OHLC K 線圖與 MA5 均線，自由切換市價／限價／停損單與 1x 現股／2x 融資（商店可解鎖 5x）做多或放空；小心維持率跌破 15% 會遭斷頭強制平倉！',
    },
    {
      title: '3/4 · 川普 TACO 突發事件 × 四人 PK 戰績榜',
      body: '隨時留意上方突發新聞（川普加稅 → TACO 急拉、發動戰爭、馬斯克發推），按下 Shift 可隨時看你與巴逆逆、清流君、巴菲特的即時績效 PK！',
    },
    {
      title: '4/4 · 績效跌破 -30% 散戶暴動 ＆ 生涯商店',
      body: '場上任一位操盤手跌破 -30% 會引爆 6 名憤怒散戶衝進交易室！按 1 拿鎮暴手槍、按 2 拿西瓜刀對準左鍵／空白鍵制服他們！每班結算賺取戰利品去商店買天線預警與防暴裝甲！',
    },
  ];
  const cur = steps[Math.min(steps.length - 1, Math.max(0, tutorialStep))]!;
  content.replaceChildren();
  const box = node('div', '', 'tutorial-box');
  box.append(node('h3', cur.title), node('p', cur.body));
  content.append(box);

  const actions = node('div', '', 'dialog-actions');
  if (tutorialStep > 0) {
    actions.append(action('上一步', () => { tutorialStep -= 1; renderTutorial(); }));
  }
  if (tutorialStep < steps.length - 1) {
    actions.append(action('下一步 →', () => { tutorialStep += 1; renderTutorial(); }, true));
  } else {
    actions.append(
      action('完成導覽・開啟模式選單', () => {
        careerSave = { ...careerSave, tutorialDone: true };
        saveCareer(careerSave);
        openPanel('menu');
      }, true),
    );
  }
  content.append(actions);
}

function action(label: string, fn:()=>void, primary=false) {
  const b = node('button',label,primary?'primary':'secondary') as HTMLButtonElement;
  b.onclick = fn; return b;
}

function renderWall() {
  if (activeMarket === 'us') {
    const grid = node('div', '', 'sector-wall-grid');
    for (const sector of usSectorsState) {
      const card = node('section', '', 'sector-card');
      card.style.setProperty('--sec-accent', sector.accent);
      const head = node('div', '', 'sector-card-head');
      const leftTitle = node('div', '', 'sector-card-title');
      leftTitle.append(node('small', sector.code), node('h3', sector.name));
      head.append(
        leftTitle,
        node('span', sector.avgPercentText, `sector-avg ${sector.up ? 'up' : 'down'}`),
      );
      card.append(head);

      for (const r of sector.rows) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sector-stock-row';
        btn.title = `點擊開啟 ${r.symbol} (${r.name}) 交易終端`;
        btn.onclick = () => selectStock(r.symbol, true);
        btn.append(
          node('strong', `${r.rank} ${r.symbol}`),
          node('b', '$' + r.value),
          node('span', r.name, 'sector-zh'),
          node('span', r.percent, r.up ? 'up' : 'down'),
        );
        card.append(btn);
      }
      grid.append(card);
    }
    const note = node(
      'p',
      '🇺🇸 美股 S&P 500 十一大 GICS 產業板塊 × 各板塊前五大市值權值股（共 55 檔）· 點擊任一檔股票可直接開啟下單終端！',
      'wall-note',
    );
    content.replaceChildren(grid, note);
    return;
  }

  const grid = node('div', '', 'market-wall');
  const rows = boardRowsByMarket[activeMarket];
  const groups = activeBoardGroups();
  groups.forEach((title, col) => {
    const section = node('section', '');
    section.append(node('h3', title));
    for (const r of rows.slice(col * 5, col * 5 + 5)) {
      const code = displaySymbol(r.symbol);
      const item = node('div', '', 'wall-row');
      item.append(
        node('strong', r.rank ? r.rank + '  ' + code : r.name),
        node('b', r.value),
        node('span', r.rank ? r.name : code),
        node('span', r.percent, r.up ? 'up' : 'down'),
        node('small', r.stamp),
      );
      section.append(item);
    }
    grid.append(section);
  });
  const wallNote = 'Yahoo Finance · 台股以新台幣計（紅漲綠跌），加權指數以點計。報價時間為台北時間。';
  content.replaceChildren(grid, node('p', wallNote, 'wall-note'));
}

function renderFortune() {
  const stick = drawFortune();
  content.replaceChildren();
  const card = node('div', '', 'fortune-card');
  const meta = node('div', '', 'fortune-meta');
  meta.append(node('span', '第 ' + String(stick.number).padStart(2, '0') + ' 籤'), node('span', stick.rank, 'fortune-rank'));
  card.append(
    meta,
    node('h3', stick.title),
    node('p', stick.poem, 'fortune-poem'),
    node('p', stick.advice, 'fortune-advice'),
  );
  content.append(card);
  const buttons = node('div', '', 'dialog-actions');
  buttons.append(
    action('再求一籤', () => {
      stats.prayers += 1;
      sfx.play('bell');
      renderFortune();
      render();
    }),
    action('謹遵神旨', closePanel, true),
  );
  content.append(buttons);
}

function renderNews() {
  const total = ZHEZHE_NEWS_ITEMS.length;
  const normalizedIdx = ((Math.trunc(newsSlide) % total) + total) % total;
  const item = getZhezheNewsItem(normalizedIdx);
  content.replaceChildren();

  const tabs = node('div', '', 'news-tabs');
  ZHEZHE_NEWS_ITEMS.forEach((entry, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = entry.shortLabel;
    b.className = idx === normalizedIdx ? 'chosen' : '';
    b.onclick = () => {
      newsSlide = idx;
      sfx.play('news');
      renderNews();
    };
    tabs.append(b);
  });
  content.append(tabs);

  const card = node('div', '', 'news-card');
  const bar = node('div', '', 'news-live-bar');
  bar.append(
    node('span', '● LIVE 現場直播', 'news-live-pill'),
    node('span', `華西街財經新聞 24H · 哲哲鎮廳名言錄 (${normalizedIdx + 1}/${total})`),
  );
  const img = document.createElement('img');
  img.src = item.imageSrc;
  img.alt = item.imageAlt;
  img.className = 'news-meme';
  card.append(
    bar,
    node('div', item.tag, 'news-tag'),
    node('h3', item.headline, 'news-headline'),
    node('div', item.subhead, 'news-subhead'),
    img,
    node('p', item.quote, 'news-quote'),
    node('div', item.chyron, 'news-chyron'),
  );
  content.append(card);
  const buttons = node('div', '', 'dialog-actions');
  buttons.append(
    action('◀ 上一張梗圖', () => {
      newsSlide = normalizedIdx - 1;
      sfx.play('news');
      renderNews();
    }),
    action('📺 下一張哲哲梗圖 ▶', () => {
      newsSlide = normalizedIdx + 1;
      sfx.play('news');
      renderNews();
    }),
    action('🔥 信仰充滿回去下單', closePanel, true),
  );
  content.append(buttons);
}

function renderPkLeaderboard(standings: readonly CompetitorStanding[] = activeLeague().standings(current(), liveMarks)) {
  if (panel !== 'pk') return;
  // render() refreshes every second; remember scroll so the board doesn't jump back to the top.
  const prevListScroll = content.querySelector<HTMLElement>('.pk-list')?.scrollTop ?? 0;
  const prevDialogScroll = dialog.scrollTop;
  content.replaceChildren();
  const marketTag = activeMarket === 'tw' ? '🇹🇼 台股戰區' : '🇺🇸 美股戰區';
  content.append(
    node(
      'p',
      `${marketTag} · 按下 Shift 可隨時開關戰績榜｜⚠️ 場上 4 位操盤手只要有任一人績效跌破 ${RAID_TRIGGER_RETURN_PCT}.00%，憤怒散戶就會立刻衝進交易室襲擊！`,
      'pk-meta',
    ),
  );
  const medals = ['🥇', '🥈', '🥉', '💀'];
  const list = node('div', '', 'pk-list');
  for (const row of standings) {
    const card = node(
      'div',
      '',
      `pk-card${row.id === 'player' ? ' is-player' : ''}${row.breachedRaidLine ? ' is-raid' : ''}`,
    );
    const top = node('div', '', 'pk-top');
    const left = document.createElement('div');
    const title = node('div', '', 'pk-title');
    title.append(
      node('span', `${medals[row.rank - 1] ?? '#' + row.rank} #${row.rank}`, 'pk-rank'),
      document.createTextNode(row.name),
    );
    if (row.breachedRaidLine) {
      title.append(node('span', `🚨 跌破 ${RAID_TRIGGER_RETURN_PCT}% 暴動線`, 'pk-alert'));
    } else if (row.inDangerZone) {
      title.append(node('span', `⚠️ 逼近 ${RAID_TRIGGER_RETURN_PCT}%`, 'pk-alert'));
    }
    left.append(title, node('div', `${row.title} · ${row.strategy}`, 'pk-role'));

    const statsBox = node('div', '', 'pk-stats');
    statsBox.append(
      node('strong', percent(row.returnPercent), pnlClass(row.pnl)),
      node('small', `淨值 ${money(row.equity)} (${signed(row.pnl)})`, pnlClass(row.pnl)),
    );
    top.append(left, statsBox);

    const chips = node('div', '', 'pk-holdings');
    if (!row.holdings.length) {
      chips.append(node('span', '100% 現金部位（尚無持股）', 'pk-role'));
    } else {
      for (const h of row.holdings.slice(0, 10)) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'pk-chip';
        const shown = formatTwLabel(h.symbol);
        chip.textContent = `${shown} ${h.shares}股 (${money(h.price)})`;
        chip.title = isTwSymbol(h.symbol)
          ? `點擊下單 ${shown} (${displaySymbol(h.symbol)})`
          : `點擊下單 ${shown}`;
        chip.onclick = () => selectStock(h.symbol, true);
        chips.append(chip);
      }
    }

    card.append(top, node('p', row.quoteLine, 'pk-quote'), chips);
    list.append(card);
  }
  content.append(list);

  const buttons = node('div', '', 'dialog-actions');
  buttons.append(
    action(`🚨 模擬 ${RAID_TRIGGER_RETURN_PCT}% 散戶暴動襲擊`, () => {
      activeLeague().triggerMemeCrash();
      closePanel();
      render();
    }),
    action('繼續操盤 PK (Shift)', closePanel, true),
  );
  content.append(buttons);
  list.scrollTop = prevListScroll;
  dialog.scrollTop = prevDialogScroll;
}

function travelFromMap(target: SceneId) {
  if (target === 'taipei' && !isHolidayOpen()) {
    openPanel('outing');
    return;
  }
  const req = getSceneUnlockRequirement(target);
  if (req && !isSceneUnlocked(careerSave, target)) {
    sfx.play('talk');
    toast(`🔒 尚未解鎖此場景！請先於「生涯商店」購買《${req.name}》（NT$${req.costTwd.toLocaleString()}）。`);
    careerTab = 'shop';
    openPanel('career');
    return;
  }
  closePanel();
  sfx.play('talk');
  setScene(target);
  const arrivalNotes: Record<SceneId, string> = {
    floor: '🏢 已抵達 42F 台北信義交易室！',
    rooftop: '🌬️ 已抵達 43F 信義頂樓天台，吹吹風冷靜一下！',
    taipei: '🏮 已抵達 1F 台北信義街頭夜市商圈！',
    er: '🚑 已抵達 1F 台北信義區急診室（爆倉外傷／腦震盪特別門診）！',
    yacht: '🛥️ 已登上大稻埕私人遊艇 VIP 甲板！',
    park: '📦 已抵達大安森林公園紙箱區（長椅 #4）！',
    mansion: '🏯 歡迎屋主回家！您已抵達《信義區旋轉豪宅》超跑天空客廳！',
  };
  toast(arrivalNotes[target]);
}

function buildStatementData(account: Snapshot) {
  const rank = getCareerRank(careerSave);
  const standings = activeLeague().standings(account, liveMarks);
  const playerRow = standings.find(r => r.id === 'player');
  const buffettRow = standings.find(r => r.id === 'buffett');
  const qingliuRow = standings.find(r => r.id === 'qingliu');
  const returnPct = playerRow?.returnPercent ?? (account.startingCash > 0 ? (account.pnl / account.startingCash) * 100 : 0);
  const roast = evaluateShiftRoast(account, stats);
  const modeDesc = mode === 'scenario' && scenarioRunner
    ? scenarioRunner.scenario.title
    : mode === 'practice' ? '模擬練習盤' : '即時行情盤';
  return {
    playerName: careerSave.playerName || '華西街操盤手',
    rankTitle: rank.title,
    day: careerSave.day,
    market: activeMarket,
    modeLabel: modeDesc,
    returnPct,
    pnlDisplay: signed(account.pnl),
    badge: roast.badge,
    title: roast.title,
    comment: roast.comment,
    statsLine: roast.statsLine,
    buffettGapPct: buffettRow ? returnPct - buffettRow.returnPercent : null,
    qingliuGapPct: qingliuRow ? returnPct - qingliuRow.returnPercent : null,
    hospitalVisitsCount: careerSave.hospitalVisitsCount ?? 0,
    usedLoan: stats.usedLoan || account.loanCount > 0,
  };
}

async function uploadCurrentScoreToLeaderboard(account: Snapshot, openAfter = false) {
  const data = buildStatementData(account);
  const pnlTwd = Math.round(activeMarket === 'us' ? account.pnl * 32 : account.pnl);
  try {
    const res = await fetch('/api/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerName: data.playerName,
        rankTitle: data.rankTitle,
        market: data.market,
        modeLabel: data.modeLabel,
        returnPct: data.returnPct,
        pnlTwd,
        totalNetProfitTwd: careerSave.totalNetProfitTwd,
        hospitalVisitsCount: data.hospitalVisitsCount,
        badge: data.badge,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      toast(`❌ 上傳失敗：${json.reason || '伺服器忙碌中'}`);
      return;
    }
    cachedLeaderboard = { heroes: json.heroes, leeks: json.leeks, hospital: json.hospital };
    sfx.play('pop');
    toast(`🌐 【${data.playerName}】戰績已同步至全球華西街英雄榜！`);
    if (openAfter) openPanel('leaderboard');
    else if (panel === 'leaderboard') renderLeaderboard(true);
  } catch {
    toast('❌ 無法連線至 /api/leaderboard，請確認伺服器狀態');
  }
}

function renderLoan() {
  content.replaceChildren();
  const isTw = activeMarket === 'tw';
  const principal = isTw ? 300_000 : 10_000;
  const interest = Math.round(principal * 0.08);
  const repay = principal + interest;
  const curLabel = (n: number) => isTw ? `NT$${n.toLocaleString()}` : `US$${n.toLocaleString()}`;
  const account = current();

  const box = node('div', '', 'loan-box');
  box.append(
    node('h3', '🦈 地下錢莊老王：『少年仔，我知道你還想凹單！』'),
    node('p', `老王可立即匯入本金 ${curLabel(principal)} 進入你的可用現金，讓你繼續攤平或重押翻身！`),
    node('p', `⚠️ 借款條件：立即計入 8% 高利貸利息（${curLabel(interest)}），本輪須連本帶利還足 ${curLabel(repay)} 才算回本。若收班結算仍是負報酬，將觸發【🧋 信義手搖飲店打工還債生】特別結局！`),
  );
  if (account && account.loanCount > 0) {
    box.append(node('p', `📋 本輪已借款 ${account.loanCount} 次，待還總額：${curLabel(account.loanPrincipal)}`));
  }
  content.append(box);

  const buttons = node('div', '', 'dialog-actions');
  buttons.append(
    action('先不借，靠自己凹回來', closePanel),
    action(`🤝 簽下本票！借 ${curLabel(principal)} (+8%利息)`, () => {
      if (mode === 'live' && activeMarket === 'us') {
        toast('⚠️ Massive 授權專線僅供真實行情測驗，請切回即時或模擬盤使用信貸週轉！');
        return;
      }
      const res = activeEngine().borrowLoan(principal, 0.08);
      if (!res.ok) {
        toast(res.reason || '借款失敗');
        return;
      }
      stats.usedLoan = true;
      sfx.play('coin');
      spawnFx(`🦈 老王匯入 ${curLabel(principal)}！`);
      toast(`🦈 老王已撥款 ${curLabel(principal)}（含 8% 利息共需還 ${curLabel(repay)}）！祝你翻身上岸！`);
      closePanel();
      render();
    }, true),
  );
  content.append(buttons);
}

function renderStatement() {
  content.replaceChildren();
  const account = current();
  if (!account) {
    content.append(node('p', '目前沒有帳戶結算資料，請先進入交易室操作一筆再生成對帳單。', 'empty'));
    return;
  }
  const wrap = node('div', '', 'statement-wrap');
  const nickRow = node('div', '', 'nick-row');
  const nickLabel = document.createElement('label');
  nickLabel.textContent = '🪪 署名暱稱：';
  const nickInput = document.createElement('input');
  nickInput.type = 'text';
  nickInput.maxLength = 18;
  nickInput.value = careerSave.playerName;

  const previewHost = node('div', '', '');
  let currentCanvas = renderStatementCard(buildStatementData(account));
  currentCanvas.className = 'statement-canvas';
  previewHost.replaceChildren(currentCanvas);

  const redrawBtn = action('套用暱稱重繪', () => {
    const nextName = nickInput.value.trim().slice(0, 18) || '華西街操盤手';
    careerSave = { ...careerSave, playerName: nextName };
    saveCareer(careerSave);
    currentCanvas = renderStatementCard(buildStatementData(account));
    currentCanvas.className = 'statement-canvas';
    previewHost.replaceChildren(currentCanvas);
    toast(`✅ 已重繪【${nextName}】的專屬對帳單梗圖！`);
  });
  nickRow.append(nickLabel, nickInput, redrawBtn);
  wrap.append(nickRow, previewHost);

  const actions = node('div', '', 'dialog-actions');
  actions.append(
    action('⬇️ 下載 PNG 梗圖', () => {
      downloadCanvasPng(currentCanvas, `huaxi-statement-day${careerSave.day}.png`);
      toast('🖼️ 已下載華西街官方結算對帳單 PNG！');
    }, true),
    action('📋 複製圖片', async () => {
      try {
        const ok = await copyCanvasToClipboard(currentCanvas);
        toast(ok ? '📋 已複製對帳單圖片到剪貼簿，快貼給戰友笑一波！' : '⚠️ 瀏覽器不支援直接複製圖片，請改用「下載 PNG」按鈕。');
      } catch {
        toast('⚠️ 複製圖片失敗，請改用「下載 PNG」按鈕。');
      }
    }),
    action('🌐 上傳到全球英雄榜', () => { void uploadCurrentScoreToLeaderboard(account, true); }),
    action('返回', () => openPanel(account.settled ? 'summary' : 'book')),
  );
  wrap.append(actions);
  content.append(wrap);
}

function renderLeaderboard(skipFetch = false) {
  content.replaceChildren();
  const wrap = node('div', '', 'world-map-wrap');
  const nickRow = node('div', '', 'nick-row');
  const nickLabel = document.createElement('label');
  nickLabel.textContent = '🪪 我的上榜暱稱：';
  const nickInput = document.createElement('input');
  nickInput.type = 'text';
  nickInput.maxLength = 18;
  nickInput.value = careerSave.playerName;
  const uploadBtn = action('🚀 上傳目前戰績上榜', () => {
    const nextName = nickInput.value.trim().slice(0, 18) || '華西街操盤手';
    careerSave = { ...careerSave, playerName: nextName };
    saveCareer(careerSave);
    const acc = current();
    if (!acc) { toast('尚無可上傳的帳戶資料'); return; }
    void uploadCurrentScoreToLeaderboard(acc, false);
  }, true);
  nickRow.append(nickLabel, nickInput, uploadBtn);
  wrap.append(nickRow);

  const tabs = node('div', '', 'chart-toggle');
  const tabDefs: ['heroes' | 'leeks' | 'hospital', string][] = [
    ['heroes', '🏆 總財富英雄榜'],
    ['leeks', '🥬 單日最慘大韭菜'],
    ['hospital', '🚑 急診室常客榜'],
  ];
  for (const [id, label] of tabDefs) {
    const b = action(label, () => { leaderboardTab = id; renderLeaderboard(true); });
    b.classList.toggle('chosen', leaderboardTab === id);
    tabs.append(b);
  }
  wrap.append(tabs);

  const list = node('div', '', 'lb-list');
  if (!cachedLeaderboard && !skipFetch && !leaderboardLoading) {
    leaderboardLoading = true;
    list.append(node('p', '正在同步全球華西街戰況榜單…', 'empty'));
    fetch('/api/leaderboard')
      .then(r => r.json())
      .then(json => {
        cachedLeaderboard = {
          heroes: Array.isArray(json.heroes) ? json.heroes : [],
          leeks: Array.isArray(json.leeks) ? json.leeks : [],
          hospital: Array.isArray(json.hospital) ? json.hospital : [],
        };
      })
      .catch(() => { cachedLeaderboard = { heroes: [], leeks: [], hospital: [] }; })
      .finally(() => {
        leaderboardLoading = false;
        if (panel === 'leaderboard') renderLeaderboard(true);
      });
  } else {
    const rows = cachedLeaderboard?.[leaderboardTab] ?? [];
    if (!rows.length) {
      list.append(node('p', '目前榜單尚無紀錄，快點擊上方「上傳目前戰績」搶下第一名！', 'empty'));
    } else {
      rows.forEach((row, idx) => {
        const el = node('div', '', `lb-row${row.playerName === careerSave.playerName ? ' is-me' : ''}`);
        const left = node('div', '', 'lb-left');
        left.append(
          node('strong', `#${idx + 1} ${row.playerName} · ${row.badge}`),
          node('small', `${row.rankTitle} · ${row.market === 'tw' ? '🇹🇼台股' : '🇺🇸美股'} ${row.modeLabel} · 🚑急診 ${row.hospitalVisitsCount} 次`),
        );
        const right = node('div', '', 'lb-right');
        const mainVal = leaderboardTab === 'heroes'
          ? `NT$${row.totalNetProfitTwd.toLocaleString()}`
          : leaderboardTab === 'hospital'
            ? `🚑 ${row.hospitalVisitsCount} 次`
            : `${row.returnPct >= 0 ? '+' : ''}${row.returnPct.toFixed(2)}%`;
        const cls = leaderboardTab === 'heroes'
          ? (row.totalNetProfitTwd >= 0 ? 'up' : 'down')
          : (row.returnPct >= 0 ? 'up' : 'down');
        right.append(
          node('strong', mainVal, cls),
          node('small', `單輪 ${row.returnPct >= 0 ? '+' : ''}${row.returnPct.toFixed(2)}% (NT$${row.pnlTwd.toLocaleString()})`),
        );
        el.append(left, right);
        list.append(el);
      });
    }
  }
  wrap.append(list);

  const actions = node('div', '', 'dialog-actions');
  actions.append(
    action('🔄 重新整理榜單', () => { cachedLeaderboard = null; renderLeaderboard(false); }),
    action('關閉', closePanel, true),
  );
  wrap.append(actions);
  content.append(wrap);
}

function renderMap() {
  content.replaceChildren();
  const wrap = node('div', '', 'world-map-wrap');

  const blueprint = node('div', '', 'map-blueprint');
  const bpHead = node('div', '', 'map-blueprint-head');
  bpHead.append(
    node('span', `📍 目前位置：${sceneMeta[activeScene].title}`),
    node('span', `按 M 隨時開關地圖 ｜ 急診送醫紀錄：${careerSave.hospitalVisitsCount ?? 0} 次`),
  );

  const yachtUnlocked = isSceneUnlocked(careerSave, 'yacht');
  const mansionUnlocked = isSceneUnlocked(careerSave, 'mansion');

  const makePill = (sceneId: SceneId, title: string, sub: string) => {
    const unlocked = isSceneUnlocked(careerSave, sceneId);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `map-pill${activeScene === sceneId ? ' is-current' : ''}${unlocked ? '' : ' is-locked'}`;
    b.append(node('span', title), node('small', activeScene === sceneId ? '📍 目前位置' : sub));
    b.onclick = () => travelFromMap(sceneId);
    return b;
  };

  const schematic = node('div', '', 'map-schematic');
  const leftCol = node('div', '', 'map-col');
  leftCol.append(
    makePill('mansion', '🏯 信義區旋轉豪宅', mansionUnlocked ? '🔑 已置產莊園主' : '🔒 NT$25萬解鎖'),
    node('div', '── 淡水河碼頭 ──', 'map-connector'),
    makePill('yacht', '🛥️ 大稻埕遊艇', yachtUnlocked ? '🔑 VIP 已解鎖' : '🔒 NT$12萬解鎖'),
  );

  const centerCol = node('div', '', 'map-col');
  centerCol.append(
    makePill('rooftop', '🌬️ 43F 信義頂樓天台', '逃生梯 ↕'),
    node('div', '↕ 逃生樓梯', 'map-connector'),
    makePill('floor', '🏢 42F 台北信義交易室', '主戰場'),
    node('div', '↕ 高速電梯 ／ 救護擔架', 'map-connector'),
    makePill('taipei', '🏮 1F 信義街頭夜市', isHolidayOpen() ? '開放中' : '休假開放'),
    makePill('er', '🚑 1F 信義區急診室', '24H 急診'),
  );

  const rightCol = node('div', '', 'map-col');
  rightCol.append(
    node('div', '── 捷運信義線 ──', 'map-connector'),
    makePill('park', '📦 大安森林公園', '免費紙箱'),
  );

  schematic.append(leftCol, centerCol, rightCol);
  blueprint.append(bpHead, schematic);
  wrap.append(blueprint);

  const zones: Array<{
    id: SceneId;
    title: string;
    floorTag: string;
    desc: string;
    npcs: string;
  }> = [
    {
      id: 'floor',
      title: '🏢 台北信義交易室',
      floorTag: '信義金融大樓 42F',
      desc: '9 螢幕主力看盤桌、台美股行情巨幕、哲哲財經新聞台、金牛祭壇與防暴武器架。',
      npcs: 'NPC：Kevin・阿哲・阿姨・阿凱・巴逆逆・清流君・巴菲特',
    },
    {
      id: 'er',
      title: '🚑 台北信義區急診室',
      floorTag: '信義醫療中心 1F',
      desc: '散戶暴動圍毆倒地後的急救站！設有急診病床、K 線心電圖機、高單位點滴架與職災批價櫃檯。',
      npcs: 'NPC：急診主治 陳醫師（專治爆倉腦震盪）',
    },
    {
      id: 'rooftop',
      title: '🌬️ 信義頂樓天台',
      floorTag: '信義金融大樓 43F',
      desc: '俯瞰台北 101 夜景的冷靜專區，可對著夜空大喊「還我本金」抒發虧損壓力。',
      npcs: 'NPC：1200 梯山頂吹風前輩',
    },
    {
      id: 'taipei',
      title: '🏮 台北信義街頭夜市',
      floorTag: '信義商圈 1F',
      desc: '休市放假開放外出！46 公尺雙排小吃遊戲攤位、滿滿逛街遊客、全家哭哭吉伊卡哇，還可租借 YouBike 2.0 騎車賞 101 夜景！',
      npcs: 'NPC：夜市遊客群・攤販老闆・逛街阿哲・收租林阿姨・吉伊卡哇',
    },
    {
      id: 'yacht',
      title: '🛥️ 大稻埕私人遊艇',
      floorTag: yachtUnlocked ? '🔑 VIP 已解鎖' : '🔒 需解鎖 (NT$120,000)',
      desc: yachtUnlocked
        ? '已取得大稻埕私人遊艇會籍！在淡水河甲板開香檳噴發，享受風控主管親自彎腰遞毛巾。'
        : '高階玩家專屬淡水河 VIP 甲板！須先於「🏪 生涯商店」購買《大稻埕私人遊艇會籍》後方可登船。',
      npcs: 'NPC：狗腿模式 Kevin',
    },
    {
      id: 'mansion',
      title: '🏯 信義區旋轉豪宅',
      floorTag: mansionUnlocked ? '🔑 已置產莊園主' : '🔒 需解鎖 (NT$250,000)',
      desc: mansionUnlocked
        ? '陶朱隱園概念旋轉天空客廳！內設超跑專屬電梯與 360° 旋轉展台、Dom Pérignon 香檳吧與私人管家。'
        : '頂級傳奇大鱷專屬私人空中豪宅！須先於「🏪 生涯商店」購買《信義區旋轉豪宅權狀》後方可進入。',
      npcs: 'NPC：私人管家 Sebastian（可搭超跑電梯回 42F）',
    },
    {
      id: 'park',
      title: '📦 大安森林公園紙箱區',
      floorTag: '大安區長椅 #4',
      desc: '大賠爆倉後的溫馨避風港，提供雙層顯卡厚紙箱試躺，隨時可搭捷運回 42F 東山再起。',
      npcs: 'NPC：關心你的掃地林阿姨',
    },
  ];

  const grid = node('div', '', 'map-grid');
  for (const z of zones) {
    const isHere = activeScene === z.id;
    const isUnlocked = isSceneUnlocked(careerSave, z.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `map-node${isHere ? ' is-current' : ''}${!isUnlocked ? ' is-locked' : ''}${z.id === 'er' ? ' is-er' : ''}${z.id === 'mansion' ? ' is-mansion' : ''}`;
    const top = node('div', '', 'map-node-top');
    top.append(
      node('strong', z.title),
      node('span', isHere ? '📍 目前位置' : z.floorTag, `map-tag${isHere ? ' here' : !isUnlocked ? ' locked' : z.id === 'er' ? ' er' : z.id === 'mansion' ? ' gold' : ''}`),
    );
    const foot = node('div', '', 'map-node-foot');
    foot.append(
      node('span', z.npcs),
      node('span', isHere ? '✔ 已在此處' : !isUnlocked ? '🔒 前往商店解鎖 →' : '點擊前往 →'),
    );
    card.append(top, node('p', z.desc), foot);
    card.onclick = () => travelFromMap(z.id);
    grid.append(card);
  }
  wrap.append(grid);

  const actions = node('div', '', 'dialog-actions');
  actions.append(action('關閉地圖 (M)', closePanel, true));
  wrap.append(actions);
  content.append(wrap);
}

function openPanel(next: Panel) {
  cancelPhoneDraw();
  mobileJoystick?.reset();
  room?.setEnabled(false);
  if (document.pointerLockElement) document.exitPointerLock();
  panel = next; content.replaceChildren();
  const [eyebrowText, titleText] = next === 'wall'
    ? ['MARKET MONITOR', activeMarket === 'tw' ? '台股行情巨幕' : '美股 11 大產業板塊巨幕（各前五大權值股）']
    : headings[next];
  get('dialog-eyebrow').textContent = eyebrowText;
  get('dialog-title').textContent = titleText;
  if (!dialog.open) dialog.showModal();
  if (next === 'menu') renderMenu();
  if (next === 'career') renderCareer();
  if (next === 'tutorial') renderTutorial();
  if (next === 'map') renderMap();
  if (next === 'terminal') setupTerminal();
  if (next === 'book' || next === 'summary') renderBook();
  if (next === 'fortune') renderFortune();
  if (next === 'wall') renderWall();
  if (next === 'news') renderNews();
  if (next === 'pk') renderPkLeaderboard();
  if (next === 'loan') renderLoan();
  if (next === 'statement') renderStatement();
  if (next === 'leaderboard') renderLeaderboard();
  if (next === 'outing') {
    const sess = activeSession();
    content.append(
      node('p', `目前正處於【${sess.label}】真實交易時段，大樓外出電梯門禁管制中——休市放假時才會自動開放下樓逛台北街頭！想現在切換到「休市放假體驗」並搭電梯出大樓嗎？`, 'dialog-copy'),
    );
    const buttons = node('div', '', 'dialog-actions');
    buttons.append(
      action('繼續留守看盤', closePanel),
      action('🏖️ 切換休假模式並逛台北', () => {
        switchMode('holiday');
        setScene('taipei');
        toast('🏖️ 已切換至休市放假模式！歡迎來到台北信義街頭夜市！');
      }, true),
    );
    content.append(buttons);
  }
  if (next === 'finish') {
    content.append(node('p','以最近一筆有效報價計算持股市值，並取消尚未成交的委託。你可以在結算後回顧每筆交易並領取 HR 評價。','dialog-copy'));
    const buttons = node('div','','dialog-actions');
    buttons.append(action('繼續交易',closePanel),action('確認收班',()=>{
      if (mode !== 'live' || activeMarket !== 'us') { activeEngine().settle(); openPanel('summary'); render(); }
      else if (client.finish()) { requestedFinish = true; toast('已送出結算要求'); }
      else toast('請等待即時連線恢復');
    },true)); content.append(buttons);
  }
  if (next === 'help') {
    content.innerHTML = `<ol class="guide-list"><li>點擊畫面進入第一人稱視角。WASD 移動、滑鼠轉頭、按 <strong>P</strong> 掏出手機原地下單、按 <strong>M</strong> 開啟「信義區立體導覽地圖」、按 F 全螢幕、按 Tab 開關帳本、按 Shift 查看 PK 戰績榜。</li><li>支援「🇺🇸 美股 USD（市值前 3,000＋16 檔 ETF）」與「🇹🇼 台股 TWD（上市／上櫃／台股ETF，紅漲綠跌）」雙市場切換！</li><li>若場上任一位操盤手單輪績效跌至 ${RAID_TRIGGER_RETURN_PCT}%，憤怒散戶將衝進交易室！按 1 裝備手槍、按 2 拿西瓜刀反擊；若護盾 HP 被打到歸零，將被抬進「🚑 信義區急診室」、強制市價平倉並扣除 NT$30,000 醫藥維修費！</li><li>休市放假時後方電梯解鎖，可下樓逛台北夜市喝珍奶、吃雞排、玩夾娃娃機！</li></ol>`;
  }
  if (next === 'mode') { showModes(); void refreshStatus(); }
}

function triggerCoinFlip() {
  stats.coinFlips += 1;
  sfx.play('coin');
  room?.triggerPropAnim('coin');
  const outcome = flipDestinyCoin();
  const account = current();
  if (showingCloses()) {
    const note = outcome === 'edge'
      ? '🪙 奇蹟！硬幣竟然直立在桌縫！可惜今天休市放假，不用自己收班了！'
      : `🪙 硬幣擲出${outcome === 'heads' ? '正面（看漲）' : '反面（看跌）'} — 目前美股休市放假中，開盤時再讓硬幣幫你下單！`;
    spawnFx(outcome === 'edge' ? '🪙 硬幣直立！' : outcome === 'heads' ? '🪙 正面：看漲' : '🪙 反面：看跌');
    toast(note);
    render();
    return;
  }

  if (outcome === 'edge') {
    spawnFx('🪙 硬幣直立！天意收班！');
    toast('🪙 奇蹟！硬幣直立在桌縫！天意叫你立刻收班下班！');
    if ((mode === 'auto' || mode === 'practice') && !activeEngine().snapshot().settled) {
      activeEngine().settle();
      openPanel('summary');
    }
    render();
    return;
  }

  const block = tradeBlock(account);
  if (block) {
    toast('🪙 硬幣已擲出，但目前無法下單：' + block);
    render();
    return;
  }

  const qtyInput = document.getElementById('quantity') as HTMLInputElement | null;
  const qty = qtyInput && Number.isSafeInteger(qtyInput.valueAsNumber) && qtyInput.valueAsNumber >= 1
    ? qtyInput.valueAsNumber
    : 1;

  if (outcome === 'heads') {
    if (submitOrder(stock, 'buy', qty)) {
      spawnFx(`🪙 牛頭正面！買 ${qty} 股 ${stock}`);
      toast(`🪙 硬幣正面（牛頭）：老天爺替你送出買進 ${qty} 股 ${stock}！`);
    }
  } else {
    const held = account?.positions[stock] ?? 0;
    if (held < 1) {
      spawnFx(`🪙 反面但沒持有 ${stock}，逃過一劫`);
      toast(`🪙 硬幣反面叫你賣出 ${stock}，但你手上一股都沒有，逃過一劫！`);
    } else {
      const sellQty = Math.min(qty, held);
      if (submitOrder(stock, 'sell', sellQty)) {
        spawnFx(`🪙 反面！賣 ${sellQty} 股 ${stock}`);
        toast(`🪙 硬幣反面：天意叫你賣出 ${sellQty} 股 ${stock}！`);
      }
    }
  }
  render();
  window.setTimeout(render, 700);
}

function triggerPanic() {
  if (!stats.panicArmed) {
    stats.panicArmed = true;
    sfx.play('talk');
    spawnFx('⚠️ PANIC 保護蓋已掀開！');
    toast('⚠️ PANIC 防誤觸保護蓋已掀開！再按一次將全倉市價倒光！');
    render();
    return;
  }
  stats.panicArmed = false;
  stats.panicPresses += 1;
  panicAlarmUntil = Date.now() + 3500;
  sfx.play('panic');
  room?.triggerPropAnim('panic');
  if (showingCloses()) {
    spawnFx('🚨 警報測試！（休市無交易）');
    toast('🚨 警報測試成功！（目前為休市放假，無法賣出持股）');
    render();
    return;
  }
  const account = current();
  if (!account || account.settled) {
    toast('🚨 本輪已結束，沒有持股可以恐慌性倒貨！');
    render();
    return;
  }
  const held = heldSymbols(account);
  if (!held.length) {
    spawnFx('🚨 一股都沒有在慌什麼？');
    toast('🚨 Kevin：「你手上一股都沒有是在恐慌什麼啦？！」');
    render();
    return;
  }
  let submitted = 0;
  for (const sym of held) {
    const qty = account.positions[sym] ?? 0;
    if (!qty) continue;
    ensureAutoSeededSymbol(sym);
    const order = { id: crypto.randomUUID(), symbol: sym, side: (qty > 0 ? 'sell' : 'buy') as Side, quantity: Math.abs(qty) };
    if (mode === 'live' && activeMarket === 'us') {
      if (client.submit(order)) { pendingLiveId = order.id; submitted += 1; }
    } else {
      activeEngine().submit(order);
      scheduleAutoFillTick(sym);
      submitted += 1;
    }
    latestOrder = order.id;
  }
  spawnFx(submitted ? '🚨 全倉市價倒貨！！' : '🚨 市場暫停，清倉失敗');
  toast(submitted ? '🚨 PANIC 啟動！已送出全倉市價清倉委託！' : '🚨 目前市場條件無法送出清倉委託！');
  render();
  window.setTimeout(render, 700);
}

function handleInteract(id: InteractId) {
  switch (id) {
    case 'terminal':
      openPanel('terminal');
      return;
    case 'market-board': openPanel('wall'); return;
    case 'pit-chatter': {
      const pitLines = [
        '⚡ 高頻組阿豪：「NVDA 突破前高！五檔買盤全吃，市價追進 500 股！」',
        '📞 外資組 Jessica：「倫敦盤口剛掃了兩萬張，快把台積電 ADR 價差鎖住！」',
        '📊 期權周姐：「週選末日 Call 翻五倍啦！今晚信義區宵夜全包！」',
        '💀 期貨大衛：「夜盤瞬間跳空 300 點……誰快幫我把網路線拔掉！」',
        '🚀 少年股神小宇：「開盤五分鐘當沖收工！頭頂 360° 報價環整圈都綠油油太香啦！」',
        '🛸 場內喊單強哥：「全體抬頭看 360° 環狀報價塔！半導體成交量正在爆量噴出！」',
      ];
      const line = pitLines[Math.floor(Math.random() * pitLines.length)]!;
      sfx.play('talk');
      spawnFx('👨‍💻 交易大廳盤中熱議！');
      setWhisper(line, 7500);
      toast(line);
      return;
    }
    case 'woodfish': {
      const bonus = careerSave.upgrades.includes('gold_woodfish') ? 2 : 1;
      stats.woodfishHits += bonus;
      sfx.play('woodfish');
      room?.triggerPropAnim('woodfish');
      spawnFx(`🪵 功德 +${bonus}（累積 ${stats.woodfishHits}）· 主力手下留情`);
      render();
      return;
    }
    case 'coffee':
    case 'espresso': {
      const now = Date.now();
      stats.coffees += 1;
      caffeineStacks += 1;
      stats.caffeineUntil = now + 22_000;
      sfx.play('coffee');
      const hasPro = careerSave.upgrades.includes('espresso_pro');
      const cooldownLeftSec = Math.ceil((lastCoffeeHealAt + 10_000 - now) / 1000);
      let healed: number | undefined;
      if (now - lastCoffeeHealAt >= 10_000) {
        lastCoffeeHealAt = now;
        healed = room?.healPlayer(hasPro ? 100 : 25);
      }
      const prefix = id === 'espresso' ? '☕ 拍爆故障咖啡機！' : '☕ 一口悶掉濃縮！';
      const msg = healed !== undefined
        ? (hasPro
            ? `${prefix}頂級義式咖啡機發威，護盾 HP 已回滿 (${healed}/100)！`
            : `${prefix}回復 +25 護盾（目前 HP ${healed}/100，回血冷卻 10 秒）`)
        : `${prefix}移速提升 x${caffeineStacks}（護盾回血冷卻剩 ${Math.max(1, cooldownLeftSec)} 秒）`;
      spawnFx(healed !== undefined ? (hasPro ? '☕ 回血補滿 HP 100！' : `☕ 護盾回血 → HP ${healed}`) : `⚡ 咖啡加速 x${caffeineStacks}`);
      toast(msg);
      render();
      return;
    }
    case 'coin':
      triggerCoinFlip();
      return;
    case 'panic':
      triggerPanic();
      return;
    case 'altar':
      stats.prayers += 1;
      sfx.play('bell');
      openPanel('fortune');
      render();
      return;
    case 'shredder':
      stats.shredded += 1;
      sfx.play('paper');
      spawnFx(`📄 碎掉《停損守則》第 ${stats.shredded} 頁 · 膽量 +100%`);
      toast(`📄 哢哢哢！已把《風險控管守則》第 ${stats.shredded} 頁送進碎紙機！`);
      render();
      return;
    case 'tv-news':
      sfx.play('news');
      openPanel('news');
      return;
    case 'meme-gamble':
      newsSlide = 1;
      sfx.play('news');
      openPanel('news');
      return;
    case 'meme-loss':
      newsSlide = 2;
      sfx.play('news');
      openPanel('news');
      return;
    case 'meme-money':
      newsSlide = 3;
      sfx.play('news');
      openPanel('news');
      return;
    case 'weapon-rack':
      equipWeapon(equippedWeapon === 'pistol' ? 'knife' : 'pistol');
      return;
    case 'rooftop-door': {
      const pnl = current()?.pnl ?? 0;
      sfx.play('talk');
      setScene('rooftop');
      toast(
        pnl < 0
          ? '🟢 已進入 43F VIP 冷靜天台，看著台北 101 吹吹風再回座位吧。'
          : '🌬️ 保全廣播：「帳戶還沒賠錢就跑來天台吹風？當心被記薪水小偷！」',
      );
      return;
    }
    case 'taipei-door':
      if (isHolidayOpen()) {
        sfx.play('bell');
        setScene('taipei');
        toast('🏖️ 美股休市放假囉！歡迎來到台北信義街頭夜市商圈！');
      } else {
        sfx.play('talk');
        openPanel('outing');
      }
      return;
    case 'floor-door': {
      const fromEr = activeScene === 'er';
      sfx.play('talk');
      setScene('floor');
      toast(fromEr ? '🚕 已辦理出院，搭計程車返回 42F 台北信義交易室雪恥！' : '🏢 已搭電梯返回 42F 台北信義交易室！');
      return;
    }
    case 'shout':
      sfx.play('shout');
      spawnFx('📢 「還——我——本——金——！！」');
      toast('🏙️ 台北 101 方向傳來回音：「不——可——能——（明天記得設停損）」');
      return;
    case 'boba':
      if (!chargeNightMarket(NIGHT_MARKET_PRICES.boba, '全糖珍奶大冰奶')) return;
      stats.bobaDrinks += 1;
      caffeineStacks += 1;
      stats.caffeineUntil = Date.now() + 25_000;
      sfx.play('coffee');
      spawnFx(`🧋 全糖珍奶 (-NT$${NIGHT_MARKET_PRICES.boba}) · 移速爆衝！`);
      toast(`🧋 付現 NT$${NIGHT_MARKET_PRICES.boba} 買全糖珍奶大冰奶！喝完雙腳與心情同時起飛！`);
      render();
      return;
    case 'chicken':
      if (!chargeNightMarket(NIGHT_MARKET_PRICES.chicken, '比臉大脆皮雞排')) return;
      room?.healPlayer(15);
      sfx.play('coffee');
      spawnFx(`🐔 脆皮雞排 (-NT$${NIGHT_MARKET_PRICES.chicken}) · HP +15`);
      toast(`🐔 付現 NT$${NIGHT_MARKET_PRICES.chicken}！老闆：「帥哥切不切？小辣齁！熱騰騰比臉大雞排拿好！」`);
      render();
      return;
    case 'stinky-tofu':
      if (!chargeNightMarket(NIGHT_MARKET_PRICES.stinkyTofu, '深坑脆皮臭豆腐')) return;
      stats.woodfishHits += 1;
      room?.healPlayer(20);
      spawnFx(`🧄 臭豆腐 (-NT$${NIGHT_MARKET_PRICES.stinkyTofu}) · HP +20`);
      toast(`🧄 付現 NT$${NIGHT_MARKET_PRICES.stinkyTofu} 大啖深坑脆皮臭豆腐！外酥內嫩泡菜塞滿，功德 +1、HP +20！`);
      render();
      return;
    case 'oyster-omelet':
      if (!chargeNightMarket(NIGHT_MARKET_PRICES.oysterOmelet, '古早味蚵仔煎')) return;
      room?.healPlayer(20);
      spawnFx(`🦪 蚵仔煎 (-NT$${NIGHT_MARKET_PRICES.oysterOmelet}) · HP +20`);
      toast(`🦪 付現 NT$${NIGHT_MARKET_PRICES.oysterOmelet}！滿滿東石鮮蚵淋上甜辣醬，鐵板滋滋作響太治癒啦！`);
      render();
      return;
    case 'pepper-bun':
      if (!chargeNightMarket(NIGHT_MARKET_PRICES.pepperBun, '饒河窯烤胡椒餅')) return;
      caffeineStacks += 1;
      stats.caffeineUntil = Date.now() + 20_000;
      spawnFx(`🔥 窯烤胡椒餅 (-NT$${NIGHT_MARKET_PRICES.pepperBun}) · 移速提升`);
      toast(`🔥 付現 NT$${NIGHT_MARKET_PRICES.pepperBun} 咬下剛出窯的爆汁胡椒餅，小心燙口！體力與移速上升！`);
      render();
      return;
    case 'bubble-waffle':
      if (!chargeNightMarket(NIGHT_MARKET_PRICES.bubbleWaffle, '脆皮爆漿雞蛋糕')) return;
      stats.woodfishHits += 1;
      spawnFx(`🧇 爆漿雞蛋糕 (-NT$${NIGHT_MARKET_PRICES.bubbleWaffle}) · 功德 +1`);
      toast(`🧇 付現 NT$${NIGHT_MARKET_PRICES.bubbleWaffle} 買了熱呼呼起司卡士達雞蛋糕，甜甜心情功德 +1！`);
      render();
      return;
    case 'ring-toss': {
      if (!chargeNightMarket(NIGHT_MARKET_PRICES.ringToss, '夜市套圈圈')) return;
      const result = drawNightMarketGame('ring-toss');
      stats.woodfishHits += result.meritBonus;
      if (result.rewardTwd > 0) {
        creditWallet(result.rewardTwd);
        sfx.play('bell');
      }
      spawnFx(result.rewardTwd > 0 ? `${result.title} (+NT$${result.rewardTwd})` : result.title);
      toast(`🎯 花費 NT$${NIGHT_MARKET_PRICES.ringToss} 挑戰套圈圈 → ${result.title} ${result.message}`);
      render();
      return;
    }
    case 'balloon-darts': {
      if (!chargeNightMarket(NIGHT_MARKET_PRICES.balloonDarts, '夜市射氣球')) return;
      const result = drawNightMarketGame('balloon-darts');
      stats.woodfishHits += result.meritBonus;
      if (result.rewardTwd > 0) {
        creditWallet(result.rewardTwd);
        sfx.play('bell');
      }
      spawnFx(result.rewardTwd > 0 ? `${result.title} (+NT$${result.rewardTwd})` : result.title);
      toast(`🎈 花費 NT$${NIGHT_MARKET_PRICES.balloonDarts} 射氣球 → ${result.title} ${result.message}`);
      render();
      return;
    }
    case 'claw': {
      if (!chargeNightMarket(NIGHT_MARKET_PRICES.claw, '10元保夾娃娃機')) return;
      stats.clawPlays += 1;
      sfx.play('coin');
      room?.triggerPropAnim('claw');
      const prize = drawClawPrize();
      if (prize.kind === 'bull') creditWallet(80);
      spawnFx(prize.kind === 'bull' ? `${prize.title} (+NT$80)` : `${prize.title} (-NT$${NIGHT_MARKET_PRICES.claw})`);
      toast(`🕹️ 投幣 NT$${NIGHT_MARKET_PRICES.claw} → ${prize.title} ${prize.message}${prize.kind === 'bull' ? '（額外變現獎金 +NT$80！）' : ''}`);
      render();
      return;
    }
    case 'scooter':
      sfx.play('shout');
      spawnFx('🛵 叭叭！借過買永和豆漿！');
      toast('🛵 你按了一聲台灣機車喇叭！旁邊 YouBike 站也可以租車逛整條夜市喔！');
      return;
    case 'ubike-dock': {
      const curBike = room?.getBikeState() ?? bikeState;
      if (curBike.riding) {
        room?.dismountBike(true);
        sfx.play('bell');
        spawnFx('🚲 已歸還 YouBike 2.0 至站點');
        toast('🚲 嗶一聲！已把 YouBike 2.0 順利推入停車柱歸還！');
        render();
      } else {
        toggleOrRentYouBike();
      }
      return;
    }
    case 'ubike-parked':
      room?.mountBike();
      sfx.play('bike-bell');
      spawnFx('🚲 騎上路邊 YouBike 2.0！');
      toast('🚲 重新騎上路邊停好的 YouBike 2.0！W 加速、A/D 轉向、Space 車鈴、Q 下車！');
      render();
      return;
    case 'tourist-chat': {
      const line = NIGHT_MARKET_TOURIST_LINES[Math.floor(Math.random() * NIGHT_MARKET_TOURIST_LINES.length)]!;
      sfx.play('talk');
      setWhisper(line, 7000);
      toast(line);
      return;
    }
    case 'familymart': {
      if (!chargeNightMarket(NIGHT_MARKET_PRICES.familymart, '全家友善食光 7 折')) return;
      room?.triggerPropAnim('chiikawa');
      room?.healPlayer(15);
      sfx.play('bell');
      spawnFx(`🏪 全家友善食光 (-NT$${NIGHT_MARKET_PRICES.familymart}) · HP +15`);
      const lines = [
        '😭 吉伊卡哇抱緊友善食光貼紙哭哭：「嗚嗚…套牢賠光只能蹲全家等 17:00 搶 7 折飯糰了…」',
        '🏪 全家店員：「歡迎光臨！這顆貼 7 折的麻婆豆腐飯糰（NT$55）和這隻穿囚服的小可愛都剩最後一個喔！」',
        '🍙 你付了 NT$55 跟哭哭吉伊卡哇各搶了一個 7 折友善食光便當，HP +15，省下的錢明天繼續攤平！',
        '😭 吉伊卡哇邊流淚邊遞給你茶葉蛋：「效期前 7 小時享 7 折…比我的未實現損益還甜…」',
      ];
      const idx = Math.floor(Math.random() * lines.length);
      toast(lines[idx]);
      render();
      return;
    }
    case 'champagne':
      sfx.play('pop');
      room?.triggerPropAnim('champagne');
      spawnFx('🍾 碰！香檳噴發 · 財富自由！');
      toast('🍾 Kevin：「老闆英明！今晚大稻埕遊艇記在公司公帳上！」');
      return;
    case 'cardboard':
      sfx.play('paper');
      spawnFx('📦 大安森林公園第一排・免租金');
      toast('📦 試躺報告：雙層瓦楞紙箱保暖抗跌，比你剛剛買的股票穩多了。');
      return;
    case 'iv-drip': {
      const hp = room?.healPlayer(100) ?? 100;
      caffeineStacks = Math.max(caffeineStacks, 2);
      stats.caffeineUntil = Date.now() + 30_000;
      sfx.play('bell');
      spawnFx(`💉 高單位 B 群營養點滴！HP ${hp}/100`);
      toast('💉 護理師幫你換上一袋高單位 B 群營養點滴，體力與護盾完全恢復！');
      render();
      return;
    }
    case 'er-bill': {
      sfx.play('paper');
      if (current()?.settled) {
        openPanel('summary');
      } else {
        spawnFx(`🧾 急診自費行情：NT$${ER_MEDICAL_FEE_TWD.toLocaleString()}`);
        toast(`🧾 急診批價櫃檯：「被散戶打進來一趟自費醫藥＋42F 螢幕維修費共 NT$${ER_MEDICAL_FEE_TWD.toLocaleString()}，生涯累計住院 ${careerSave.hospitalVisitsCount ?? 0} 次！」`);
      }
      return;
    }
    case 'npc-kevin':
    case 'npc-ahzhe':
    case 'npc-auntie':
    case 'npc-kai':
    case 'npc-senpai':
    case 'npc-banini':
    case 'npc-qingliu':
    case 'npc-buffett':
    case 'npc-doctor':
    case 'npc-butler': {
      const npcId = id.slice(4) as NpcId;
      npcVariants[npcId] += 1;
      const npc = buildNpcStates(current(), activeLeague().standings(current(), liveMarks))[npcId];
      sfx.play('talk');
      setWhisper(`${npc.name}：${npc.line}`, 8000);
      toast(`${npc.name}：「${npc.line}」`);
      render();
      return;
    }
    case 'npc-zhezhe': {
      npcVariants.zhezhe += 1;
      const account = current();
      const etfFaithSymbols = ['0050.TW', 'VOO', 'VT'] as const;
      const holdsFaith = Boolean(account && etfFaithSymbols.some(s => (account.positions[s] ?? 0) > 0));
      if (holdsFaith && !shiftZhezheBlessingUsed) {
        shiftZhezheBlessingUsed = true;
        stats.woodfishHits += 5;
        const hp = room?.healPlayer(100) ?? 100;
        sfx.play('bell');
        spawnFx(`📺 哲哲信仰加持！功德 +5 · HP ${hp}/100`);
        const msg = '有買 0050 / VOO / VT 才是真正的自己人！哲哲親授信仰充值：木魚功德 +5、護盾直接回滿 100！';
        setWhisper(`全台灣最強分析師 哲哲：${msg}`, 8000);
        toast(`📺 哲哲：「${msg}」`);
      } else {
        const npc = buildNpcStates(account, activeLeague().standings(account, liveMarks)).zhezhe;
        sfx.play('talk');
        setWhisper(`${npc.name}：${npc.line}`, 8000);
        toast(`${npc.name}：「${npc.line}」`);
      }
      render();
      return;
    }
    case 'npc-boss': {
      npcVariants.boss += 1;
      const account = current();
      const standings = activeLeague().standings(account, liveMarks);
      const playerRow = standings.find(r => r.id === 'player');
      const returnPct = playerRow?.returnPercent ?? (account && account.startingCash > 0 ? (account.pnl / account.startingCash) * 100 : 0);
      if (account && returnPct <= -10) {
        sfx.play('panic');
        setScene('park');
        toast('⛳ 董事長 Jenson：「績效跌破 -10% 還敢闖魚缸室？直接滾去大安森林公園冷靜！」');
        return;
      }
      if (account && playerRow?.rank === 1 && account.pnl > 0 && !shiftBossBonusClaimed) {
        shiftBossBonusClaimed = true;
        careerSave = { ...careerSave, walletTwd: careerSave.walletTwd + 15_000 };
        saveCareer(careerSave);
        sfx.play('pop');
        spawnFx('⛳ 董事長頒發分紅 +NT$15,000！');
        toast('⛳ 董事長 Jenson：「PK 暫居第一名氣勢如虹！現領 NT$15,000 分紅直接進你的戰利品錢包！」');
        render();
        return;
      }
      const npc = buildNpcStates(account, standings).boss;
      sfx.play('talk');
      setWhisper(`${npc.name}：${npc.line}`, 8000);
      toast(`${npc.name}：「${npc.line}」`);
      render();
      return;
    }
    case 'mansion-wine':
      sfx.play('pop');
      spawnFx('🥂 豪宅 Dom Pérignon 開瓶慶祝！');
      toast('🥂 Dom Pérignon 氣泡升空！從信義旋轉陽台俯瞰 101 夜景太愜意了！');
      return;
    case 'mansion-car':
      sfx.play('talk');
      spawnFx('🏎️ 義大利紅色超跑 360° 旋轉展示中');
      toast('🏎️ V12 超跑剛搭專用電梯停進旋轉客廳中央，全信義區最浮誇的炫富夜景！');
      return;
  }
}

const quickTermSymbolsByMarket: Record<MarketMode, string[]> = {
  us: ['AAPL', 'MSFT', 'NVDA', 'VOO', 'QQQ', 'KO', 'AXP', 'GME'],
  tw: ['2330.TW', '0050.TW', '00713.TW', '2317.TW', '2454.TW', '2881.TW', '2327.TW', '2603.TW'],
};

function renderTerminalQuickRow() {
  const host = document.getElementById('symbols');
  if (!host) return;
  const quickList = quickTermSymbolsByMarket[activeMarket];
  const shown = quickList.includes(stock) ? quickList : [...quickList.slice(0, 7), stock];
  host.replaceChildren();
  for (const sym of shown) {
    const b = action(displaySymbol(sym), () => selectStock(sym));
    b.type = 'button';
    b.dataset.stock = sym;
    b.classList.toggle('chosen', sym === stock);
    host.append(b);
  }
}

function renderTerminalSearchResults() {
  const resultsEl = document.getElementById('term-results');
  if (!resultsEl) return;
  const list = activeMarket === 'tw'
    ? searchTwInstruments(termQuery, termQuery.trim() ? 'all' : 'rivals', 18, activeLeague().getWatchedSymbols())
    : (termQuery.trim() ? searchInstruments(termQuery, 'all', 18) : searchInstruments('', 'rivals', 14));
  resultsEl.replaceChildren();
  for (const item of list) {
    const b = document.createElement('button');
    b.type = 'button';
    const shown = displaySymbol(item.symbol);
    b.textContent = activeMarket === 'tw' ? `${shown} ${item.name}` : `${shown}${item.kind === 'etf' ? ' (ETF)' : ''}`;
    b.title = `${item.name} · ${formatCurrency(item.price)}`;
    b.classList.toggle('chosen', item.symbol === stock);
    b.onclick = () => selectStock(item.symbol);
    resultsEl.append(b);
  }
}

function setupTerminal() {
  const searchPlaceholder = activeMarket === 'tw'
    ? '搜尋台股上市／上櫃／ETF（如 2330, 0050, 00713, 台積電）…'
    : '搜尋 3,000 檔美股或 16 檔 ETF（如 AXP, BAC, VTI, MSTR）…';
  content.innerHTML = `<div class="symbols" id="symbols"></div><div class="terminal-picker"><input type="search" id="term-search" placeholder="${searchPlaceholder}" autocomplete="off"></div><div class="terminal-results" id="term-results"></div><div class="instrument"><div><small id="instrument-name"></small><strong id="instrument-price"></strong></div><span id="instrument-meta"></span></div><div class="chart-bar"><div class="chart-toggle" id="chart-toggle"><button type="button" data-chart="candles">🕯️ K線+MA5</button><button type="button" data-chart="line">📈 折線圖</button></div><div class="chart-toggle" id="lev-toggle"><button type="button" data-lev="1">1x現股</button><button type="button" data-lev="2">2x融資</button><button type="button" data-lev="5">5x槓桿</button></div></div><canvas class="chart" id="chart" aria-label="本輪成交價走勢"></canvas><form id="order-form"><div class="sides" id="sides"></div><div class="chart-bar"><div class="order-type-row" id="order-type-row"><button type="button" data-otype="market">市價單</button><button type="button" data-otype="limit">限價單</button><button type="button" data-otype="stop">停損單</button></div></div><div class="unit-toggle" id="tw-unit-toggle" hidden><button type="button" data-unit="lot">整張 (1,000股)</button><button type="button" data-unit="odd">零股 (1股)</button></div><div class="order-grid"><label for="quantity"><span id="qty-label">委託股數</span><input type="number" id="quantity" min="1" step="1" value="1" required inputmode="numeric"></label><label for="limit-price" id="limit-wrap" hidden><span>委託觸發價</span><input type="number" id="limit-price" min="0.01" step="0.01" inputmode="decimal"></label><button type="submit" class="primary" id="submit-order"></button></div></form><div class="pending-orders" id="pending-orders" hidden></div><div class="dialog-actions" id="closed-practice-wrap" hidden></div><p class="account-mini" id="account-mini"></p><p class="order-info" id="order-info" role="status"></p><div class="terminal-gags" id="terminal-gags"></div>`;
  const termSearch = get<HTMLInputElement>('term-search');
  termSearch.value = termQuery;
  termSearch.oninput = () => {
    termQuery = termSearch.value;
    renderTerminalSearchResults();
  };
  renderTerminalQuickRow();
  renderTerminalSearchResults();

  get('chart-toggle').querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
    btn.onclick = () => {
      chartKind = btn.dataset.chart === 'line' ? 'line' : 'candles';
      renderTerminal();
    };
  });

  get('lev-toggle').querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
    btn.onclick = () => {
      const lev = Number(btn.dataset.lev) as 1 | 2 | 5;
      if (lev > careerMaxAllowedLeverage()) {
        toast('🔒 需要到「生涯商店」購買【高槓桿 5x 信用擴容執照】才能開啟 5x！');
        return;
      }
      currentLeverage = lev;
      syncCareerBuffs();
      renderTerminal();
    };
  });

  get('order-type-row').querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
    btn.onclick = () => {
      const nextType = (btn.dataset.otype as OrderType) || 'market';
      orderKind = nextType;
      const limitInput = document.getElementById('limit-price') as HTMLInputElement | null;
      const px = displayedQuote(current(), stock)?.price;
      if (limitInput && !limitInput.value && px) {
        limitInput.value = px.toFixed(2);
      }
      renderTerminal();
    };
  });

  const closedPracticeWrap = get('closed-practice-wrap');
  closedPracticeWrap.append(
    action('🎮 切換模擬練習盤（24H 可下單）', () => {
      switchMode('practice');
      openPanel('terminal');
    }, true),
    action('🎬 開始「川普 TACO」歷史劇本', () => startScenario('ai_tariff2025', activeMarket)),
  );
  const resumeAuto = action('切回即時報價行情',()=>{
    switchMode('auto');
    openPanel('terminal');
  },true);
  resumeAuto.id='terminal-resume';
  content.append(resumeAuto);
  for (const value of ['buy','sell'] as const) {
    const label = value === 'buy' ? '買入（做多 / 回補）' : '賣出（平倉 / 放空）';
    const b = action(label,()=>{ side=value; renderTerminal(); });
    b.type = 'button'; b.dataset.side=value; get('sides').append(b);
  }
  const unitToggle = get('tw-unit-toggle');
  unitToggle.querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
    btn.onclick = () => {
      twOrderUnit = btn.dataset.unit === 'odd' ? 'odd' : 'lot';
      renderTerminal();
    };
  });
  const termGags = get('terminal-gags');
  const woodBtn = action('🪵 敲木魚積功德', () => handleInteract('woodfish'));
  const coinBtn = action('🪙 擲硬幣幫決定', () => handleInteract('coin'));
  woodBtn.type = 'button'; coinBtn.type = 'button';
  termGags.append(woodBtn, coinBtn);

  get<HTMLFormElement>('order-form').onsubmit = event => {
    event.preventDefault();
    ensureAutoSeededSymbol(stock);
    if (Date.now() < sendingUntil || pendingLiveId || tradeBlock(current())) return;
    const rawQty = get<HTMLInputElement>('quantity').valueAsNumber;
    if (!Number.isSafeInteger(rawQty) || rawQty < 1) { toast('請輸入正整數數量'); return; }
    const quantity = activeMarket === 'tw' && twOrderUnit === 'lot' ? rawQty * 1000 : rawQty;
    const limitVal = get<HTMLInputElement>('limit-price').valueAsNumber;
    if (orderKind !== 'market' && (!Number.isFinite(limitVal) || limitVal <= 0)) {
      toast('請輸入有效的限價或停損觸發價');
      return;
    }
    const order = {
      id: crypto.randomUUID(),
      symbol: stock,
      side,
      quantity,
      orderType: orderKind,
      limitPrice: orderKind === 'market' ? undefined : limitVal,
    };
    if (mode === 'live' && activeMarket === 'us') {
      if (!client.submit({ id: order.id, symbol: order.symbol, side: order.side, quantity: order.quantity })) {
        toast('無法送單，請確認行情連線');
        return;
      }
      pendingLiveId = order.id;
    } else {
      activeEngine().submit(order);
      if (orderKind === 'market') scheduleAutoFillTick(stock);
    }
    latestOrder=order.id; sendingUntil=Date.now()+450;
    render(); window.setTimeout(render,550);
  };
  renderTerminal();
}

function orderDescription(order: Order) {
  const shown = displaySymbol(order.symbol);
  const typeTag = order.orderType === 'limit' ? '[限價]' : order.orderType === 'stop' ? '[停損]' : '';
  const label = `${typeTag}${orderSide(order.side)} ${order.quantity} 股 ${shown}`;
  if (order.status === 'filled') {
    const costInfo = (order.fee || order.tax)
      ? `（手續費 ${money(order.fee ?? 0)}${order.tax ? ' / 稅 ' + money(order.tax) : ''}）`
      : '';
    return label + ' 已成交 · ' + money(order.fillPrice) + ' / 股 ' + costInfo;
  }
  return label + ' · ' + (order.reason || orderNames[order.status]);
}

function renderTerminal() {
  ensureAutoSeededSymbol(stock);
  const account=current(), quote=displayedQuote(account,stock), change=quote?.change;
  const reference=showingCloses();
  const sess = activeSession();
  get('dialog-title').textContent = reference ? '休市收盤行情' : `${mode === 'scenario' ? '歷史劇本' : mode === 'practice' ? '模擬練習盤' : sess.label} · 交易終端`;
  get('dialog-eyebrow').textContent = reference ? 'CLOSING PRICES' : (activeMarket === 'tw' ? 'TW ORDER TERMINAL' : 'ORDER TERMINAL');
  get('order-form').hidden=reference;
  get('closed-practice-wrap').hidden = !reference;
  get('terminal-resume').hidden = !((mode === 'holiday' || mode === 'practice' || mode === 'scenario') && sess.tradable);

  document.getElementById('chart-toggle')?.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
    b.classList.toggle('chosen', b.dataset.chart === chartKind);
  });
  document.getElementById('lev-toggle')?.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
    const lev = Number(b.dataset.lev);
    b.classList.toggle('chosen', lev === Math.min(currentLeverage, careerMaxAllowedLeverage()));
    if (lev === 5) b.textContent = careerMaxAllowedLeverage() >= 5 ? '5x槓桿' : '🔒5x槓桿';
  });
  document.getElementById('order-type-row')?.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
    b.classList.toggle('chosen', b.dataset.otype === orderKind);
  });
  const limitWrap = document.getElementById('limit-wrap');
  if (limitWrap) limitWrap.hidden = orderKind === 'market';

  const unitToggle = document.getElementById('tw-unit-toggle');
  if (unitToggle) {
    unitToggle.hidden = activeMarket !== 'tw';
    unitToggle.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
      b.classList.toggle('chosen', b.dataset.unit === twOrderUnit);
    });
  }
  const qtyLabel = document.getElementById('qty-label');
  if (qtyLabel) {
    qtyLabel.textContent = activeMarket === 'tw'
      ? (twOrderUnit === 'lot' ? '委託張數（1張＝1,000股）' : '委託零股股數（1股起）')
      : '委託股數';
  }
  renderTerminalQuickRow();
  renderTerminalSearchResults();
  get('sides').querySelectorAll('button').forEach(b=>b.classList.toggle('chosen',b.dataset.side===side));
  const info = activeInstrument(stock);
  const rankTag = info
    ? (activeMarket === 'tw'
        ? (info.kind === 'etf' ? ' [台股 ETF]' : isTwSymbol(stock) && getTwInstrument(stock)?.exchange === 'TPEX' ? ' [上櫃]' : ' [上市]')
        : (info.kind === 'etf' ? (info.rank ? ` [ETF #${info.rank}]` : ' [美股 ETF]') : ` [市值 #${info.rank}]`))
    : '';
  get('instrument-name').textContent = displaySymbol(stock) + ' / ' + companyName(stock) + rankTag;
  get('instrument-price').textContent = money(quote?.price);
  const meta = get('instrument-meta');
  const tzText = activeMarket === 'tw' ? ' 台北' : ' 美東';
  meta.replaceChildren(
    node('span', change === undefined ? '—' : percent(change), (change ?? 0) >= 0 ? 'up' : 'down'),
    node('small', quote ? reference ? quote.marketDate + tzText : quote.time ? clock(quote.time) : '名錄參考價' : '等待報價'),
  );
  if (activeMarket === 'tw' && change !== undefined) {
    if (change >= 9.8) meta.append(node('span', '漲停', 'limit-badge up-limit'));
    else if (change <= -9.8) meta.append(node('span', '跌停', 'limit-badge down-limit'));
  }
  const chart=get<HTMLCanvasElement>('chart');
  chart.setAttribute('aria-label',reference?'近五筆正常時段收盤價走勢':(chartKind === 'candles' ? 'K線與MA5均線走勢' : '即時價格折線圖'));
  const rawTicks = account?.history[stock];
  if (!reference && chartKind === 'candles' && rawTicks && rawTicks.length >= 4) {
    drawCandles(chart, rawTicks, (change ?? 0) >= 0);
  } else {
    draw(chart,quote?.history??[],(change??0)>=0,true);
  }
  if (reference) {
    const closes = activeCloses();
    const unitCur = activeMarket === 'tw' ? '新台幣／股' : '美元／股';
    get('account-mini').textContent = `休市收盤模式 · 顯示收盤價（${unitCur}）｜可點上方按鈕體驗模擬盤或川普 TACO 歷史劇本！`;
    get('order-info').textContent = '走勢期間 '+closes[0]!.date+' 至 '+latestClose().date+`（${activeMarket === 'tw' ? '台北' : '美東'}）· 可搭大樓電梯去台北街頭玩！`;
    return;
  }

  // Pending limit / stop orders list
  const pendingWrap = document.getElementById('pending-orders');
  if (pendingWrap) {
    const pendingList = (account?.orders ?? []).filter(o => o.status === 'pending' && o.orderType !== 'market');
    pendingWrap.hidden = pendingList.length === 0;
    pendingWrap.replaceChildren();
    for (const po of pendingList) {
      const row = node('div', '', 'pending-row');
      row.append(
        node('span', `${po.orderType === 'limit' ? '限價' : '停損'}${orderSide(po.side)} ${displaySymbol(po.symbol)} ${po.quantity}股 @ ${money(po.limitPrice)}`),
        action('撤單', () => {
          activeEngine().cancelOrder(po.id);
          renderTerminal();
        }),
      );
      pendingWrap.append(row);
    }
  }

  const heldQty = account?.positions[stock] ?? 0;
  const hs = account && heldQty !== 0 ? holdingStats(account, stock, quote?.price) : undefined;
  const dirNote = heldQty < 0 ? `空單 ${Math.abs(heldQty)} 股` : `持有 ${heldQty} 股`;
  const holdingSummary = hs
    ? `${dirNote} · 成本 ${money(hs.averageCost)} · 未實現 ${signed(hs.unrealizedPnl)} (${percent(hs.returnPercent)})`
    : `持有 ${account?.positions[stock] ?? 0} 股`;
  const marginLabel = account && account.grossExposure > 0 && account.marginRatio < 900
    ? ` · 維持率 ${account.marginRatio.toFixed(1)}%`
    : '';
  get('account-mini').textContent = `${mode === 'scenario' ? '歷史劇本' : mode === 'practice' ? '模擬練習盤' : sess.label} · 可用 ${money(account?.cash)} (${account?.maxLeverage ?? 1}x)${marginLabel} · ${holdingSummary}`;
  const block=tradeBlock(account), order=account?.orders.find(o=>o.id===latestOrder);
  const submit = get<HTMLButtonElement>('submit-order');
  submit.textContent = (orderKind === 'limit' ? '掛限價' : orderKind === 'stop' ? '掛停損' : '確認') + orderSide(side);
  submit.disabled = !!block || !!pendingLiveId || (order?.status==='pending' && order?.orderType === 'market') || Date.now()<sendingUntil;
  const opts = engineOptionsFor(activeMarket);
  const feeDesc = `手續費 ${(opts.feeRate! * 100).toFixed(3)}%${activeMarket === 'tw' ? ` / 賣稅 ${(isEtfSymbol(stock) ? 0.1 : 0.3).toFixed(1)}%` : ''}`;
  get('order-info').textContent = block || (pendingLiveId ? '委託已送出，等待報價成交' : order ? orderDescription(order) : `交易成本：${feeDesc} · 維持率 ≤ 15% 將觸發斷頭。`);
}

function finalizeShiftIfNeeded(account: Snapshot) {
  if (!account.settled || lastObservedSettled) return;
  lastObservedSettled = true;
  const standings = activeLeague().standings(account, liveMarks);
  const playerRow = standings.find(r => r.id === 'player');
  const buffettRow = standings.find(r => r.id === 'buffett');
  const qingliuRow = standings.find(r => r.id === 'qingliu');
  const returnPct = playerRow?.returnPercent ?? (account.startingCash > 0 ? (account.pnl / account.startingCash) * 100 : 0);
  const filledOrders = account.orders.filter(o => o.status === 'filled');

  // Check if player had any profitable short fill or open profitable short
  const hasShortTrade = filledOrders.some(o => o.side === 'sell' && o.reason !== '維持率不足，遭斷頭強制平倉')
    && Object.values(account.positions).some(q => q < 0) || shiftShortProfits;
  const modeDesc = mode === 'scenario' && scenarioRunner
    ? scenarioRunner.scenario.title
    : mode === 'practice' ? '模擬練習盤' : '即時行情盤';

  const outcome = recordShiftSettlement(careerSave, {
    market: activeMarket,
    modeLabel: modeDesc,
    pnl: account.pnl,
    returnPct,
    filledCount: filledOrders.length,
    beatBuffett: Boolean(buffettRow && returnPct > buffettRow.returnPercent),
    beatQingliu: Boolean(qingliuRow && returnPct > qingliuRow.returnPercent),
    hadShortProfit: hasShortTrade && account.pnl > 0,
    tacoSeenCount: shiftTacoSeen,
    raidsClearedInShift: shiftRaidsCleared,
    marginCallsInShift: shiftMarginCalls,
    scenarioCompleted: Boolean(mode === 'scenario' && scenarioRunner?.finished),
    knockedOutInShift: Boolean(stats.knockedOut),
    usedLoanInShift: Boolean(stats.usedLoan || account.loanCount > 0),
  });
  careerSave = outcome.save;
  lastSettlementOutcome = outcome;
  saveCareer(careerSave);
}

function renderBook() {
  const account = current();
  content.replaceChildren();
  if (!account) { content.append(node('p','等待帳戶資料。','empty')); return; }

  if (panel === 'summary') {
    finalizeShiftIfNeeded(account);
    const roast = evaluateShiftRoast(account, stats);
    if (!summarySceneApplied) {
      summarySceneApplied = true;
      if (isSceneUnlocked(careerSave, roast.recommendedScene)) {
        if (roast.recommendedScene !== activeScene) {
          activeScene = roast.recommendedScene;
          room?.setScene(activeScene);
          renderComedyHud(account);
        }
        if (roast.recommendedScene === 'yacht') sfx.play('pop');
      }
    }
    const card = node('div', '', 'roast-card');
    card.append(
      node('span', roast.badge, 'roast-badge'),
      node('h3', roast.title),
      node('p', roast.comment),
      node('p', roast.statsLine, 'roast-stats'),
    );
    content.append(card);

    const recReq = getSceneUnlockRequirement(roast.recommendedScene);
    if (recReq && !isSceneUnlocked(careerSave, roast.recommendedScene)) {
      content.append(
        node(
          'div',
          `🔒 本輪表現達成《${recReq.icon} ${recReq.name}》專屬慶功場景資格！前往「🏪 生涯商店」購買解鎖（NT$${recReq.costTwd.toLocaleString()}）即可進入慶功。`,
          'goal-banner',
        ),
      );
    }

    if (lastSettlementOutcome) {
      const o = lastSettlementOutcome;
      if (o.medicalFeeTwd > 0) {
        content.append(
          node(
            'div',
            `🚑 信義區急診室職災帳單：本輪因散戶暴動重傷倒地，系統已強制市價平倉，並從戰利品錢包扣除急診醫藥與設備維修費 −NT$${o.medicalFeeTwd.toLocaleString()}（當日 KPI 判定失敗 · 累計送醫 ${careerSave.hospitalVisitsCount} 次）。`,
            'er-fee-alert',
          ),
        );
      }
      const achNames = o.newlyUnlocked.map(a => `${a.icon} ${a.name}`).join('、');
      const goalMsg = `${o.goalTitle} → ${o.goalCompleted ? `✅ 達成！領取 KPI 獎金 NT$${o.bonusTwd.toLocaleString()}` : '未達標'}`;
      const careerBox = node(
        'div',
        `🏆 生涯進度（已推進至 Day ${careerSave.day}）｜本輪轉換戰利品：NT$${Math.max(0, o.pnlTwd).toLocaleString()}｜${goalMsg}${achNames ? `｜🎉 新解鎖成就：${achNames}` : ''}`,
        'goal-banner',
      );
      content.append(careerBox);
    }
  }

  content.append(node('p',`${marketInfo()} · 淨值 ${money(account.equity)} · 損益 ${signed(account.pnl)} · 總手續費 ${money(account.totalFees)} / 稅 ${money(account.totalTax)}`,'metadata'));
  content.append(node('h3','持倉部位','book-title'));
  const held = heldSymbols(account);
  if (!held.length) content.append(node('p','目前沒有持倉。','empty'));
  else content.append(buildHoldingsTable(account));
  content.append(node('h3','委託與成交紀錄','book-title'));
  if (!account.orders.length) content.append(node('p','本輪尚未送出委託。','empty'));
  for (const order of [...account.orders].reverse()) {
    const row=node('div','','book-row'), left=node('div', displaySymbol(order.symbol)+' · '+orderSide(order.side)+' '+order.quantity+' 股'+(order.forcedLiquidation ? ' [斷頭]' : ''));
    left.append(node('small',clock(order.fillTime??order.submittedAt)));
    const right=node('span',orderNames[order.status]); right.append(node('small',order.reason || money(order.fillPrice)));
    row.append(left,right); content.append(row);
  }
  if (panel==='summary') {
    const buttons=node('div','','dialog-actions');
    buttons.append(
      action('📸 生成對帳單梗圖', () => openPanel('statement'), true),
      action('🌐 上傳全球英雄榜', () => { void uploadCurrentScoreToLeaderboard(account, true); }),
      action('🏪 生涯商店升級', () => openPanel('career')),
      action('體驗結局現場', () => closePanel()),
      action('開始新的一輪', () => { restart(); closePanel(); }),
    );
    content.append(buttons);
  }
}

function restart() {
  latestOrder=''; pendingLiveId=''; sendingUntil=0;
  summarySceneApplied = false;
  lastSettlementOutcome = null;
  lastObservedLiqCount = 0;
  lastObservedSettled = false;
  shiftRaidsCleared = 0;
  shiftShortProfits = false;
  shiftTacoSeen = 0;
  shiftMarginCalls = 0;
  shiftZhezheBlessingUsed = false;
  shiftBossBonusClaimed = false;
  shiftLoanPrompted = false;
  stats = createComedyStats();
  caffeineStacks = 0;
  panicAlarmUntil = 0;
  currentWhisper = '';
  whisperUntil = 0;
  activeScene = 'floor';
  equippedWeapon = 'none';
  raidReasonText = '';
  lastRaidEventText = '';
  lastCoffeeHealAt = 0;
  if (mode === 'scenario' && scenarioRunner) {
    startScenario(scenarioRunner.scenario.id, activeMarket);
    return;
  }
  const startCash = activeMarket === 'tw' ? 300_000 : 10_000;
  rivalLeagues[activeMarket] = new RivalLeague(startCash, undefined, activeMarket);
  rivalLeagues[activeMarket].syncUpstreamQuotes(extractUpstreamPrices(activeMarket));
  for (const sym of rivalLeagues[activeMarket].getWatchedSymbols()) subscribedSymbols.add(sym);
  if (mode !== 'live' || activeMarket !== 'us') {
    autoEngines[activeMarket] = new TradingEngine(startCash, engineOptionsFor(activeMarket));
    autoSeededByMarket[activeMarket] = false;
    void pollQuotes();
  } else {
    anchor.us.live={}; liveAccount=undefined; client.newSession();
  }
  room?.reset(); syncCareerBuffs(); render();
}

function showModes() {
  if (panel!=='mode') return;
  content.replaceChildren();
  const sess = activeSession();
  const mLabel = activeMarket === 'tw' ? '台股' : '美股';
  const autoButton=action(`即時${mLabel}行情（自動切換盤中／休市時段）`,()=>switchMode('auto'));
  autoButton.classList.add('mode-choice');
  autoButton.append(node('small',`目前${activeMarket === 'tw' ? '台北' : '美東'}時段：${sess.label}（${sess.detail}）。`));

  const practiceButton=action('🎮 模擬練習盤（24H 隨時可下單 PK）',()=>switchMode('practice'));
  practiceButton.classList.add('mode-choice');
  practiceButton.append(node('small',`不受${mLabel}收盤限制！以最新參考價產生即時跳動，支援川普 TACO / 開戰 / 馬斯克推文突發事件。`));

  const scenMenuButton=action('🎬 歷史行情劇本模式（川普 TACO・2020 熔斷・航海王）',()=>openPanel('menu'));
  scenMenuButton.classList.add('mode-choice');
  scenMenuButton.append(node('small','選擇經典歷史事件劇本，並支援 1x / 2x / 5x 加速播放與即時多空做空。'));

  const holidayButton=action('🏖️ 休市放假模式（收盤行情 ＋ 逛台北街頭）',()=>switchMode('holiday'));
  holidayButton.classList.add('mode-choice');
  holidayButton.append(node('small',`${latestClose().date} 收盤 · 隨時體驗假日外出電梯，下樓逛全家找吉伊卡哇、買珍奶、雞排！`));

  const liveButton=action('授權專線即時逐筆（Massive WS · 僅美股）',()=>{
    if (mode==='live' && livePhase==='expired') { restart(); closePanel(); }
    else switchMode('live');
  });
  liveButton.classList.add('mode-choice'); liveButton.disabled=!liveStatus?.available || activeMarket !== 'us';
  const detail = activeMarket !== 'us'
    ? '僅支援美股市場。'
    : liveStatus?.available
      ? (livePhase==='expired'?'上輪連線已到期，點此建立新帳戶。':liveStatus.source+' · '+(liveStatus.market==='closed'?'休市':liveStatus.market==='open'?'正常交易時段':'等待市場狀態'))
      : liveStatus?.reason || '未設定商業授權專線（不影響一般真實即時報價）。';
  liveButton.append(node('small',detail));

  content.append(autoButton,practiceButton,scenMenuButton,holidayButton,liveButton,node('p','即時報價來源為 Yahoo Finance（美股／台股上市上櫃）。','metadata'));
}

async function refreshStatus() {
  liveStatus=await getLiveStatus();
  if (panel==='mode') showModes();
}

function switchMarket(next: MarketMode) {
  if (activeMarket === next) return;
  activeMarket = next;
  stock = selectedStockByMarket[next];
  watchQuery = '';
  termQuery = '';
  get<HTMLInputElement>('watch-search').value = '';
  visibleWatchSymbols = [];
  boardNeedsPaint = true;

  document.body.classList.toggle('tw-market', next === 'tw');
  get('mkt-us').classList.toggle('chosen', next === 'us');
  get('mkt-tw').classList.toggle('chosen', next === 'tw');
  get('hud-market').textContent = next === 'tw' ? '🇹🇼 台股' : '🇺🇸 美股';

  get('watch-eyebrow').textContent = next === 'tw'
    ? `TAIWAN MARKET · ${TW_ALL_INSTRUMENTS.length.toLocaleString()} 檔上市上櫃`
    : 'MARKET WATCH · 3,016 INSTRUMENTS';
  get<HTMLInputElement>('watch-search').placeholder = next === 'tw'
    ? '搜尋台股上市／上櫃／ETF（如 2330, 0050, 00713, 台積電）'
    : '搜尋美股市值前 3000 檔 / 美股 ETF（如 KO, VOO, GME）';
  get('tab-etf').textContent = next === 'tw' ? '台股ETF' : '美股 ETF';
  get('tab-stocks').textContent = next === 'tw' ? '上市上櫃' : '市值3000';
  document.querySelectorAll('.cur-code').forEach(el => {
    el.textContent = next === 'tw' ? 'TWD' : 'USD';
  });
  get('foot-status').textContent = next === 'tw'
    ? '模擬資金 NT$300,000 · 台股上市／上櫃市場（紅漲綠跌）'
    : '模擬資金 US$10,000 · 美股市場（綠漲紅跌）';

  if (next === 'tw' && mode === 'live') {
    mode = 'auto';
    client.close();
  }
  sessionsByMarket[next] = classifyForMarket(next, Date.now());
  rebuildHudTickers();
  toast(next === 'tw' ? '🇹🇼 已切換至【台股 TWD】紅漲綠跌交易大廳！（初始資金 NT$300,000）' : '🇺🇸 已切換回【美股 USD】交易大廳！');
  if (mode === 'scenario' && scenarioRunner) {
    startScenario(scenarioRunner.scenario.id, next);
    return;
  }
  void pollQuotes();
  render();
}

function switchMode(next: Mode) {
  if (mode!==next) {
    mode=next; latestOrder=''; pendingLiveId=''; sendingUntil=0; requestedFinish=false;
    summarySceneApplied = false;
    if (next !== 'scenario') scenarioRunner = null;
    if (next !== 'holiday' && activeScene === 'taipei') activeScene = 'floor';
    if (next==='live' && activeMarket === 'us') client.connect();
    else {
      client.close();
      if (next === 'practice') {
        const eng = activeEngine();
        const now = Date.now();
        eng.setMarket('open', now);
        for (const sym of [...activeCoreSymbols(), ...activeMonitorSymbols(), stock, ...heldSymbols(eng.snapshot()), ...activeLeague().getWatchedSymbols()]) {
          ensureAutoSeededSymbol(sym, now);
        }
      }
      void pollQuotes();
    }
  }
  closePanel(); render();
}

get('mode').onclick=()=>openPanel('mode');
get('hud-session').onclick=()=>openPanel('mode');
get('mkt-us').onclick=()=>switchMarket('us');
get('mkt-tw').onclick=()=>switchMarket('tw');
get('hud-market').onclick=()=>switchMarket(activeMarket === 'us' ? 'tw' : 'us');
get('fullscreen-btn').onclick=()=>toggleImmersive();
get('top-fullscreen').onclick=()=>toggleImmersive();
get('enter').onclick=()=>{
  if (roomTarget) handleInteract(roomTarget.id);
  else if (activeScene === 'floor') openPanel('terminal');
  else setScene('floor');
};
get('quick-terminal').onclick=()=>openPanel('terminal');
get('phone-order').onclick = openPhoneTerminal;
get('help').onclick=()=>openPanel('help');
get('book').onclick=()=>openPanel('book');
get('hud-book').onclick=()=>openPanel('book');
get('nav-book').onclick=event=>{event.preventDefault(); openPanel('book');get('nav-book').classList.add('nav-active');get('nav-floor').classList.remove('nav-active');};
get('finish').onclick=()=>openPanel(current()?.settled?'summary':'finish');
get('hud-finish').onclick=()=>{
  if (showingCloses()) { toast('目前休市放假中，無未結算交易'); return; }
  openPanel(current()?.settled?'summary':'finish');
};
get('mute-btn').onclick=()=>{ sfx.toggleMute(); render(); };

const watchSearchEl = get<HTMLInputElement>('watch-search');
watchSearchEl.addEventListener('input', () => {
  watchQuery = watchSearchEl.value;
  visibleWatchSymbols = [];
  render();
});
get('watch-tabs').querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
  btn.onclick = () => {
    watchCategory = (btn.dataset.cat as WatchCategory) || 'popular';
    get('watch-tabs').querySelectorAll('button').forEach(b => b.classList.toggle('chosen', b === btn));
    visibleWatchSymbols = [];
    render();
  };
});

get('hud-pk').onclick=()=>openPanel('pk');
get('btn-pk').onclick=()=>openPanel('pk');
get('btn-menu').onclick=()=>openPanel('menu');
get('btn-leaderboard').onclick=()=>openPanel('leaderboard');
get('btn-career').onclick=()=>openPanel('career');
get('btn-map').onclick=()=>openPanel('map');
get('hud-map').onclick=()=>openPanel('map');
get('btn-floor-map').onclick=()=>openPanel('map');
get('btn-taipei-map').onclick=()=>openPanel('map');
get('btn-er-map').onclick=()=>openPanel('map');
get('btn-mansion-map').onclick=()=>openPanel('map');
get('btn-mansion-wine').onclick=()=>handleInteract('mansion-wine');
get('btn-mansion-car').onclick=()=>handleInteract('mansion-car');
get('btn-mansion-butler').onclick=()=>handleInteract('npc-butler');
get('btn-mansion-exit').onclick=()=>handleInteract('floor-door');
get('btn-loan').onclick=()=>openPanel('loan');
get('btn-iv').onclick=()=>handleInteract('iv-drip');
get('btn-er-bill').onclick=()=>handleInteract('er-bill');
get('btn-er-doc').onclick=()=>handleInteract('npc-doctor');
get('btn-er-exit').onclick=()=>handleInteract('floor-door');

function triggerManualBreakingEvent() {
  const now = Date.now();
  const dir = mode === 'scenario' && scenarioRunner ? scenarioRunner.director : eventDirector;
  const banner = dir.triggerRandom(now, activeMarket);
  if (banner.isWarning) {
    sfx.play('talk');
    toast(`📡 內線預警：3 秒後將發生【${banner.event.title}】！`);
  } else {
    announceMarketEvent(banner.event);
  }
  render();
}

get('btn-event').onclick = triggerManualBreakingEvent;
get('scen-event').onclick = triggerManualBreakingEvent;
get('scen-pause').onclick = () => {
  if (!scenarioRunner) return;
  scenarioRunner.paused = !scenarioRunner.paused;
  render();
};
get('scenario-bar').querySelectorAll<HTMLButtonElement>('.scen-spd').forEach(btn => {
  btn.onclick = () => {
    if (!scenarioRunner) return;
    const spd = Number(btn.dataset.spd);
    scenarioRunner.speed = spd === 5 ? 5 : spd === 2 ? 2 : 1;
    render();
  };
});
get('btn-wpn-pistol').onclick=()=>equipWeapon('pistol', true);
get('btn-wpn-knife').onclick=()=>equipWeapon('knife', true);
get('btn-wpn-fire').onclick=()=>performAttack();
get('btn-board').onclick=()=>openPanel('wall');
get('btn-tv').onclick=()=>handleInteract('tv-news');
get('btn-woodfish').onclick=()=>handleInteract('woodfish');
get('btn-coffee').onclick=()=>handleInteract('coffee');
get('btn-coin').onclick=()=>handleInteract('coin');
get('btn-panic').onclick=()=>handleInteract('panic');
get('btn-scene').onclick=()=>{
  if (activeScene === 'floor') handleInteract('rooftop-door');
  else handleInteract('floor-door');
};
function syncMobileHud(
  curBike: { riding: boolean; speedKmh: number; parked: boolean },
  activeWeapon: WeaponId,
  raidActiveNow: boolean,
) {
  const mobInteract = document.getElementById('mob-interact');
  if (mobInteract) {
    if (roomTarget) {
      const compact = roomTarget.label.length > 12 ? roomTarget.label.slice(0, 12) + '…' : roomTarget.label;
      mobInteract.textContent = compact;
    } else if (activeScene === 'floor') {
      mobInteract.textContent = '⚡ 終端';
    } else {
      mobInteract.textContent = '🏢 回42F';
    }
  }
  const mobAttack = document.getElementById('mob-attack');
  if (mobAttack) {
    mobAttack.hidden = !(activeScene === 'floor' && (activeWeapon !== 'none' || raidActiveNow));
  }
  const mobBikeRow = document.getElementById('mob-bike-row');
  if (mobBikeRow) {
    mobBikeRow.hidden = activeScene !== 'taipei';
  }
  const mobBikeBell = document.getElementById('mob-bike-bell');
  if (mobBikeBell) {
    mobBikeBell.hidden = !(activeScene === 'taipei' && curBike.riding);
  }
  const mobBikeToggle = document.getElementById('mob-bike-toggle');
  if (mobBikeToggle) {
    mobBikeToggle.textContent = curBike.riding
      ? '🚲 下車'
      : curBike.parked
        ? '🚲 續騎'
        : '🚲 騎車';
  }
  const joyHint = document.getElementById('mobile-joy-hint');
  if (joyHint) {
    joyHint.textContent = activeScene === 'taipei' && curBike.riding ? '騎乘' : '移動';
  }
}

function applyUiMode(next: UiMode, persist = false) {
  uiMode = next;
  document.body.classList.toggle('mobile-mode', next === 'mobile');
  const mobControls = document.getElementById('mobile-controls');
  if (mobControls) mobControls.hidden = next !== 'mobile';
  const uiBtn = document.getElementById('btn-ui-mode');
  if (uiBtn) {
    const labelSpan = uiBtn.querySelector('span');
    if (labelSpan) labelSpan.textContent = next === 'mobile' ? '💻 電腦版' : '📱 手機版';
  }
  if (next !== 'mobile') {
    mobileJoystick?.reset();
    room?.setVirtualMove(0, 0);
  }
  if (persist) {
    try {
      window.localStorage?.setItem(UI_MODE_STORAGE_KEY, next);
    } catch {
      /* Ignore storage quota errors. */
    }
  }
  room?.resize();
  renderComedyHud(current());
}

get('btn-ui-mode').onclick = () => {
  const next: UiMode = uiMode === 'mobile' ? 'desktop' : 'mobile';
  applyUiMode(next, true);
  toast(next === 'mobile' ? '📱 已切換為手機觸控版介面（左下搖桿＋右下動作鍵）' : '💻 已切換回電腦鍵盤滑鼠版介面！');
};
get('mob-phone').onclick = openPhoneTerminal;
get('mob-interact').onclick = () => {
  if (roomTarget) handleInteract(roomTarget.id);
  else if (activeScene === 'floor') openPanel('terminal');
  else setScene('floor');
};
get('mob-attack').onclick = () => performAttack();
get('mob-bike-toggle').onclick = () => toggleOrRentYouBike();
get('mob-bike-bell').onclick = () => ringYouBikeBell();

get('wallet-hud').onclick=()=>openPanel('career');
get('btn-taipei').onclick=()=>handleInteract('taipei-door');
get('btn-ubike').onclick=()=>toggleOrRentYouBike();
get('btn-ubike-bell').onclick=()=>ringYouBikeBell();
get('btn-familymart').onclick=()=>handleInteract('familymart');
get('btn-boba').onclick=()=>handleInteract('boba');
get('btn-chicken').onclick=()=>handleInteract('chicken');
get('btn-stinky-tofu').onclick=()=>handleInteract('stinky-tofu');
get('btn-oyster-omelet').onclick=()=>handleInteract('oyster-omelet');
get('btn-pepper-bun').onclick=()=>handleInteract('pepper-bun');
get('btn-bubble-waffle').onclick=()=>handleInteract('bubble-waffle');
get('btn-ring-toss').onclick=()=>handleInteract('ring-toss');
get('btn-balloon-darts').onclick=()=>handleInteract('balloon-darts');
get('btn-claw').onclick=()=>handleInteract('claw');
get('btn-scooter').onclick=()=>handleInteract('scooter');
get('btn-back-floor').onclick=()=>handleInteract('floor-door');

window.addEventListener('keydown', event => {
  const el = event.target;
  const isEditable = el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  if (event.altKey || event.metaKey || event.ctrlKey || event.repeat) return;
  if (phoneDraw) {
    if (event.code === 'Escape') { event.preventDefault(); cancelPhoneDraw(); }
    return;
  }
  if (event.code === 'KeyP' && !isEditable && !dialog.open && !event.isComposing) {
    event.preventDefault();
    openPhoneTerminal();
    return;
  }
  if (event.key === 'Shift' && !isEditable) {
    event.preventDefault();
    if (panel === 'pk' && dialog.open) closePanel();
    else if (!dialog.open) openPanel('pk');
    return;
  }
  if (event.code === 'KeyM' && !isEditable) {
    event.preventDefault();
    if (panel === 'map' && dialog.open) closePanel();
    else openPanel('map');
    return;
  }
  if (event.code === 'KeyF' && !isEditable && !dialog.open) {
    event.preventDefault();
    toggleImmersive();
    return;
  }
  if (event.code === 'Tab') {
    if (panel === 'book' && dialog.open) {
      event.preventDefault();
      closePanel();
    } else if (!dialog.open && !isEditable) {
      event.preventDefault();
      openPanel('book');
      get('nav-book').classList.add('nav-active');
      get('nav-floor').classList.remove('nav-active');
    }
    return;
  }
  if (!dialog.open && !isEditable) {
    if (event.code === 'Digit1') {
      event.preventDefault();
      equipWeapon('pistol', true);
      return;
    }
    if (event.code === 'Digit2') {
      event.preventDefault();
      equipWeapon('knife', true);
      return;
    }
    if (event.code === 'Digit3' || event.code === 'Digit0') {
      event.preventDefault();
      equipWeapon('none');
      return;
    }
    if (event.code === 'KeyQ' && activeScene === 'taipei' && (room?.getBikeState().riding || bikeState.riding)) {
      event.preventDefault();
      toggleOrRentYouBike();
      return;
    }
    if (event.code === 'Space' && activeScene === 'taipei' && (room?.getBikeState().riding || bikeState.riding)) {
      event.preventDefault();
      ringYouBikeBell();
      return;
    }
    if (event.code === 'Space' && (equippedWeapon !== 'none' || room?.getCombatState().raidActive)) {
      event.preventDefault();
      performAttack();
    }
  }
});

try {
  room=createRoom(get('room'),{
    onInteract: handleInteract,
    onTargetChange: next => {
      roomTarget = next;
      renderComedyHud(current());
    },
    onLookMode:locked=>{
      pointerLocked = locked;
      renderComedyHud(current());
    },
    onAttackInput: performAttack,
    onRaidEvent: handleRaidEvent,
    onBikeStateChange: next => {
      bikeState = next;
      const bikeSpeedEl = document.getElementById('bike-speed');
      if (bikeSpeedEl) bikeSpeedEl.textContent = `${next.speedKmh} km/h`;
      const bikeHudEl = document.getElementById('bike-hud');
      if (bikeHudEl) bikeHudEl.hidden = !(activeScene === 'taipei' && next.riding);
      const ubikeBtn = document.getElementById('btn-ubike');
      if (ubikeBtn) {
        ubikeBtn.classList.toggle('riding', next.riding);
        ubikeBtn.textContent = next.riding
          ? '🚲 停好下車 (Q)'
          : next.parked
            ? '🚲 續騎 YouBike (免費)'
            : `🚲 騎 YouBike ($${NIGHT_MARKET_PRICES.ubikeRent})`;
      }
      const ubikeBellBtn = document.getElementById('btn-ubike-bell');
      if (ubikeBellBtn) ubikeBellBtn.hidden = !(activeScene === 'taipei' && next.riding);
      syncMobileHud(next, equippedWeapon, Boolean(room?.getCombatState().raidActive));
    },
  });
} catch (error) { get('fallback').hidden=false; console.error('3D room unavailable',error); }

const joyBaseEl = document.getElementById('mobile-joy-base');
const joyKnobEl = document.getElementById('mobile-joy-knob');
if (joyBaseEl && joyKnobEl) {
  mobileJoystick = attachVirtualJoystick(joyBaseEl, joyKnobEl, (x, y) => {
    room?.setVirtualMove(x, y);
  });
}
applyUiMode(uiMode, false);

syncCareerBuffs();
render();
openPanel('menu');
void pollQuotes();
window.setInterval(() => { void pollQuotes(); }, 3500);
window.setInterval(() => {
  if (!document.hidden && activeScene === 'floor' && !dialog.open) {
    npcVariants.buffett++;
    render();
  }
}, 16000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) void pollQuotes(); });

function runScenarioTick(now: number) {
  if (mode !== 'scenario' || !scenarioRunner || scenarioRunner.paused) return;
  const engine = activeEngine();
  if (engine.snapshot().settled) return;

  const stepIntervalMs = scenarioRunner.speed === 5 ? 450 : scenarioRunner.speed === 2 ? 950 : 1850;
  if (now - lastScenarioStepAt < stepIntervalMs) return;
  lastScenarioStepAt = now;

  const syms = Array.from(new Set<string>([
    ...activeCoreSymbols(),
    ...activeMonitorSymbols(),
    ...activeBoardSymbols(),
    ...(activeMarket === 'us' ? usSectorSymbols : []),
    stock,
    ...heldSymbols(engine.snapshot()),
    ...activeLeague().getWatchedSymbols(),
  ])).filter(s => !s.startsWith('^'));

  const res = scenarioRunner.step(now, syms);
  get('scenario-date').textContent = res.dateLabel;
  if (res.firedEvent) {
    announceMarketEvent(res.firedEvent);
  }

  const tickTime = Math.max(now, lastAutoTickTimeByMarket[activeMarket] + 1);
  lastAutoTickTimeByMarket[activeMarket] = tickTime;
  engine.setMarket('open', tickTime);
  const feed = boardFeedByMarket[activeMarket];
  const boardWatchSet = new Set<string>([
    ...activeBoardSymbols(),
    ...(activeMarket === 'us' ? usSectorSymbols : []),
  ]);

  let pctAccum = 0;
  let pctCount = 0;
  for (const sym of syms) {
    const px = res.prices[sym];
    if (!px || !Number.isFinite(px) || px <= 0) continue;
    const base = anchor[activeMarket].scenario[sym] ?? px;
    liveMarks[sym] = px;
    engine.tick({ symbol: sym, price: px, time: tickTime }, tickTime);
    const chgPct = base > 0 ? ((px / base) - 1) * 100 : 0;
    pctAccum += chgPct;
    pctCount += 1;
    if (boardWatchSet.has(sym)) {
      feed[sym] = {
        price: px,
        regularClose: base,
        referenceClose: base,
        changePercent: chgPct,
        marketTime: now,
        series: [],
      };
    }
  }
  const avgIdxChg = pctCount > 0 ? pctAccum / pctCount : 0;
  if (activeMarket === 'us') {
    for (const [idxSym, basePts, beta] of [['^GSPC', 7297.49, 1.0], ['^IXIC', 24129.5, 1.25], ['^SOX', 9186.71, 1.65]] as const) {
      const chg = avgIdxChg * beta;
      feed[idxSym] = { price: Math.round(basePts * (1 + chg / 100) * 100) / 100, regularClose: basePts, referenceClose: basePts, changePercent: chg, marketTime: now, series: [] };
    }
    usSectorsState = usSectorBoardData(feed);
  } else {
    const baseTwii = 22500;
    feed['^TWII'] = { price: Math.round(baseTwii * (1 + avgIdxChg / 100) * 100) / 100, regularClose: baseTwii, referenceClose: baseTwii, changePercent: avgIdxChg, marketTime: now, series: [] };
  }
  boardRowsByMarket[activeMarket] = activeMarket === 'tw' ? twMarketRows(feed) : marketRows(feed);
  boardNeedsPaint = true;
  if (panel === 'wall') renderWall();

  if (res.finished && !engine.snapshot().settled) {
    engine.settle(tickTime);
    sfx.play('bell');
    toast(`🏁 歷史劇本【${scenarioRunner.scenario.title}】播放完畢！查看本輪戰績與生涯獎勵！`);
    openPanel('summary');
  }
}

window.setInterval(()=>{
  const now = Date.now();
  const nextSession = classifyForMarket(activeMarket, now);
  const changed = nextSession.session !== sessionsByMarket[activeMarket].session;
  sessionsByMarket[activeMarket] = nextSession;
  const engine = activeEngine();
  const firedMainEvent = eventDirector.step(now);
  if (firedMainEvent) announceMarketEvent(firedMainEvent);

  if (mode === 'scenario') {
    if (scenarioRunner) {
      const scenEv = scenarioRunner.director.step(now);
      if (scenEv) announceMarketEvent(scenEv);
    }
    runScenarioTick(now);
  } else if (mode === 'practice') {
    if (!engine.snapshot().settled && now - lastAutoTickTimeByMarket[activeMarket] >= 950) {
      if (lastRandomEventAt === 0) lastRandomEventAt = now;
      if (now - lastRandomEventAt >= 26_000) {
        lastRandomEventAt = now;
        const b = eventDirector.triggerRandom(now, activeMarket);
        if (b.isWarning) toast(`📡 內線預警：3 秒後將發生【${b.event.title}】！`);
        else announceMarketEvent(b.event);
      }

      const tickTime = Math.max(now, lastAutoTickTimeByMarket[activeMarket] + 1);
      lastAutoTickTimeByMarket[activeMarket] = tickTime;
      engine.setMarket('open', tickTime);
      const syms = new Set<SymbolId>([
        ...activeCoreSymbols(),
        ...activeMonitorSymbols(),
        ...activeBoardSymbols(),
        ...(activeMarket === 'us' ? usSectorSymbols : []),
        stock,
        ...heldSymbols(engine.snapshot()),
        ...activeLeague().getWatchedSymbols(),
      ]);
      const feed = boardFeedByMarket[activeMarket];
      const boardWatchSet = new Set<string>([
        ...activeBoardSymbols(),
        ...(activeMarket === 'us' ? usSectorSymbols : []),
      ]);
      let pctAccum = 0;
      let pctCount = 0;
      for (const sym of syms) {
        if (sym.startsWith('^')) continue;
        const inst = isTwSymbol(sym) ? getTwInstrument(sym) : getInstrument(sym);
        const cur = liveMarks[sym] ?? inst?.price;
        if (!cur || !Number.isFinite(cur) || cur <= 0) continue;
        const eventDrift = eventDirector.getStepDrift(sym, now, 1) + (firedMainEvent ? getEventImpactPct(firedMainEvent, sym) * 0.45 : 0);
        const nextPx = Math.max(1, Math.round(cur * (1 + (Math.random() - 0.498) * 0.004 + eventDrift) * 100) / 100);
        liveMarks[sym] = nextPx;
        anchor[activeMarket].practice[sym] ??= cur;
        const base = anchor[activeMarket].practice[sym]!;
        engine.tick({ symbol: sym, price: nextPx, time: tickTime }, tickTime);
        const chgPct = base > 0 ? ((nextPx / base) - 1) * 100 : 0;
        pctAccum += chgPct;
        pctCount += 1;
        if (boardWatchSet.has(sym)) {
          feed[sym] = {
            price: nextPx,
            regularClose: base,
            referenceClose: base,
            changePercent: chgPct,
            marketTime: now,
            series: [],
          };
        }
      }
      const avgIdxChg = pctCount > 0 ? pctAccum / pctCount : 0;
      if (activeMarket === 'us') {
        for (const [idxSym, basePts, beta] of [['^GSPC', 7297.49, 1.0], ['^IXIC', 24129.5, 1.25], ['^SOX', 9186.71, 1.65]] as const) {
          const chg = avgIdxChg * beta;
          feed[idxSym] = { price: Math.round(basePts * (1 + chg / 100) * 100) / 100, regularClose: basePts, referenceClose: basePts, changePercent: chg, marketTime: now, series: [] };
        }
        usSectorsState = usSectorBoardData(feed);
      } else {
        const baseTwii = 22500;
        feed['^TWII'] = { price: Math.round(baseTwii * (1 + avgIdxChg / 100) * 100) / 100, regularClose: baseTwii, referenceClose: baseTwii, changePercent: avgIdxChg, marketTime: now, series: [] };
      }
      boardRowsByMarket[activeMarket] = activeMarket === 'tw' ? twMarketRows(feed) : marketRows(feed);
      if (panel === 'wall') renderWall();
      boardNeedsPaint = true;
    }
  } else if (mode === 'auto') {
    if (!nextSession.tradable) {
      engine.setMarket('closed', now);
    } else if (autoSeededByMarket[activeMarket] && latestUpstreamQuotesByMarket[activeMarket] && !engine.snapshot().settled) {
      if (changed) void pollQuotes();
      // Keep quote freshness alive across minor HTTP poll jitter while real upstream data is fresh.
      if (now - lastQuotesSuccessAtByMarket[activeMarket] < 25_000 && now - lastAutoTickTimeByMarket[activeMarket] >= 9000) {
        const tickTime = Math.max(now, lastAutoTickTimeByMarket[activeMarket] + 1);
        lastAutoTickTimeByMarket[activeMarket] = tickTime;
        engine.setMarket('open', tickTime);
        const upstream = latestUpstreamQuotesByMarket[activeMarket]!;
        for (const [symbol, q] of Object.entries(upstream)) {
          if (!symbol.startsWith('^') && q && Number.isFinite(q.price) && q.price > 0) {
            engine.tick({ symbol, price: q.price, time: tickTime }, tickTime);
          }
        }
        const extras = new Set<SymbolId>([stock, ...heldSymbols(engine.snapshot())]);
        for (const sym of extras) {
          if (!upstream[sym] && liveMarks[sym] > 0) {
            engine.tick({ symbol: sym, price: liveMarks[sym]!, time: tickTime }, tickTime);
          }
        }
      }
    }
  }
  render();
}, 450);
window.addEventListener('resize',render);
