import { createRoom } from './room';
import type { RoomTarget } from './room';
import { TradingEngine, practiceTicks, SYMBOLS, QUOTE_FRESH_MS } from './engine';
import type { Order, Side, Snapshot, SymbolId } from './engine';
import { getLiveStatus, LiveClient } from './live';
import type { LiveStatus, LivePhase } from './live';
import {
  ComedyDirector,
  createComedyStats,
  drawFortune,
  evaluateShiftRoast,
  flipDestinyCoin,
  getNpcReaction,
} from './comedy';
import type { InteractId, NpcId, NpcState, SceneId } from './comedy';
import { SoundBoard } from './sfx';

type Panel = 'terminal' | 'book' | 'finish' | 'summary' | 'help' | 'mode' | 'fortune';
type Mode = 'closes' | 'practice' | 'live';
const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const dialog = get<HTMLDialogElement>('dialog');
const content = get('dialog-content');
const companies: Record<SymbolId, string> = { AAPL: 'Apple Inc.', MSFT: 'Microsoft', NVDA: 'NVIDIA' };
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const marketClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const clock = (time: number) => marketClock.format(time) + ' ET';
const signed = (value: number) => (value < 0 ? '−' : '+') + usd.format(Math.abs(value));
const percent = (change: number) => (change < 0 ? '−' : '+') + Math.abs(change).toFixed(2) + '%';
const money = (value?: number) => value === undefined ? '—' : usd.format(value);
const closeBase = import.meta.env.VITE_LIVE_BASE_URL?.trim();
type CloseRow = {date:string; prices:Record<SymbolId,number>};
// Unadjusted regular-session closes, ascending by US trading date.
const closeHistory: CloseRow[] = [
  {date:'2026-11-20',prices:{AAPL:342.56,MSFT:484.52,NVDA:125.53}},
  {date:'2026-11-23',prices:{AAPL:349.08,MSFT:492.50,NVDA:165.05}},
  {date:'2026-11-24',prices:{AAPL:354.07,MSFT:496.13,NVDA:155.38}},
  {date:'2026-11-25',prices:{AAPL:355.58,MSFT:489.93,NVDA:149.30}},
  {date:'2026-11-27',prices:{AAPL:358.54,MSFT:492.85,NVDA:150.49}},
];
const latestClose = () => closeHistory[closeHistory.length-1];
let closesFromFeed = false;
async function refreshClosingPrices() {
  if (!closeBase || document.hidden) return;
  try {
    const response = await fetch(closeBase.replace(/\/$/, '') + '/api/closes', {cache:'no-store', signal:AbortSignal.timeout(8000)});
    if (!response.ok) return;
    const data = await response.json();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || data.date < latestClose().date ||
        !SYMBOLS.every(s => Number.isFinite(data.prices?.[s]) && data.prices[s] > 0)) return;
    if (latestClose().date === data.date) closeHistory.pop();
    closeHistory.push({date:data.date,prices:data.prices});
    if (closeHistory.length > 5) closeHistory.shift();
    closesFromFeed = true;
    render();
  } catch { /* Keep the last verified date and all three prices together. */ }
}
if (closeBase) {
  void refreshClosingPrices();
  window.setInterval(refreshClosingPrices, 15 * 60000);
  document.addEventListener('visibilitychange', refreshClosingPrices);
}
const orderNames = { filled: '已成交', pending: '等待成交', rejected: '已退單', cancelled: '已取消' };
const orderSide = (side: Side) => side === 'buy' ? '買入' : '賣出';
const node = (tag: string, value: string, cls?: string) => {
  const element = document.createElement(tag);
  element.textContent = value;
  if (cls) element.className = cls;
  return element;
};

let practice = new TradingEngine();
let step = 0;
let mode: Mode = 'closes';
let panel: Panel | null = null;
let stock: SymbolId = 'AAPL';
let side: Side = 'buy';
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
const anchor: Record<Mode, Partial<Record<SymbolId, number>>> = { practice: {}, live: {}, closes: {} };
let practiceBasis = {prices:latestClose().prices, step:79};
let practiceStarted = false;

// Comedy expansion state
const director = new ComedyDirector();
const sfx = new SoundBoard();
let stats = createComedyStats();
let caffeineStacks = 0;
let activeScene: SceneId = 'floor';
let roomTarget: RoomTarget = null;
let panicAlarmUntil = 0;
let summarySceneApplied = false;
let currentWhisper = '';
let whisperUntil = 0;
let lastInternTalkAt = 0;
const npcVariants: Record<NpcId, number> = { kevin: 0, ahzhe: 0, auntie: 0, kai: 0, senpai: 0 };
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const sceneMeta: Record<SceneId, { kicker: string; title: string; location: string }> = {
  floor: { kicker: 'FIRST-PERSON VIEW · 42F', title: '紐約交易室', location: 'NEW YORK, NY · 42F' },
  rooftop: { kicker: 'VIP COOL-DOWN ZONE', title: '天台吹風區', location: 'ROOFTOP · WINDY' },
  yacht: { kicker: 'PROFIT CELEBRATION', title: '華爾街私人遊艇', location: 'HUDSON RIVER · VIP' },
  park: { kicker: 'BUDGET HOUSING', title: '中央公園紙箱區', location: 'CENTRAL PARK · BENCH #4' },
};

function seedPractice() {
  practice = new TradingEngine();
  director.reset();
  practiceBasis = {prices:latestClose().prices, step:79};
  anchor.practice = {};
  const now = Date.now();
  for (step = 0; step < 80; step++) {
    const time = now - (79 - step) * 1000;
    for (const tick of practiceTicks(step, time, practiceBasis)) practice.tick(tick, time);
  }
}
seedPractice();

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
const current = () => mode === 'live' ? liveAccount : practice.snapshot();
const showingCloses = () => mode === 'closes' || (mode === 'live' && liveStatus?.market === 'closed');
function source() { return mode === 'live' ? liveStatus?.source || '授權即時行情' : '自建模擬行情'; }
function marketInfo() {
  if (mode === 'closes') return '真實收盤行情';
  if (mode === 'practice') return '模擬練習';
  if (livePhase === 'expired') return '本輪連線已到期';
  if (livePhase !== 'connected') return livePhase === 'reconnecting' ? '即時模式 · 重新連線中' : '即時模式 · 連線中';
  if (liveStatus?.market === 'closed') return '即時模式 · 休市';
  if (liveStatus?.connection !== 'online' || liveStatus.market !== 'open') return '即時模式 · 等待行情';
  return '即時模式 · 盤中';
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
const emblems: Record<SymbolId,string> = {
  AAPL: '<span class="stock-emblem" aria-hidden="true">a</span>',
  MSFT: '<span class="stock-emblem msft" aria-hidden="true"><span class="windows-logo"><i></i><i></i><i></i><i></i></span></span>',
  NVDA: '<span class="stock-emblem nvda" aria-hidden="true">N</span>',
};
for (const symbol of SYMBOLS) {
  const row = document.createElement('button');
  row.className = 'stock-row'; row.setAttribute('aria-label', '開啟 '+symbol+' 交易終端');
  row.innerHTML = emblems[symbol] + '<span class="stock-label"><strong>'+symbol+'</strong><small>'+companies[symbol]+'</small></span><canvas class="spark" id="spark-'+symbol+'" aria-hidden="true"></canvas><span class="stock-values"><strong id="price-'+symbol+'">—</strong><small id="change-'+symbol+'">—</small></span>';
  row.onclick = () => { stock = symbol; openPanel('terminal'); };
  get('watch-list').append(row);
}
function tradeBlock(account?: Snapshot) {
  if (showingCloses()) return '收盤行情僅供查看';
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
  if (showingCloses()) {
    const last = latestClose(), history = closeHistory.map(day=>day.prices[symbol]);
    const price = last.prices[symbol], previous = history.at(-2);
    return {price, history, change:previous ? (price/previous-1)*100 : undefined,
      time:Date.parse(last.date), marketDate:last.date, referenceOnly:true, source:'SESSION CLOSE'};
  }
  const tick = account?.quotes[symbol];
  if (!tick) return undefined;
  const history = account!.history[symbol].map(t=>t.price);
  anchor[mode][symbol] ??= history[0] ?? tick.price;
  return {...tick,history,change:changeFor(account,symbol), referenceOnly:false,marketDate:'',
    source:mode==='practice'?'SIMULATION':source()};
}

function buildNpcStates(account: Snapshot | undefined): Record<NpcId, NpcState> {
  const ctx = {
    account,
    mode,
    scene: activeScene,
    internCall: director.latestInternCall,
  };
  return {
    kevin: getNpcReaction('kevin', { ...ctx, variant: npcVariants.kevin }),
    ahzhe: getNpcReaction('ahzhe', { ...ctx, variant: npcVariants.ahzhe }),
    auntie: getNpcReaction('auntie', { ...ctx, variant: npcVariants.auntie }),
    kai: getNpcReaction('kai', { ...ctx, variant: npcVariants.kai }),
    senpai: getNpcReaction('senpai', { ...ctx, variant: npcVariants.senpai }),
  };
}

function submitOrder(targetSymbol: SymbolId, targetSide: Side, quantity: number, silentSuccess = false): boolean {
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
    practice.submit(order);
  }
  latestOrder = order.id;
  sendingUntil = Date.now() + 650;
  return true;
}

function renderComedyHud(account: Snapshot | undefined) {
  const now = Date.now();
  if (caffeineStacks > 0 && now >= stats.caffeineUntil) caffeineStacks = 0;

  // News bar (practice mode only)
  const newsBar = get('news-bar');
  newsBar.hidden = mode !== 'practice';
  if (mode === 'practice') {
    if (!director.latestNews) director.nextFakeNews();
    const news = director.latestNews!;
    const tag = get('news-tag');
    tag.textContent = news.tag;
    tag.className = 'news-pill ' + (news.impact > 0 ? 'up' : news.impact < 0 ? 'down' : '');
    get('news-text').textContent = news.headline;
  }

  // Mute button & active buffs
  get('mute-btn').textContent = sfx.muted ? '🔇 靜音中' : '🔊 音效';
  const chips = get('buff-chips');
  chips.replaceChildren();
  if (stats.woodfishHits > 0) chips.append(node('span', '🪵 功德 ' + stats.woodfishHits, 'buff-chip'));
  if (caffeineStacks > 0) {
    chips.append(node('span', '⚡ 咖啡 x' + caffeineStacks + (caffeineStacks >= 3 ? '（手抖）' : ''), 'buff-chip'));
  }
  if (stats.panicArmed) chips.append(node('span', '🚨 PANIC 已掀蓋', 'buff-chip hot'));

  // Panic overlay
  get('panic-overlay').hidden = now >= panicAlarmUntil;

  // Scene labels
  const meta = sceneMeta[activeScene];
  get('scene-kicker').textContent = meta.kicker;
  get('scene-title').textContent = meta.title;
  get('scene-location').textContent = meta.location;

  // Whisper / Intern call banner
  const whisperEl = get('npc-whisper');
  const internText = mode === 'practice' && director.latestInternCall
    ? '📢 冥燈阿哲：' + director.latestInternCall.speech
    : '';
  const shownWhisper = now < whisperUntil ? currentWhisper : internText;
  whisperEl.hidden = !shownWhisper;
  if (shownWhisper) whisperEl.textContent = shownWhisper;

  // Contextual primary E button + quick terminal button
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
    get('enter-label').textContent = '返回交易室';
    quickTerm.hidden = false;
    enterBtn.title = '點擊返回 42F 交易室';
  }

  // Gag strip state
  get('btn-panic').classList.toggle('armed', stats.panicArmed);
  get('btn-scene').textContent = activeScene === 'floor' ? '🌬️ 去天台' : '🏢 回交易室';

  // Sync 3D world
  const allNpcStates = buildNpcStates(account);
  const tickerText = mode === 'practice' && director.latestNews
    ? director.latestNews.headline
    : activeScene === 'floor'
      ? '走近同事、金牛祭壇、碎紙機或桌邊道具按 E 互動！'
      : meta.title;
  room?.setComedyState({
    scene: activeScene,
    npcStates: allNpcStates,
    tickerText,
    panicArmed: stats.panicArmed,
    panicAlarmUntil,
    caffeineLevel: caffeineStacks,
    pnl: account?.pnl ?? 0,
    reducedMotion: reducedMotion(),
  });
}

function render() {
  const account = current();
  const quotes: Record<string, NonNullable<ReturnType<typeof displayedQuote>>> = {};
  let last = 0;
  for (const symbol of SYMBOLS) {
    const quote = displayedQuote(account,symbol);
    if (quote) {
      quotes[symbol] = quote;
      last = Math.max(last, quote.time);
    }
    const change = quote?.change;
    get('price-'+symbol).textContent = money(quote?.price);
    const label = get('change-'+symbol);
    label.textContent = change === undefined ? '—' : percent(change);
    label.className = change === undefined ? '' : change >= 0 ? 'up' : 'down';
    draw(get<HTMLCanvasElement>('spark-'+symbol),quote?.history ?? [],(change ?? 0)>=0);
  }
  room?.setQuotes(quotes,stock);
  const reference = showingCloses();
  get('quote-time').textContent = reference ? latestClose().date+' 美東' : last ? clock(last) : '— ET';
  get('watch-columns').textContent = reference ? '收盤價 / 較上筆收盤' : mode === 'practice' ? '模擬成交 / 本輪漲跌' : '最新成交 / 本輪漲跌';
  get('watch-series').textContent = reference ? '近 '+closeHistory.length+' 筆收盤' : '本輪走勢';
  const link=get<HTMLAnchorElement>('close-source');
  link.hidden=!reference;
  link.href=closesFromFeed?'https://massive.com/docs/rest/stocks/aggregates/daily-ticker-summary':'https://www.financecharts.com/compare/NVDA%2CAAPL%2CMSFT/summary/price';
  get('mode-label').textContent = marketInfo();
  get('feed-name').textContent = reference ? '真實收盤' : source();
  get('equity').textContent = money(account?.equity);
  get('cash').textContent = money(account?.cash);
  get('holdings').textContent = money(account ? account.equity-account.cash : undefined);
  get('pnl').textContent = account ? signed(account.pnl) : '—';
  get('pnl').className = account?.pnl ? (account.pnl > 0 ? 'up' : 'down') : '';
  get('finish').firstChild!.textContent = account?.settled ? '本輪結算 ' : '結束本輪 ';
  get<HTMLButtonElement>('finish').disabled = !account || mode==='closes';
  renderComedyHud(account);
  if (panel === 'terminal') renderTerminal();
  if (panel === 'book' || panel === 'summary') renderBook();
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
  terminal: ['ORDER TERMINAL','交易終端'], book: ['LEDGER','我的帳本'],
  finish: ['END OF SHIFT','結束本輪交易？'], summary: ['SHIFT SUMMARY','本輪結算'],
  help: ['CONTROLS','操作指南'], mode: ['MARKET FEED','行情模式'],
  fortune: ['BULL ALTAR','華爾街金牛靈籤'],
};
function action(label: string, fn:()=>void, primary=false) {
  const b = node('button',label,primary?'primary':'secondary') as HTMLButtonElement;
  b.onclick = fn; return b;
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

function openPanel(next: Panel) {
  room?.setEnabled(false);
  if (document.pointerLockElement) document.exitPointerLock();
  panel = next; content.replaceChildren();
  get('dialog-eyebrow').textContent = headings[next][0]; get('dialog-title').textContent = headings[next][1];
  if (!dialog.open) dialog.showModal();
  if (next === 'terminal') setupTerminal();
  if (next === 'book' || next === 'summary') renderBook();
  if (next === 'fortune') renderFortune();
  if (next === 'finish') {
    content.append(node('p','以最近一筆有效成交價計算持股市值，並取消尚未成交的委託。你可以在結算後回顧每筆交易並領取 HR 評價。','dialog-copy'));
    const buttons = node('div','','dialog-actions');
    buttons.append(action('繼續交易',closePanel),action('確認收班',()=>{
      if (mode === 'practice') { practice.settle(); openPanel('summary'); render(); }
      else if (client.finish()) { requestedFinish = true; toast('已送出結算要求'); }
      else toast('請等待即時連線恢復');
    },true)); content.append(buttons);
  }
  if (next === 'help') {
    content.innerHTML = '<ol class="guide-list"><li>點擊房間進入第一人稱視角。用 WASD 移動、滑鼠轉頭，Esc 釋放游標；也可拖曳場景環視。</li><li>走近交易桌、同事 NPC、左後方「茶水間與金牛祭壇」、右後方「老闆魚缸室碎紙機」或正後方「天台逃生門」，瞄準目標按 E 即可互動。</li><li>桌邊還有四大舒壓神器：敲電子木魚積功德、喝咖啡加速兼手抖、擲命運硬幣隨機下單，以及雙擊 PANIC 大紅鈕全倉清倉！</li><li>模擬練習模式下，實習生「冥燈阿哲」喊買那檔高機率反轉，且會持續推播荒謬財經快訊；按「結束本輪」還會獲得毒舌職稱與專屬結局現場。</li></ol>';
  }
  if (next === 'mode') { showModes(); void refreshStatus(); }
}

function triggerCoinFlip() {
  stats.coinFlips += 1;
  sfx.play('coin');
  room?.triggerPropAnim('coin');
  const outcome = flipDestinyCoin();
  const account = current();
  if (mode === 'closes' || showingCloses()) {
    const note = outcome === 'edge'
      ? '🪙 奇蹟！硬幣竟然直立在桌縫！請切換到「模擬練習」讓老天幫你操盤！'
      : `🪙 硬幣擲出${outcome === 'heads' ? '正面（買進！）' : '反面（賣出！）'} — 快切換到「模擬練習」模式就能自動下單！`;
    spawnFx(outcome === 'edge' ? '🪙 硬幣直立！' : outcome === 'heads' ? '🪙 正面：看漲' : '🪙 反面：看跌');
    toast(note);
    render();
    return;
  }

  if (outcome === 'edge') {
    spawnFx('🪙 硬幣直立！天意收班！');
    toast('🪙 奇蹟！硬幣直立在桌縫！天意叫你立刻收班下班！');
    if (mode === 'practice' && !practice.snapshot().settled) {
      practice.settle();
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
  if (mode === 'closes' || showingCloses()) {
    spawnFx('🚨 警報測試！（無持股）');
    toast('🚨 警報測試成功！（目前為收盤觀摩模式，無法賣出持股）');
    render();
    return;
  }
  const account = current();
  if (!account || account.settled) {
    toast('🚨 本輪已結束，沒有持股可以恐慌性倒貨！');
    render();
    return;
  }
  const held = SYMBOLS.filter(s => account.positions[s] > 0);
  if (!held.length) {
    spawnFx('🚨 一股都沒有在慌什麼？');
    toast('🚨 Kevin：「你手上一股都沒有是在恐慌什麼啦？！」');
    render();
    return;
  }
  let submitted = 0;
  for (const sym of held) {
    const order = { id: crypto.randomUUID(), symbol: sym, side: 'sell' as const, quantity: account.positions[sym] };
    if (mode === 'live') {
      if (client.submit(order)) { pendingLiveId = order.id; submitted += 1; }
    } else {
      practice.submit(order);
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
    case 'rooftop-door': {
      const pnl = current()?.pnl ?? 0;
      sfx.play('talk');
      setScene('rooftop');
      toast(
        pnl < 0
          ? '🟢 已進入 VIP 冷靜天台，吹吹風再回座位凹單吧。'
          : '🌬️ 保全廣播：「帳戶還沒賠錢就跑來天台吹風？當心被記薪水小偷！」',
      );
      return;
    }
    case 'floor-door':
      sfx.play('talk');
      setScene('floor');
      toast('🏢 已返回 42F 紐約交易室，繼續操盤！');
      return;
    case 'shout':
      sfx.play('shout');
      spawnFx('📢 「還——我——本——金——！！」');
      toast('🏙️ 對面摩天大樓傳來回音：「不——可——能——（再去買 NVDA 吧）」');
      return;
    case 'champagne':
      sfx.play('pop');
      room?.triggerPropAnim('champagne');
      spawnFx('🍾 碰！香檳噴發 · 財富自由！');
      toast('🍾 Kevin：「老闆英明！這瓶香檳記在公司公帳上！」');
      return;
    case 'cardboard':
      sfx.play('paper');
      spawnFx('📦 防風係數 A+ · 免費入住');
      toast('📦 試躺報告：雙層瓦楞紙箱保暖抗跌，比你剛剛買的股票穩多了。');
      return;
    case 'npc-kevin':
    case 'npc-ahzhe':
    case 'npc-auntie':
    case 'npc-kai':
    case 'npc-senpai': {
      const npcId = id.slice(4) as NpcId;
      npcVariants[npcId] += 1;
      if (npcId === 'ahzhe' && mode === 'practice' && Date.now() - lastInternTalkAt > 4000) {
        director.nextInternCall();
        lastInternTalkAt = Date.now();
      }
      const npc = buildNpcStates(current())[npcId];
      sfx.play('talk');
      setWhisper(`${npc.name}：${npc.line}`, 8000);
      toast(`${npc.name}：「${npc.line}」`);
      render();
      return;
    }
  }
}

function setupTerminal() {
  content.innerHTML = '<div class="symbols" id="symbols"></div><div class="instrument"><div><small id="instrument-name"></small><strong id="instrument-price"></strong></div><span id="instrument-meta"></span></div><canvas class="chart" id="chart" aria-label="本輪成交價走勢"></canvas><form id="order-form"><div class="sides" id="sides"></div><div class="order-grid"><label for="quantity">委託股數<input type="number" id="quantity" min="1" step="1" value="1" required inputmode="numeric"></label><button type="submit" class="primary" id="submit-order"></button></div></form><p class="account-mini" id="account-mini"></p><p class="order-info" id="order-info" role="status"></p><div class="terminal-gags" id="terminal-gags"></div>';
  for (const symbol of SYMBOLS) {
    const b = action(symbol,()=>{ stock=symbol; render(); });
    b.dataset.stock = symbol; get('symbols').append(b);
  }
  const startPractice = action('進入模擬交易',()=>{
    switchMode('practice');
    openPanel('terminal');
  },true);
  startPractice.id='terminal-practice';
  content.append(startPractice);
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
    if (Date.now() < sendingUntil || pendingLiveId || tradeBlock(current())) return;
    const quantity = get<HTMLInputElement>('quantity').valueAsNumber;
    if (!Number.isSafeInteger(quantity) || quantity < 1) { toast('請輸入正整數股數'); return; }
    const order = {id:crypto.randomUUID(),symbol:stock,side,quantity};
    if (mode === 'live') {
      if (!client.submit(order)) { toast('無法送單，請確認行情連線'); return; }
      pendingLiveId = order.id;
    } else practice.submit(order);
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
  const account=current(), quote=displayedQuote(account,stock), change=quote?.change;
  const reference=showingCloses();
  get('dialog-title').textContent = reference ? '收盤行情' : mode==='practice' ? '模擬交易終端' : '交易終端';
  get('dialog-eyebrow').textContent = reference ? 'CLOSING PRICES' : 'ORDER TERMINAL';
  get('order-form').hidden=reference;
  get('terminal-practice').hidden=!reference;
  get('symbols').querySelectorAll('button').forEach(b=>b.classList.toggle('chosen',b.dataset.stock===stock));
  get('sides').querySelectorAll('button').forEach(b=>b.classList.toggle('chosen',b.dataset.side===side));
  get('instrument-name').textContent = stock+' / '+companies[stock];
  get('instrument-price').textContent = money(quote?.price);
  const meta = get('instrument-meta'); meta.replaceChildren(node('span',change === undefined ? '—' : percent(change),(change ?? 0)>=0?'up':'down'),node('small',quote ? reference ? quote.marketDate+' 美東' : clock(quote.time) : '等待成交'));
  const chart=get<HTMLCanvasElement>('chart');
  chart.setAttribute('aria-label',reference?'近五筆正常時段收盤價走勢':'本輪成交價走勢');
  draw(chart,quote?.history??[],(change??0)>=0,true);
  if (reference) {
    get('account-mini').textContent = '正常交易時段收盤 · 美元／股';
    get('order-info').textContent = '走勢期間 '+closeHistory[0].date+' 至 '+latestClose().date+'（美東）';
    return;
  }
  get('account-mini').textContent = source()+' · 可用 '+money(account?.cash)+' · 持有 '+(account?.positions[stock] ?? '—')+' 股';
  const block=tradeBlock(account), order=account?.orders.find(o=>o.id===latestOrder);
  const submit = get<HTMLButtonElement>('submit-order');
  submit.textContent = '確認'+orderSide(side);
  submit.disabled = !!block || !!pendingLiveId || order?.status==='pending' || Date.now()<sendingUntil;
  get('order-info').textContent = block || (pendingLiveId ? '委託已送出，等待伺服器確認' : order ? orderDescription(order) : '市價單將以送出後的下一筆有效成交價執行。');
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

  content.append(node('p',(mode==='closes'?'練習帳本':source())+' · 淨值 '+money(account.equity)+' · 本輪損益 '+signed(account.pnl),'metadata'));
  content.append(node('h3','持股','book-title'));
  const held = SYMBOLS.filter(s=>account.positions[s]>0);
  if (!held.length) content.append(node('p','目前沒有持股。','empty'));
  for (const symbol of held) {
    const row=node('div','','book-row'); row.append(node('strong',symbol),node('span',account.positions[symbol]+' 股 · '+money(account.positions[symbol]*(account.quotes[symbol]?.price??0)))); content.append(row);
  }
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
  if (mode==='practice') seedPractice();
  else { anchor.live={}; liveAccount=undefined; client.newSession(); }
  room?.reset(); render();
}
function showModes() {
  if (panel!=='mode') return;
  content.replaceChildren();
  const practiceButton=action('模擬練習',()=>switchMode('practice')); practiceButton.classList.add('mode-choice');
  practiceButton.append(node('small','自建美股價格序列＋胡說八道新聞與冥燈阿哲反指標，隨時練習買賣。'));
  const liveButton=action('盤中即時行情',()=>{
    if (mode==='live' && livePhase==='expired') { restart(); closePanel(); }
    else switchMode('live');
  });
  liveButton.classList.add('mode-choice'); liveButton.disabled=!liveStatus?.available;
  const detail = liveStatus?.available
    ? (livePhase==='expired'?'上輪連線已到期，點此建立新帳戶。':liveStatus.source+' · '+(liveStatus.market==='closed'?'休市':liveStatus.market==='open'?'正常交易時段':'等待市場狀態'))
    : liveStatus?.reason || '正在確認即時行情服務。';
  liveButton.append(node('small',detail));
  const closeButton=action('真實收盤行情',()=>switchMode('closes'));
  closeButton.classList.add('mode-choice'); closeButton.append(node('small',latestClose().date+' 美東 · 查看已核實的收盤價與走勢。'));
  content.append(closeButton,practiceButton,liveButton,node('p','練習與即時模式各自計算現金、持股與損益。','metadata'));
}
async function refreshStatus() {
  liveStatus=await getLiveStatus();
  if (panel==='mode') showModes();
}
function switchMode(next: Mode) {
  if (mode!==next) {
    mode=next; latestOrder=''; pendingLiveId=''; sendingUntil=0; requestedFinish=false;
    summarySceneApplied = false;
    activeScene = 'floor';
    room?.reset();
    if (next==='practice' && !practiceStarted) {seedPractice(); practiceStarted=true;}
    if (next==='live') client.connect(); else client.close();
  }
  closePanel(); render();
}

get('mode').onclick=()=>openPanel('mode');
get('enter').onclick=()=>{
  if (roomTarget) handleInteract(roomTarget.id);
  else if (activeScene === 'floor') openPanel('terminal');
  else setScene('floor');
};
get('quick-terminal').onclick=()=>openPanel('terminal');
get('help').onclick=()=>openPanel('help');
get('book').onclick=()=>openPanel('book');
get('nav-book').onclick=event=>{event.preventDefault(); openPanel('book');get('nav-book').classList.add('nav-active');get('nav-floor').classList.remove('nav-active');};
get('finish').onclick=()=>openPanel(current()?.settled?'summary':'finish');
get('mute-btn').onclick=()=>{ sfx.toggleMute(); render(); };
get('news-next').onclick=()=>{
  const ev = director.nextFakeNews();
  sfx.play('talk');
  spawnFx('📰 ' + ev.tag);
  render();
};
get('btn-woodfish').onclick=()=>handleInteract('woodfish');
get('btn-coffee').onclick=()=>handleInteract('coffee');
get('btn-coin').onclick=()=>handleInteract('coin');
get('btn-panic').onclick=()=>handleInteract('panic');
get('btn-scene').onclick=()=>{
  if (activeScene === 'floor') handleInteract('rooftop-door');
  else handleInteract('floor-door');
};

try {
  room=createRoom(get('room'),{
    onInteract: handleInteract,
    onTargetChange: next => {
      roomTarget = next;
      renderComedyHud(current());
    },
    onLookMode:locked=>{get('crosshair').hidden=!locked;},
  });
} catch (error) { get('fallback').hidden=false; console.error('3D room unavailable',error); }
render();
window.setInterval(()=>{
  if (mode==='practice' && !practice.snapshot().settled) {
    const now=Date.now();
    director.stepModifiers();
    if (step % 18 === 0) {
      const news = director.nextFakeNews();
      spawnFx('📰 ' + news.tag);
    }
    if (step % 24 === 9) {
      const call = director.nextInternCall();
      setWhisper('冥燈阿哲：' + call.speech, 9000);
    }
    const ticks = director.applyToTicks(practiceTicks(step++,now,practiceBasis));
    for (const tick of ticks) practice.tick(tick,now);
  }
  render();
},1000);
window.addEventListener('resize',render);
