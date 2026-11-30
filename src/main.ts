import { boardGroups, boardSymbols, marketRows } from './market-board';
import { createRoom } from './room';
import type { RaidEvent, RoomTarget, WeaponId } from './room';
import { TradingEngine, SYMBOLS, QUOTE_FRESH_MS, holdingStats } from './engine';
import type { Order, Side, Snapshot, SymbolId } from './engine';
import { getLiveStatus, LiveClient } from './live';
import type { LiveStatus, LivePhase } from './live';
import { classifyUsSession } from './sessions';
import type { SessionInfo } from './sessions';
import {
  ALL_INSTRUMENTS,
  POPULAR_SYMBOLS,
  TOP_10_ETFS,
  getInstrument,
  searchInstruments,
} from './universe';
import type { InstrumentInfo, WatchCategory } from './universe';
import { RivalLeague } from './rivals';
import type { CompetitorStanding } from './rivals';
import {
  createComedyStats,
  drawClawPrize,
  drawFortune,
  evaluateShiftRoast,
  flipDestinyCoin,
  getNpcReaction,
  getZhezheNewsItem,
} from './comedy';
import type { InteractId, NpcId, NpcState, SceneId } from './comedy';
import { SoundBoard } from './sfx';

type Panel = 'terminal' | 'book' | 'finish' | 'summary' | 'help' | 'mode' | 'fortune' | 'outing' | 'news' | 'pk' | 'wall';
type Mode = 'auto' | 'holiday' | 'live';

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
  source?: string;
  fetchedAt?: number;
  stale?: boolean;
  session?: SessionInfo;
  quotes?: Record<SymbolId, UpstreamQuote>;
  closes?: CloseRow[];
}

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const dialog = get<HTMLDialogElement>('dialog');
const content = get('dialog-content');
const companyName = (symbol: SymbolId): string => getInstrument(symbol)?.name ?? symbol;
const heldSymbols = (account?: Snapshot): SymbolId[] => account
  ? Object.keys(account.positions).filter(s => (account.positions[s] ?? 0) > 0).sort((a, b) => a.localeCompare(b))
  : [];
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const marketClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const clock = (time: number) => marketClock.format(time) + ' ET';
const signed = (value: number) => (value < 0 ? '−' : '+') + usd.format(Math.abs(value));
const percent = (change: number) => (change < 0 ? '−' : '+') + Math.abs(change).toFixed(2) + '%';
const money = (value?: number) => value === undefined ? '—' : usd.format(value);
const closeBase = import.meta.env.VITE_LIVE_BASE_URL?.trim();
const quotesUrl = closeBase ? closeBase.replace(/\/$/, '') + '/api/quotes' : '/api/quotes';

type CloseRow = { date: string; prices: Record<SymbolId, number> };
// Verified regular-session closes fallback, ascending by US trading date.
const closeHistory: CloseRow[] = [
  { date: '2026-11-20', prices: { AAPL: 342.56, MSFT: 484.52, NVDA: 125.53 } },
  { date: '2026-11-23', prices: { AAPL: 349.08, MSFT: 492.50, NVDA: 165.05 } },
  { date: '2026-11-24', prices: { AAPL: 354.07, MSFT: 496.13, NVDA: 155.38 } },
  { date: '2026-11-25', prices: { AAPL: 355.58, MSFT: 489.93, NVDA: 149.30 } },
  { date: '2026-11-27', prices: { AAPL: 358.54, MSFT: 492.85, NVDA: 150.49 } },
];
const latestClose = () => closeHistory[closeHistory.length - 1]!;

const orderNames = { filled: '已成交', pending: '等待成交', rejected: '已退單', cancelled: '已取消' };
const orderSide = (side: Side) => side === 'buy' ? '買入' : '賣出';
const node = (tag: string, value: string, cls?: string) => {
  const element = document.createElement(tag);
  element.textContent = value;
  if (cls) element.className = cls;
  return element;
};

let autoEngine = new TradingEngine();
let autoSeeded = false;
let lastAutoTickTime = 0;
let lastQuotesSuccessAt = 0;
let autoQuotesSource = '即時美股報價';
let sessionInfo: SessionInfo = classifyUsSession(Date.now());
let latestUpstreamQuotes: Record<SymbolId, UpstreamQuote> | undefined;
let closesFromFeed = false;

let mode: Mode = 'auto';
let panel: Panel | null = null;
let stock: SymbolId = 'AAPL';
let side: Side = 'buy';
let boardRows = marketRows();
let boardFeed: Record<string, UpstreamQuote> = {};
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
const anchor: Record<Mode, Partial<Record<SymbolId, number>>> = { auto: {}, holiday: {}, live: {} };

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
let rivalLeague = new RivalLeague();
const subscribedSymbols = new Set<SymbolId>([
  ...POPULAR_SYMBOLS,
  ...TOP_10_ETFS.map(e => e.symbol),
  'AXP', 'KO', 'BAC', 'CVX', 'OXY', 'MCO', 'CB', 'KHC', 'DVA',
  'GME', 'AMC', 'MSTR', 'SMCI', 'CVNA', 'MARA', 'PLTR', 'TSLA',
]);
const liveMarks: Record<SymbolId, number> = Object.fromEntries(
  ALL_INSTRUMENTS.map(item => [item.symbol, item.price]),
);
const npcVariants: Record<NpcId, number> = {
  kevin: 0, ahzhe: 0, auntie: 0, kai: 0, senpai: 0, banini: 0, qingliu: 0, buffett: 0,
};
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const sceneMeta: Record<SceneId, { kicker: string; title: string; location: string }> = {
  floor: { kicker: 'FIRST-PERSON VIEW · 42F', title: '台北信義交易室', location: 'TAIPEI, TW · 42F' },
  rooftop: { kicker: '43F VIP COOL-DOWN ZONE', title: '信義頂樓天台', location: 'TAIPEI · ROOFTOP' },
  taipei: { kicker: 'HOLIDAY OUTING · XINYI', title: '台北信義街頭夜市', location: 'TAIPEI STREET · 1F' },
  yacht: { kicker: 'PROFIT CELEBRATION', title: '大稻埕私人遊艇', location: 'TAMSUI RIVER · VIP' },
  park: { kicker: 'BUDGET HOUSING', title: '大安森林公園紙箱區', location: 'DAAN PARK · BENCH #4' },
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

function setWhisper(text: string, durationMs = 7000) {
  currentWhisper = text;
  whisperUntil = Date.now() + durationMs;
}

function setScene(next: SceneId) {
  activeScene = next;
  room?.setScene(next);
  render();
}

function ensureAutoSeededSymbol(symbol: SymbolId, now = Date.now()) {
  if (mode !== 'auto' || !sessionInfo.tradable || autoEngine.snapshot().settled) return;
  const snap = autoEngine.snapshot();
  if (snap.quotes[symbol] && now - snap.quotes[symbol]!.time < QUOTE_FRESH_MS) return;
  const uq = latestUpstreamQuotes?.[symbol];
  const px = uq?.price ?? liveMarks[symbol] ?? getInstrument(symbol)?.price;
  if (!px || !Number.isFinite(px) || px <= 0) return;
  liveMarks[symbol] = px;
  anchor.auto[symbol] ??= uq && uq.referenceClose > 0 ? uq.referenceClose : px;
  const tickTime = Math.max(now, lastAutoTickTime + 1);
  lastAutoTickTime = tickTime;
  autoEngine.setMarket('open', tickTime);
  autoEngine.tick({ symbol, price: px, time: tickTime }, tickTime);
}

function scheduleAutoFillTick(symbol: SymbolId) {
  if (mode !== 'auto' || !sessionInfo.tradable || autoEngine.snapshot().settled) return;
  window.setTimeout(() => {
    const now = Date.now();
    const uq = latestUpstreamQuotes?.[symbol];
    const px = uq?.price ?? liveMarks[symbol] ?? getInstrument(symbol)?.price;
    if (px && Number.isFinite(px) && px > 0 && !autoEngine.snapshot().settled) {
      const tickTime = Math.max(now, lastAutoTickTime + 1);
      lastAutoTickTime = tickTime;
      autoEngine.setMarket('open', tickTime);
      autoEngine.tick({ symbol, price: px, time: tickTime }, tickTime);
    }
    void pollQuotes();
    render();
  }, 350);
}

function selectStock(symbol: SymbolId, openTerm = false) {
  stock = symbol.toUpperCase();
  subscribedSymbols.add(stock);
  ensureAutoSeededSymbol(stock);
  void pollQuotes();
  if (openTerm) openPanel('terminal');
  else render();
}

function applyAutoQuotes(data: QuotesResponse) {
  const now = Date.now();
  if (data.session) sessionInfo = data.session;
  else sessionInfo = classifyUsSession(now);

  if (Array.isArray(data.closes) && data.closes.length > 0) {
    const valid = data.closes.filter(
      row => /^\d{4}-\d{2}-\d{2}$/.test(row.date) && SYMBOLS.every(s => Number.isFinite(row.prices?.[s]) && row.prices[s] > 0),
    );
    if (valid.length > 0) {
      closeHistory.splice(0, closeHistory.length, ...valid.slice(-5));
      closesFromFeed = true;
    }
  }

  const quotes = data.quotes;
  if (!quotes || !SYMBOLS.every(s => Number.isFinite(quotes[s]?.price) && quotes[s].price > 0)) {
    return;
  }

  latestUpstreamQuotes = { ...(latestUpstreamQuotes ?? {}), ...quotes };
  for (const [sym, q] of Object.entries(quotes)) {
    if (!sym.startsWith('^') && q && Number.isFinite(q.price) && q.price > 0) {
      liveMarks[sym] = q.price;
    }
  }
  rivalLeague.syncInitialMarks(liveMarks);
  lastQuotesSuccessAt = now;
  autoQuotesSource = data.source || '即時美股報價';

  if (!sessionInfo.tradable) {
    autoEngine.setMarket('closed', now);
    return;
  }

  const quoteEntries = Object.entries(quotes).filter(([symbol, q]) => !symbol.startsWith('^') && q && Number.isFinite(q.price) && q.price > 0);
  if (!autoSeeded) {
    autoEngine = new TradingEngine();
    anchor.auto = {};
    let seedTime = now - 6000;
    for (const [symbol, q] of quoteEntries) {
      const series = Array.isArray(q.series) && q.series.length > 0 ? q.series : [q.price];
      anchor.auto[symbol] = q.referenceClose > 0 ? q.referenceClose : series[0];
      const start = now - (series.length - 1) * 10;
      for (let i = 0; i < series.length; i++) {
        const ptTime = start + i * 10;
        autoEngine.tick({ symbol, price: series[i]!, time: ptTime }, ptTime);
        seedTime = Math.max(seedTime, ptTime);
      }
    }
    autoSeeded = true;
    lastAutoTickTime = seedTime;
  } else if (!autoEngine.snapshot().settled) {
    const tickTime = Math.max(now, lastAutoTickTime + 1);
    lastAutoTickTime = tickTime;
    autoEngine.setMarket('open', tickTime);
    for (const [symbol, q] of quoteEntries) {
      anchor.auto[symbol] = q.referenceClose > 0 ? q.referenceClose : anchor.auto[symbol] ?? q.price;
      autoEngine.tick({ symbol, price: q.price, time: tickTime }, tickTime);
    }
    // Keep extra held / selected non-core symbols fresh in engine too
    const extras = new Set<SymbolId>([stock, ...heldSymbols(autoEngine.snapshot())]);
    for (const sym of extras) {
      if (!quotes[sym] && liveMarks[sym] > 0) {
        autoEngine.tick({ symbol: sym, price: liveMarks[sym]!, time: tickTime }, tickTime);
      }
    }
  }
}

async function pollQuotes() {
  if (document.hidden) return;
  try {
    const account = current();
    const extra = Array.from(
      new Set<string>([
        stock,
        ...boardSymbols,
        ...heldSymbols(account),
        ...Array.from(subscribedSymbols),
      ]),
    ).slice(0, 44);
    const reqUrl = extra.length ? `${quotesUrl}?symbols=${encodeURIComponent(extra.join(','))}` : quotesUrl;
    const res = await fetch(reqUrl, { cache: 'no-store', signal: AbortSignal.timeout(7000) });
    if (!res.ok) return;
    const data = (await res.json()) as QuotesResponse;
    if (!data?.available) return;
    for (const symbol of boardSymbols) {
      const quote = data.quotes?.[symbol];
      if (quote && Number.isFinite(quote.price) && quote.price > 0 && Number.isFinite(quote.changePercent)
          && quote.marketTime >= (boardFeed[symbol]?.marketTime ?? 0)) boardFeed[symbol] = quote;
    }
    const nextRows = marketRows(boardFeed);
    if (JSON.stringify(nextRows) !== JSON.stringify(boardRows)) {
      boardRows = nextRows;
      boardNeedsPaint = true;
      if (panel === 'wall') renderWall();
    }
    if (mode !== 'live') applyAutoQuotes(data);
    render();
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

const current = () => mode === 'live' ? liveAccount : autoEngine.snapshot();
const isHolidayOpen = () => mode === 'holiday' || (mode === 'auto' && !sessionInfo.tradable) || (mode === 'live' && liveStatus?.market === 'closed');
const showingCloses = () => mode === 'holiday' || (mode === 'auto' && !sessionInfo.tradable) || (mode === 'live' && liveStatus?.market === 'closed');

function source() {
  if (mode === 'live') return liveStatus?.source || '授權即時行情';
  return autoQuotesSource;
}

function marketInfo() {
  if (mode === 'holiday') return '休市放假 · 收盤行情';
  if (mode === 'auto') {
    if (!sessionInfo.tradable) return '休市放假 · 收盤行情';
    return sessionInfo.label + (autoSeeded ? '' : ' · 連線中');
  }
  if (livePhase === 'expired') return '本輪連線已到期';
  if (livePhase !== 'connected') return livePhase === 'reconnecting' ? '專線即時 · 重新連線中' : '專線即時 · 連線中';
  if (liveStatus?.market === 'closed') return '專線即時 · 休市';
  if (liveStatus?.connection !== 'online' || liveStatus.market !== 'open') return '專線即時 · 等待行情';
  return '專線即時 · 盤中';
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
  const color = positive ? '#75d8a8' : '#f78d84';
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
  const reference = anchor[mode][symbol], latest = account?.quotes[symbol];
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
  return '<span class="stock-emblem stock" aria-hidden="true">' + info.symbol.slice(0, 2) + '</span>';
}

function renderWatchRows() {
  const items = searchInstruments(watchQuery, watchCategory, 60);
  const nextSymbols = items.map(i => i.symbol);
  const unchanged =
    nextSymbols.length === visibleWatchSymbols.length
    && nextSymbols.every((s, idx) => s === visibleWatchSymbols[idx]);
  if (unchanged) return;
  visibleWatchSymbols = nextSymbols;

  const listEl = get('watch-list');
  listEl.replaceChildren();
  if (!items.length) {
    listEl.append(node('p', '找不到符合的美股或 ETF 代號。', 'empty'));
    return;
  }
  for (const item of items) {
    const row = document.createElement('button');
    row.className = 'stock-row';
    row.dataset.symbol = item.symbol;
    row.setAttribute('aria-label', '開啟 ' + item.symbol + ' 交易終端');
    const tag = item.kind === 'etf' ? `ETF #${item.rank}` : `市值 #${item.rank}`;
    row.innerHTML = emblemHtml(item)
      + `<span class="stock-label"><strong>${item.symbol}</strong><small>${tag} · ${item.name}</small></span>`
      + `<canvas class="spark" id="spark-${item.symbol}" aria-hidden="true"></canvas>`
      + `<span class="stock-values"><strong id="price-${item.symbol}">—</strong><small id="change-${item.symbol}">—</small></span>`;
    row.onclick = () => selectStock(item.symbol, true);
    listEl.append(row);
  }
}

for (const symbol of SYMBOLS) {
  const hudRow = document.createElement('button');
  hudRow.type = 'button';
  hudRow.className = 'hud-ticker';
  hudRow.innerHTML = '<strong>'+symbol+'</strong><span id="hud-price-'+symbol+'">—</span><small id="hud-chg-'+symbol+'">—</small>';
  hudRow.onclick = () => selectStock(symbol, true);
  get('hud-tickers').append(hudRow);
}
renderWatchRows();

function tradeBlock(account?: Snapshot) {
  if (showingCloses()) return '美股休市放假 · 收盤價僅供查看';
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
  const info = getInstrument(symbol);
  if (showingCloses()) {
    const last = latestClose();
    if (last.prices[symbol] !== undefined) {
      const history = closeHistory.map(day => day.prices[symbol]).filter((n): n is number => Number.isFinite(n));
      const price = last.prices[symbol]!, previous = history.at(-2);
      return {price, history, change:previous ? (price/previous-1)*100 : undefined,
        time:Date.parse(last.date), marketDate:last.date, referenceOnly:true, source:'SESSION CLOSE'};
    }
    const uq = latestUpstreamQuotes?.[symbol];
    const price = uq?.regularClose ?? uq?.price ?? info?.price;
    if (price !== undefined) {
      return {
        price,
        history: uq?.series?.length ? uq.series : [price],
        change: uq?.changePercent ?? info?.changePct,
        time: uq?.marketTime ?? Date.parse(last.date),
        marketDate: last.date,
        referenceOnly: true,
        source: info?.kind === 'etf' ? 'TOP 10 ETF' : 'SESSION CLOSE',
      };
    }
    return undefined;
  }
  const tick = account?.quotes[symbol];
  const uq = latestUpstreamQuotes?.[symbol];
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
      source: info?.kind === 'etf' ? 'ETF CATALOG' : 'US 3000',
    };
  }
  const history = (account!.history[symbol] ?? []).map(t => t.price);
  anchor[mode][symbol] ??= uq?.referenceClose && uq.referenceClose > 0 ? uq.referenceClose : history[0] ?? tick.price;
  const label = mode === 'live'
    ? source()
    : sessionInfo.session === 'regular'
      ? 'REGULAR SESSION'
      : sessionInfo.session === 'pre'
        ? 'PRE-MARKET'
        : sessionInfo.session === 'post'
          ? 'AFTER-HOURS'
          : '24H OVERNIGHT';
  return {...tick, time: mode === 'auto' && uq ? uq.marketTime : tick.time, history, change:changeFor(account,symbol), referenceOnly:false, marketDate:'', source: label};
}

function buildNpcStates(account: Snapshot | undefined, standings?: readonly CompetitorStanding[]): Record<NpcId, NpcState> {
  const ctx = {
    account,
    mode,
    session: sessionInfo.session,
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
    autoEngine.submit(order);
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
  raidReasonText = reason;
  lastRaidEventText = '⚠️ 6 名賠破 -10% 的憤怒散戶剛踹開後門衝進交易大廳！';
  if (dialog.open) closePanel();
  if (activeScene !== 'floor') setScene('floor');
  if (equippedWeapon === 'none') {
    equippedWeapon = 'pistol';
    room?.setWeapon('pistol');
  }
  sfx.play('siren');
  room?.startRaid();
  spawnFx('🚨 績效跌破 -10% · 散戶暴動衝進來了！！');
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
    lastRaidEventText = `💢 被【${event.by}】敲到！目前護盾 HP ${event.playerHp}/100`;
    renderComedyHud(current());
  } else if (event.type === 'player-revived') {
    sfx.play('panic');
    lastRaidEventText = '💉 被散戶圍毆暈倒，緊急灌下雙倍美式復活！(HP 恢復 100)';
    toast('💉 你被暴走散戶圍毆到 HP 歸零，趕快喝咖啡回血並拿槍反擊！');
    renderComedyHud(current());
  } else if (event.type === 'raid-cleared') {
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

  // Immersive HUD updates
  get('hud-session-label').textContent = marketInfo();
  get('hud-equity').textContent = money(account?.equity);
  const hudPnl = get('hud-pnl');
  hudPnl.textContent = account ? signed(account.pnl) : '—';
  hudPnl.className = account?.pnl ? (account.pnl > 0 ? 'up' : 'down') : '';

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

  // Toggle floor vs taipei street quick action strip
  get('floor-strip').hidden = activeScene === 'taipei';
  get('taipei-strip').hidden = activeScene !== 'taipei';
  get('btn-wpn-pistol').classList.toggle('armed-wpn', activeWeapon === 'pistol');
  get('btn-wpn-knife').classList.toggle('armed-wpn', activeWeapon === 'knife');
  get('btn-wpn-fire').hidden = activeWeapon === 'none' && !combat?.raidActive;
  get('btn-panic').classList.toggle('armed', stats.panicArmed);
  get('btn-scene').textContent = activeScene === 'floor' ? '🌬️ 43F天台' : '🏢 回 42F';
  get('btn-taipei').textContent = isHolidayOpen() ? '🏖️ 逛台北（已開放）' : '🏖️ 逛台北（休假）';

  const board = standings ?? rivalLeague.standings(account, liveMarks);
  const allNpcStates = buildNpcStates(account, board);
  const holidayOpen = isHolidayOpen();
  const tickerText = combat?.raidActive
    ? `🚨 暴動！${raidReasonText} — 按 1 拿手槍 / 按 2 拿西瓜刀、左鍵或空白鍵制服散戶！`
    : holidayOpen
      ? '休市放假中！按 Shift 跟巴逆逆/清流君/巴菲特 PK，或搭電梯逛台北！'
      : `${sessionInfo.label} · 按 Shift 跟巴逆逆/清流君/巴菲特 PK（跌破 -10% 散戶衝進來！）`;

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
  for (const label of ['標的 / 股數', '成本價', '現價', '未實現損益', '報酬率']) {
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
    main.append(
      node('strong', symbol),
      node('small', `${qty} 股 · 市值 ${money(hs?.marketValue)}`),
    );

    const costCell = node('span', money(hs?.averageCost), 'holding-num');
    costCell.dataset.label = '成本價';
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
  const account = current();
  rivalLeague.step(Date.now(), liveMarks, mode === 'auto' && sessionInfo.tradable);
  const standings = rivalLeague.standings(account, liveMarks);
  const raidBreach = rivalLeague.checkNewRaidBreach(standings);
  if (raidBreach) {
    triggerRetailRaid(`${raidBreach.name} 績效跌至 ${percent(raidBreach.returnPercent)}（跌破 -10% 門檻）`);
  }

  renderWatchRows();
  const quotes: Record<string, NonNullable<ReturnType<typeof displayedQuote>>> = {};
  let last = 0;
  for (const symbol of new Set<string>([...SYMBOLS, stock, ...visibleWatchSymbols, ...heldSymbols(account)])) {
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
  for (const symbol of SYMBOLS) {
    const quote = quotes[symbol];
    const change = quote?.change;
    get('hud-price-' + symbol).textContent = money(quote?.price);
    const hudChg = get('hud-chg-' + symbol);
    hudChg.textContent = change === undefined ? '—' : percent(change);
    hudChg.className = change === undefined ? '' : change >= 0 ? 'up' : 'down';
  }
  if (room && boardNeedsPaint) {
    room.setMarketBoard(boardRows);
    boardNeedsPaint = false;
  }
  room?.setQuotes(quotes,stock);
  const reference = showingCloses();
  get('quote-time').textContent = reference ? latestClose().date+' 美東' : last ? clock(last) : '— ET';
  get('watch-columns').textContent = reference ? '收盤價 / 較上筆收盤' : sessionInfo.session === 'regular' ? '即時成交 / 漲跌幅' : `${sessionInfo.label} / 較收盤`;
  get('watch-series').textContent = reference ? '近 '+closeHistory.length+' 筆收盤' : `${sessionInfo.label}走勢`;
  const waitingForFeed = mode === 'auto' && !reference && !lastQuotesSuccessAt;
  if (waitingForFeed) {
    get('quote-time').textContent = '等待行情連線';
    get('watch-columns').textContent = '名錄參考價 / 漲跌幅';
    get('watch-series').textContent = '名錄快照';
  }
  const link=get<HTMLAnchorElement>('close-source');
  link.hidden=!reference;
  link.href=closesFromFeed?'https://finance.yahoo.com':'https://www.financecharts.com/compare/NVDA%2CAAPL%2CMSFT/summary/price';
  get('mode-label').textContent = marketInfo();
  get('feed-name').textContent = reference ? '休市收盤價' : waitingForFeed ? '名錄快照' : source();
  get('equity').textContent = money(account?.equity);
  get('cash').textContent = money(account?.cash);
  get('holdings').textContent = money(account ? account.equity-account.cash : undefined);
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
};

function action(label: string, fn:()=>void, primary=false) {
  const b = node('button',label,primary?'primary':'secondary') as HTMLButtonElement;
  b.onclick = fn; return b;
}

function renderWall() {
  const grid = node('div', '', 'market-wall');
  boardGroups.forEach((title, col) => {
    const section = node('section', '');
    section.append(node('h3', title));
    for (const r of boardRows.slice(col * 5, col * 5 + 5)) {
      const item = node('div', '', 'wall-row');
      item.append(node('strong', r.rank ? r.rank + '  ' + r.symbol : r.name), node('b', r.value),
        node('span', r.rank ? r.name : r.symbol), node('span', r.percent, r.up ? 'up' : 'down'),
        node('small', r.stamp));
      section.append(item);
    }
    grid.append(section);
  });
  content.replaceChildren(grid, node('p', 'Yahoo Finance · 美股以美元計，指數以點計。前十名依遊戲市值名錄，同公司取一檔。報價時間皆為美東時間。', 'wall-note'));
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
  const item = getZhezheNewsItem(newsSlide);
  content.replaceChildren();
  const card = node('div', '', 'news-card');
  const bar = node('div', '', 'news-live-bar');
  bar.append(node('span', '● LIVE 現場直播', 'news-live-pill'), node('span', '華西街財經新聞 24H · 0050 巨鯨快訊'));
  const img = document.createElement('img');
  img.src = './zhezhe-meme.jpg';
  img.alt = '哲哲經典梗圖：是不能套是不是 / 巴菲特沒被套過是不是';
  img.className = 'news-meme';
  card.append(
    bar,
    node('div', item.tag, 'news-tag'),
    node('h3', item.headline, 'news-headline'),
    img,
    node('p', item.quote, 'news-quote'),
    node('div', item.chyron, 'news-chyron'),
  );
  content.append(card);
  const buttons = node('div', '', 'dialog-actions');
  buttons.append(
    action('📺 下一則哲哲金句', () => {
      newsSlide += 1;
      sfx.play('news');
      renderNews();
    }),
    action('🔥 信仰充滿回去下單', closePanel, true),
  );
  content.append(buttons);
}

function renderPkLeaderboard(standings: readonly CompetitorStanding[] = rivalLeague.standings(current(), liveMarks)) {
  if (panel !== 'pk') return;
  // render() refreshes every second; remember scroll so the board doesn't jump back to the top.
  const prevListScroll = content.querySelector<HTMLElement>('.pk-list')?.scrollTop ?? 0;
  const prevDialogScroll = dialog.scrollTop;
  content.replaceChildren();
  content.append(
    node(
      'p',
      '按下 Shift 可隨時開關戰績榜｜⚠️ 場上 4 位操盤手只要有任一人績效跌破 -10.00%，憤怒散戶就會立刻衝進交易室襲擊！',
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
      title.append(node('span', '🚨 跌破 -10% 暴動線', 'pk-alert'));
    } else if (row.inDangerZone) {
      title.append(node('span', '⚠️ 逼近 -10%', 'pk-alert'));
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
        chip.textContent = `${h.symbol} ${h.shares}股 (${money(h.price)})`;
        chip.title = `點擊下單 ${h.symbol}`;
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
    action('🚨 模擬 -10% 散戶暴動襲擊', () => {
      rivalLeague.triggerMemeCrash();
      closePanel();
      render();
    }),
    action('繼續操盤 PK (Shift)', closePanel, true),
  );
  content.append(buttons);
  list.scrollTop = prevListScroll;
  dialog.scrollTop = prevDialogScroll;
}

function openPanel(next: Panel) {
  room?.setEnabled(false);
  if (document.pointerLockElement) document.exitPointerLock();
  panel = next; content.replaceChildren();
  get('dialog-eyebrow').textContent = headings[next][0]; get('dialog-title').textContent = headings[next][1];
  if (!dialog.open) dialog.showModal();
  if (next === 'terminal') setupTerminal();
  if (next === 'book' || next === 'summary') renderBook();
  if (next === 'fortune') renderFortune();
  if (next === 'wall') renderWall();
  if (next === 'news') renderNews();
  if (next === 'pk') renderPkLeaderboard();
  if (next === 'outing') {
    content.append(
      node('p', `目前正處於【${sessionInfo.label}】真實交易時段，大樓外出電梯門禁管制中——美股休市放假時才會自動開放下樓逛台北街頭！想現在切換到「休市放假體驗」並搭電梯出大樓嗎？`, 'dialog-copy'),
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
      if (mode !== 'live') { autoEngine.settle(); openPanel('summary'); render(); }
      else if (client.finish()) { requestedFinish = true; toast('已送出結算要求'); }
      else toast('請等待即時連線恢復');
    },true)); content.append(buttons);
  }
  if (next === 'help') {
    content.innerHTML = '<ol class="guide-list"><li>點擊畫面進入第一人稱視角。WASD 移動、滑鼠轉頭、按 F 一鍵全螢幕、按 Tab 開關「我的帳本」、按 Shift 查看「巴逆逆 / 清流君 / 巴菲特 PK 戰績榜」。</li><li>交易標的涵蓋美股市值前 3,000 大個股與前 10 大 ETF，可在右側「行情觀察」或交易終端內搜尋代號下單。</li><li>若場上任一位操盤手單輪績效跌至 -10%，憤怒散戶將衝進交易室！按 1 裝備鎮暴手槍、按 2 拿華西街西瓜刀，對準散戶按滑鼠左鍵或空白鍵制服暴民。</li><li>美股休市放假時後方電梯解鎖，可下樓逛台北夜市喝珍奶、吃雞排、玩夾娃娃機！</li></ol>';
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
    if (mode === 'auto' && !autoEngine.snapshot().settled) {
      autoEngine.settle();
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
    if (qty <= 0) continue;
    ensureAutoSeededSymbol(sym);
    const order = { id: crypto.randomUUID(), symbol: sym, side: 'sell' as const, quantity: qty };
    if (mode === 'live') {
      if (client.submit(order)) { pendingLiveId = order.id; submitted += 1; }
    } else {
      autoEngine.submit(order);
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
    case 'woodfish':
      stats.woodfishHits += 1;
      sfx.play('woodfish');
      room?.triggerPropAnim('woodfish');
      spawnFx(`🪵 功德 +1（累積 ${stats.woodfishHits}）· 主力手下留情`);
      render();
      return;
    case 'coffee':
    case 'espresso': {
      stats.coffees += 1;
      caffeineStacks += 1;
      stats.caffeineUntil = Date.now() + 22_000;
      sfx.play('coffee');
      const prefix = id === 'espresso' ? '☕ 拍爆故障咖啡機！' : '☕ 一口悶掉濃縮！';
      const msg = caffeineStacks >= 3
        ? `${prefix}第 ${caffeineStacks} 杯咖啡因過量，手抖模式啟動！`
        : `${prefix}移速提升中（連續第 ${caffeineStacks} 杯）`;
      spawnFx(caffeineStacks >= 3 ? `⚡ 咖啡過量 x${caffeineStacks}（手抖中）` : `⚡ 咖啡因加速 x${caffeineStacks}`);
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
    case 'floor-door':
      sfx.play('talk');
      setScene('floor');
      toast('🏢 已搭電梯返回 42F 台北信義交易室！');
      return;
    case 'shout':
      sfx.play('shout');
      spawnFx('📢 「還——我——本——金——！！」');
      toast('🏙️ 台北 101 方向傳來回音：「不——可——能——（明天記得設停損）」');
      return;
    case 'boba':
      stats.bobaDrinks += 1;
      caffeineStacks += 1;
      stats.caffeineUntil = Date.now() + 25_000;
      sfx.play('coffee');
      spawnFx('🧋 全糖珍奶大冰奶！移速爆衝');
      toast('🧋 喝完台灣全糖珍奶大冰奶，心情與雙腳同時起飛！');
      render();
      return;
    case 'chicken':
      sfx.play('coffee');
      spawnFx('🐔 比臉大脆皮雞排（要切小辣）');
      toast('🐔 香氣撲鼻！老闆：「帥哥切不切？不要辣齁！美股休市吃雞排最爽啦！」');
      return;
    case 'claw': {
      stats.clawPlays += 1;
      sfx.play('coin');
      room?.triggerPropAnim('claw');
      const prize = drawClawPrize();
      spawnFx(prize.title);
      toast(`${prize.title} ${prize.message}`);
      render();
      return;
    }
    case 'scooter':
      sfx.play('shout');
      spawnFx('🛵 叭叭！借過買永和豆漿！');
      toast('🛵 你按了一聲台灣機車喇叭，還順手借了台 YouBike 準備去吃宵夜！');
      return;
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
    case 'npc-kevin':
    case 'npc-ahzhe':
    case 'npc-auntie':
    case 'npc-kai':
    case 'npc-senpai':
    case 'npc-banini':
    case 'npc-qingliu':
    case 'npc-buffett': {
      const npcId = id.slice(4) as NpcId;
      npcVariants[npcId] += 1;
      const npc = buildNpcStates(current(), rivalLeague.standings(current(), liveMarks))[npcId];
      sfx.play('talk');
      setWhisper(`${npc.name}：${npc.line}`, 8000);
      toast(`${npc.name}：「${npc.line}」`);
      render();
      return;
    }
  }
}

const quickTermSymbols = ['AAPL', 'MSFT', 'NVDA', 'VOO', 'QQQ', 'KO', 'AXP', 'GME'];

function renderTerminalQuickRow() {
  const host = document.getElementById('symbols');
  if (!host) return;
  const shown = quickTermSymbols.includes(stock) ? quickTermSymbols : [...quickTermSymbols.slice(0, 7), stock];
  host.replaceChildren();
  for (const sym of shown) {
    const b = action(sym, () => selectStock(sym));
    b.type = 'button';
    b.dataset.stock = sym;
    b.classList.toggle('chosen', sym === stock);
    host.append(b);
  }
}

function renderTerminalSearchResults() {
  const resultsEl = document.getElementById('term-results');
  if (!resultsEl) return;
  const list = termQuery.trim()
    ? searchInstruments(termQuery, 'all', 18)
    : searchInstruments('', 'rivals', 14);
  resultsEl.replaceChildren();
  for (const item of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${item.symbol}${item.kind === 'etf' ? ' (ETF)' : ''}`;
    b.title = `${item.name} · $${item.price.toFixed(2)}`;
    b.classList.toggle('chosen', item.symbol === stock);
    b.onclick = () => selectStock(item.symbol);
    resultsEl.append(b);
  }
}

function setupTerminal() {
  content.innerHTML = '<div class="symbols" id="symbols"></div><div class="terminal-picker"><input type="search" id="term-search" placeholder="搜尋 3,000 檔美股或 10 大 ETF（如 AXP, BAC, VTI, MSTR）…" autocomplete="off"></div><div class="terminal-results" id="term-results"></div><div class="instrument"><div><small id="instrument-name"></small><strong id="instrument-price"></strong></div><span id="instrument-meta"></span></div><canvas class="chart" id="chart" aria-label="本輪成交價走勢"></canvas><form id="order-form"><div class="sides" id="sides"></div><div class="order-grid"><label for="quantity">委託股數<input type="number" id="quantity" min="1" step="1" value="1" required inputmode="numeric"></label><button type="submit" class="primary" id="submit-order"></button></div></form><p class="account-mini" id="account-mini"></p><p class="order-info" id="order-info" role="status"></p><div class="terminal-gags" id="terminal-gags"></div>';
  const termSearch = get<HTMLInputElement>('term-search');
  termSearch.value = termQuery;
  termSearch.oninput = () => {
    termQuery = termSearch.value;
    renderTerminalSearchResults();
  };
  renderTerminalQuickRow();
  renderTerminalSearchResults();
  const resumeAuto = action('切回即時報價行情',()=>{
    switchMode('auto');
    openPanel('terminal');
  },true);
  resumeAuto.id='terminal-resume';
  content.append(resumeAuto);
  for (const value of ['buy','sell'] as const) {
    const b = action(orderSide(value),()=>{ side=value; renderTerminal(); });
    b.type = 'button'; b.dataset.side=value; get('sides').append(b);
  }
  const termGags = get('terminal-gags');
  const woodBtn = action('🪵 敲木魚積功德', () => handleInteract('woodfish'));
  const coinBtn = action('🪙 擲硬幣幫決定', () => handleInteract('coin'));
  woodBtn.type = 'button'; coinBtn.type = 'button';
  termGags.append(woodBtn, coinBtn);

  get<HTMLFormElement>('order-form').onsubmit = event => {
    event.preventDefault();
    ensureAutoSeededSymbol(stock);
    if (Date.now() < sendingUntil || pendingLiveId || tradeBlock(current())) return;
    const quantity = get<HTMLInputElement>('quantity').valueAsNumber;
    if (!Number.isSafeInteger(quantity) || quantity < 1) { toast('請輸入正整數股數'); return; }
    const order = {id:crypto.randomUUID(),symbol:stock,side,quantity};
    if (mode === 'live') {
      if (!client.submit(order)) { toast('無法送單，請確認行情連線'); return; }
      pendingLiveId = order.id;
    } else {
      autoEngine.submit(order);
      scheduleAutoFillTick(stock);
    }
    latestOrder=order.id; sendingUntil=Date.now()+650;
    render(); window.setTimeout(render,700);
  };
  renderTerminal();
}

function orderDescription(order: Order) {
  const label = orderSide(order.side)+' '+order.quantity+' 股 '+order.symbol;
  if (order.status === 'filled') return label+' 已成交 · '+money(order.fillPrice)+' / 股';
  return label+' · '+(order.reason || orderNames[order.status]);
}

function renderTerminal() {
  ensureAutoSeededSymbol(stock);
  const account=current(), quote=displayedQuote(account,stock), change=quote?.change;
  const reference=showingCloses();
  get('dialog-title').textContent = reference ? '休市收盤行情' : `${sessionInfo.label} · 交易終端`;
  get('dialog-eyebrow').textContent = reference ? 'CLOSING PRICES' : 'ORDER TERMINAL';
  get('order-form').hidden=reference;
  get('terminal-resume').hidden = !(mode === 'holiday' && sessionInfo.tradable);
  renderTerminalQuickRow();
  renderTerminalSearchResults();
  get('sides').querySelectorAll('button').forEach(b=>b.classList.toggle('chosen',b.dataset.side===side));
  const info = getInstrument(stock);
  const rankTag = info ? (info.kind === 'etf' ? ` [ETF #${info.rank}]` : ` [市值 #${info.rank}]`) : '';
  get('instrument-name').textContent = stock + ' / ' + companyName(stock) + rankTag;
  get('instrument-price').textContent = money(quote?.price);
  const meta = get('instrument-meta'); meta.replaceChildren(node('span',change === undefined ? '—' : percent(change),(change ?? 0)>=0?'up':'down'),node('small',quote ? reference ? quote.marketDate+' 美東' : quote.time ? clock(quote.time) : '名錄參考價' : '等待報價'));
  const chart=get<HTMLCanvasElement>('chart');
  chart.setAttribute('aria-label',reference?'近五筆正常時段收盤價走勢':'美股即時報價走勢');
  draw(chart,quote?.history??[],(change??0)>=0,true);
  if (reference) {
    get('account-mini').textContent = '休市放假中 · 顯示正常交易時段收盤價（美元／股）';
    get('order-info').textContent = '走勢期間 '+closeHistory[0]!.date+' 至 '+latestClose().date+'（美東）· 可搭大樓電梯去台北街頭玩！';
    return;
  }
  const heldQty = account?.positions[stock] ?? 0;
  const hs = account && heldQty > 0 ? holdingStats(account, stock, quote?.price) : undefined;
  const holdingSummary = hs
    ? `持有 ${heldQty} 股 · 成本 ${money(hs.averageCost)} · 未實現 ${signed(hs.unrealizedPnl)} (${percent(hs.returnPercent)})`
    : `持有 ${account?.positions[stock] ?? '—'} 股`;
  get('account-mini').textContent = `${sessionInfo.label} · 可用 ${money(account?.cash)} · ${holdingSummary}`;
  const block=tradeBlock(account), order=account?.orders.find(o=>o.id===latestOrder);
  const submit = get<HTMLButtonElement>('submit-order');
  submit.textContent = '確認'+orderSide(side);
  submit.disabled = !!block || !!pendingLiveId || order?.status==='pending' || Date.now()<sendingUntil;
  get('order-info').textContent = block || (pendingLiveId ? '委託已送出，等待報價成交' : order ? orderDescription(order) : '市價單將以送出後的下一筆最新真實報價執行。');
}

function renderBook() {
  const account = current();
  content.replaceChildren();
  if (!account) { content.append(node('p','等待帳戶資料。','empty')); return; }

  if (panel === 'summary') {
    const roast = evaluateShiftRoast(account, stats);
    if (!summarySceneApplied) {
      summarySceneApplied = true;
      if (roast.recommendedScene !== activeScene) {
        activeScene = roast.recommendedScene;
        room?.setScene(activeScene);
        renderComedyHud(account);
      }
      if (roast.recommendedScene === 'yacht') sfx.play('pop');
    }
    const card = node('div', '', 'roast-card');
    card.append(
      node('span', roast.badge, 'roast-badge'),
      node('h3', roast.title),
      node('p', roast.comment),
      node('p', roast.statsLine, 'roast-stats'),
    );
    content.append(card);
  }

  content.append(node('p',marketInfo()+' · 淨值 '+money(account.equity)+' · 本輪損益 '+signed(account.pnl),'metadata'));
  content.append(node('h3','持股','book-title'));
  const held = heldSymbols(account);
  if (!held.length) content.append(node('p','目前沒有持股。','empty'));
  else content.append(buildHoldingsTable(account));
  content.append(node('h3','委託與成交紀錄','book-title'));
  if (!account.orders.length) content.append(node('p','本輪尚未送出委託。','empty'));
  for (const order of [...account.orders].reverse()) {
    const row=node('div','','book-row'), left=node('div', order.symbol+' · '+orderSide(order.side)+' '+order.quantity+' 股');
    left.append(node('small',clock(order.fillTime??order.submittedAt)));
    const right=node('span',orderNames[order.status]); right.append(node('small',order.reason || money(order.fillPrice)));
    row.append(left,right); content.append(row);
  }
  if (panel==='summary') {
    const buttons=node('div','','dialog-actions');
    buttons.append(
      action('體驗結局現場', () => closePanel()),
      action('開始新的一輪', () => { restart(); closePanel(); }, true),
    );
    content.append(buttons);
  }
}

function restart() {
  latestOrder=''; pendingLiveId=''; sendingUntil=0;
  summarySceneApplied = false;
  stats = createComedyStats();
  caffeineStacks = 0;
  panicAlarmUntil = 0;
  currentWhisper = '';
  whisperUntil = 0;
  activeScene = 'floor';
  equippedWeapon = 'none';
  raidReasonText = '';
  lastRaidEventText = '';
  rivalLeague = new RivalLeague();
  if (mode !== 'live') {
    autoEngine = new TradingEngine();
    autoSeeded = false;
    void pollQuotes();
  } else {
    anchor.live={}; liveAccount=undefined; client.newSession();
  }
  room?.reset(); render();
}

function showModes() {
  if (panel!=='mode') return;
  content.replaceChildren();
  const autoButton=action('即時美股行情（自動切換盤前 / 盤中 / 盤後 / 夜盤）',()=>switchMode('auto'));
  autoButton.classList.add('mode-choice');
  autoButton.append(node('small',`目前美東時段：${sessionInfo.label}（${sessionInfo.detail}），休市假日自動切為收盤價並開放逛台北。`));

  const holidayButton=action('🏖️ 休市放假模式（收盤行情 ＋ 逛台北街頭）',()=>switchMode('holiday'));
  holidayButton.classList.add('mode-choice');
  holidayButton.append(node('small',`${latestClose().date} 美東收盤 · 隨時體驗假日外出電梯，下樓買珍奶、雞排、夾娃娃！`));

  const liveButton=action('授權專線即時逐筆（Massive WS）',()=>{
    if (mode==='live' && livePhase==='expired') { restart(); closePanel(); }
    else switchMode('live');
  });
  liveButton.classList.add('mode-choice'); liveButton.disabled=!liveStatus?.available;
  const detail = liveStatus?.available
    ? (livePhase==='expired'?'上輪連線已到期，點此建立新帳戶。':liveStatus.source+' · '+(liveStatus.market==='closed'?'休市':liveStatus.market==='open'?'正常交易時段':'等待市場狀態'))
    : liveStatus?.reason || '未設定商業授權專線（不影響一般真實即時報價）。';
  liveButton.append(node('small',detail));

  content.append(autoButton,holidayButton,liveButton,node('p','開盤、盤前、盤後與 24H 夜盤皆取用真實美股市場報價。','metadata'));
}

async function refreshStatus() {
  liveStatus=await getLiveStatus();
  if (panel==='mode') showModes();
}

function switchMode(next: Mode) {
  if (mode!==next) {
    mode=next; latestOrder=''; pendingLiveId=''; sendingUntil=0; requestedFinish=false;
    summarySceneApplied = false;
    if (next !== 'holiday' && activeScene === 'taipei') activeScene = 'floor';
    if (next==='live') client.connect(); else { client.close(); void pollQuotes(); }
  }
  closePanel(); render();
}

get('mode').onclick=()=>openPanel('mode');
get('hud-session').onclick=()=>openPanel('mode');
get('fullscreen-btn').onclick=()=>toggleImmersive();
get('top-fullscreen').onclick=()=>toggleImmersive();
get('enter').onclick=()=>{
  if (roomTarget) handleInteract(roomTarget.id);
  else if (activeScene === 'floor') openPanel('terminal');
  else setScene('floor');
};
get('quick-terminal').onclick=()=>openPanel('terminal');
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
get('btn-taipei').onclick=()=>handleInteract('taipei-door');
get('btn-boba').onclick=()=>handleInteract('boba');
get('btn-chicken').onclick=()=>handleInteract('chicken');
get('btn-claw').onclick=()=>handleInteract('claw');
get('btn-scooter').onclick=()=>handleInteract('scooter');
get('btn-back-floor').onclick=()=>handleInteract('floor-door');

window.addEventListener('keydown', event => {
  const el = event.target;
  const isEditable = el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  if (event.altKey || event.metaKey || event.ctrlKey || event.repeat) return;
  if (event.key === 'Shift' && !isEditable) {
    event.preventDefault();
    if (panel === 'pk' && dialog.open) closePanel();
    else if (!dialog.open) openPanel('pk');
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
  });
} catch (error) { get('fallback').hidden=false; console.error('3D room unavailable',error); }

render();
void pollQuotes();
window.setInterval(() => { void pollQuotes(); }, 3500);
window.setInterval(() => {
  if (!document.hidden && activeScene === 'floor' && !dialog.open) {
    npcVariants.buffett++;
    render();
  }
}, 16000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) void pollQuotes(); });

window.setInterval(()=>{
  const now = Date.now();
  if (mode === 'auto') {
    const nextSession = classifyUsSession(now);
    const changed = nextSession.session !== sessionInfo.session;
    sessionInfo = nextSession;
    if (!sessionInfo.tradable) {
      autoEngine.setMarket('closed', now);
    } else if (autoSeeded && latestUpstreamQuotes && !autoEngine.snapshot().settled) {
      if (changed) void pollQuotes();
      // Keep quote freshness alive across minor HTTP poll jitter while real upstream data is fresh.
      if (now - lastQuotesSuccessAt < 25_000 && now - lastAutoTickTime >= 9000) {
        const tickTime = Math.max(now, lastAutoTickTime + 1);
        lastAutoTickTime = tickTime;
        autoEngine.setMarket('open', tickTime);
        for (const [symbol, q] of Object.entries(latestUpstreamQuotes)) {
          if (!symbol.startsWith('^') && q && Number.isFinite(q.price) && q.price > 0) {
            autoEngine.tick({ symbol, price: q.price, time: tickTime }, tickTime);
          }
        }
        const extras = new Set<SymbolId>([stock, ...heldSymbols(autoEngine.snapshot())]);
        for (const sym of extras) {
          if (!latestUpstreamQuotes[sym] && liveMarks[sym] > 0) {
            autoEngine.tick({ symbol: sym, price: liveMarks[sym]!, time: tickTime }, tickTime);
          }
        }
      }
    }
  }
  render();
},1000);
window.addEventListener('resize',render);
