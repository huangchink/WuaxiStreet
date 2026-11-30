import { createRoom } from './room';
import { TradingEngine, practiceTicks, SYMBOLS, QUOTE_FRESH_MS } from './engine';
import type { Order, Side, Snapshot, SymbolId } from './engine';
import { getLiveStatus, LiveClient } from './live';
import type { LiveStatus, LivePhase } from './live';

type Panel = 'terminal' | 'book' | 'finish' | 'summary' | 'help' | 'mode';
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

function seedPractice() {
  practice = new TradingEngine();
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
  if (panel === 'terminal') renderTerminal();
  if (panel === 'book' || panel === 'summary') renderBook();
}
function closePanel() { if (dialog.open) dialog.close(); }
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  panel = null; room?.setEnabled(true);
  get('nav-floor').classList.add('nav-active'); get('nav-book').classList.remove('nav-active');
});
dialog.addEventListener('click', event => { if (event.target === dialog) closePanel(); });
get('close').onclick = closePanel;
const headings = {
  terminal: ['ORDER TERMINAL','交易終端'], book: ['LEDGER','我的帳本'],
  finish: ['END OF SHIFT','結束本輪交易？'], summary: ['SHIFT SUMMARY','本輪結算'],
  help: ['CONTROLS','操作指南'], mode: ['MARKET FEED','行情模式'],
};
function action(label: string, fn:()=>void, primary=false) {
  const b = node('button',label,primary?'primary':'secondary') as HTMLButtonElement;
  b.onclick = fn; return b;
}
function openPanel(next: Panel) {
  room?.setEnabled(false);
  if (document.pointerLockElement) document.exitPointerLock();
  panel = next; content.replaceChildren();
  get('dialog-eyebrow').textContent = headings[next][0]; get('dialog-title').textContent = headings[next][1];
  if (!dialog.open) dialog.showModal();
  if (next === 'terminal') setupTerminal();
  if (next === 'book' || next === 'summary') renderBook();
  if (next === 'finish') {
    content.append(node('p','以最近一筆有效成交價計算持股市值，並取消尚未成交的委託。你可以在結算後回顧每筆交易。','dialog-copy'));
    const buttons = node('div','','dialog-actions');
    buttons.append(action('繼續交易',closePanel),action('確認收班',()=>{
      if (mode === 'practice') { practice.settle(); openPanel('summary'); render(); }
      else if (client.finish()) { requestedFinish = true; toast('已送出結算要求'); }
      else toast('請等待即時連線恢復');
    },true)); content.append(buttons);
  }
  if (next === 'help') {
    content.innerHTML = '<ol class="guide-list"><li>點擊房間進入第一人稱視角。用 WASD 移動、滑鼠轉頭，Esc 釋放游標；也可拖曳場景環視。</li><li>走近交易桌按 E，或點「使用交易終端」。選股票、輸入整股數量，再確認買賣。</li><li>市價單按下一筆有效成交價執行。從「我的帳本」可查詢成交價格、持股與退單原因。</li><li>點「結束本輪」結算損益。模擬練習隨時可玩，每輪提供 10,000 美元虛擬現金。</li></ol>';
  }
  if (next === 'mode') { showModes(); void refreshStatus(); }
}

function setupTerminal() {
  content.innerHTML = '<div class="symbols" id="symbols"></div><div class="instrument"><div><small id="instrument-name"></small><strong id="instrument-price"></strong></div><span id="instrument-meta"></span></div><canvas class="chart" id="chart" aria-label="本輪成交價走勢"></canvas><form id="order-form"><div class="sides" id="sides"></div><div class="order-grid"><label for="quantity">委託股數<input type="number" id="quantity" min="1" step="1" value="1" required inputmode="numeric"></label><button type="submit" class="primary" id="submit-order"></button></div></form><p class="account-mini" id="account-mini"></p><p class="order-info" id="order-info" role="status"></p>';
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
    buttons.append(action('開始新的一輪',()=>{ restart(); closePanel(); },true)); content.append(buttons);
  }
}
function restart() {
  latestOrder=''; pendingLiveId=''; sendingUntil=0;
  if (mode==='practice') seedPractice();
  else { anchor.live={}; liveAccount=undefined; client.newSession(); }
  room?.reset(); render();
}
function showModes() {
  if (panel!=='mode') return;
  content.replaceChildren();
  const practiceButton=action('模擬練習',()=>switchMode('practice')); practiceButton.classList.add('mode-choice');
  practiceButton.append(node('small','自建美股價格序列，可隨時練習買賣。'));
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
    mode=next; latestOrder=''; pendingLiveId=''; sendingUntil=0; requestedFinish=false; room?.reset();
    if (next==='practice' && !practiceStarted) {seedPractice(); practiceStarted=true;}
    if (next==='live') client.connect(); else client.close();
  }
  closePanel(); render();
}
get('mode').onclick=()=>openPanel('mode');
get('enter').onclick=()=>openPanel('terminal');
get('help').onclick=()=>openPanel('help');
get('book').onclick=()=>openPanel('book');
get('nav-book').onclick=event=>{event.preventDefault(); openPanel('book');get('nav-book').classList.add('nav-active');get('nav-floor').classList.remove('nav-active');};
get('finish').onclick=()=>openPanel(current()?.settled?'summary':'finish');
try {
  room=createRoom(get('room'),{
    onInteract:()=>openPanel('terminal'),
    onProximity:near=>{get('enter').title=near?'按 E 使用交易終端':'點擊可直接使用交易終端，或走近交易桌按 E';},
    onLookMode:locked=>{get('crosshair').hidden=!locked;},
  });
} catch (error) { get('fallback').hidden=false; console.error('3D room unavailable',error); }
render();
window.setInterval(()=>{
  if (mode==='closes') return;
  if (mode==='practice' && !practice.snapshot().settled) {
    const now=Date.now(); for (const tick of practiceTicks(step++,now,practiceBasis)) practice.tick(tick,now);
  }
  render();
},1000);
window.addEventListener('resize',render);
