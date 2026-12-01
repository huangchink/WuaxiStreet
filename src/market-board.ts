import { displaySymbol, getTwInstrument } from './tw-universe.ts';

// Component order follows the game's market-cap directory, one share class per US company.
// Yahoo Finance unadjusted daily bars for the completed US session on 2026-11-27.
const instruments = [
  ['AAPL', '蘋果', 358.54, 0.83], ['MSFT', '微軟', 492.85, 0.60],
  ['NVDA', '輝達', 150.49, 0.80], ['GOOGL', 'Alphabet', 274.96, 0.68],
  ['AMZN', '亞馬遜', 254.12, 3.96], ['SPCX', 'SpaceX', 133.59, 4.83],
  ['META', 'Meta', 628.96, 3.13], ['TSLA', '特斯拉', 400, 5.22],
  ['AVGO', '博通', 312.34, 3.82], ['LLY', '禮來', 1392.38, 0.01],
  ['TSM', '台積電 ADR', 353.34, 3.21], ['^GSPC', 'S&P 500', 7297.49, 1.60],
  ['^IXIC', '那斯達克綜合', 24129.50, 2.31], ['^SOX', '費城半導體', 9186.71, 4.69],
] as const;

const twInstruments = [
  ['2330.TW', '台積電', 2280, 0], ['2317.TW', '鴻海', 180, 0],
  ['2454.TW', '聯發科', 1350, 0], ['2308.TW', '台達電', 400, 0],
  ['2382.TW', '廣達', 280, 0], ['2881.TW', '富邦金', 90, 0],
  ['2882.TW', '國泰金', 68, 0], ['2412.TW', '中華電', 124, 0],
  ['2891.TW', '中信金', 38, 0], ['3711.TW', '日月光投控', 165, 0],
  ['^TWII', '加權指數', 22500, 0], ['0050.TW', '元大台灣50', 96.9, 0],
  ['00713.TW', '元大高息低波', 60, 0], ['2327.TW', '國巨*', 373, 0],
] as const;

export const boardSymbols = instruments.map(([symbol]) => symbol);
export const twBoardSymbols = twInstruments.map(([symbol]) => symbol);

// 桌面 3x3 九宮格螢幕標的（下排 0..2、中排主視線 3..5、上排 6..8）
export const US_MONITOR_SYMBOLS = [
  'MU', 'TSM', 'GOOG',
  'MSFT', 'AAPL', 'NVDA',
  'GEV', 'KO', 'AVGO',
] as const;

export const TW_MONITOR_SYMBOLS = [
  '2317.TW', '2454.TW', '2308.TW',
  '0050.TW', '2330.TW', '00713.TW',
  '2881.TW', '2412.TW', '2603.TW',
] as const;

export function resolveMonitorTickers(pool: readonly string[], selected: string): string[] {
  const out = [...pool];
  if (!selected || out.includes(selected)) return out;
  out[4] = selected;
  return out;
}

export const boardGroups = ['美國企業市值　01–05', '美國企業市值　06–10', '台積電與市場指數'];
export const twBoardGroups = ['台灣權值個股　01–05', '金融與電子權值　06–10', '加權指數與熱門標的'];

interface BoardQuote { price: number; changePercent: number; marketTime: number }

const et = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

const tpe = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

const number = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface MarketRow {
  symbol: string;
  name: string;
  rank: string;
  value: string;
  percent: string;
  up: boolean;
  stamp: string;
}

export type MarketRows = MarketRow[];

export function marketRows(quotes: Record<string, BoardQuote> = {}): MarketRows {
  return instruments.map(([symbol, name, close, pct], index) => {
    const q = quotes[symbol];
    // 11/27 was a US half-day, closing at 13:00 ET.
    const valid = q && q.marketTime >= Date.UTC(2026, 10, 27, 18) && Number.isFinite(q.marketTime)
      && Number.isFinite(q.price) && q.price > 0 && Number.isFinite(q.changePercent);
    const change = valid ? q.changePercent : pct;
    return {
      symbol, name, rank: index < 10 ? String(index + 1).padStart(2, '0') : '',
      value: number.format(valid ? q.price : close) + (symbol.startsWith('^') ? ' 點' : ''),
      percent: (change > 0 ? '+' : '') + change.toFixed(2) + '%', up: change >= 0,
      stamp: valid ? et.format(q.marketTime) + ' ET' : '2026/11/27 收盤',
    };
  });
}

export function twMarketRows(quotes: Record<string, BoardQuote> = {}): MarketRows {
  return twInstruments.map(([symbol, name, fallbackClose, pct], index) => {
    const q = quotes[symbol];
    const universeRef = getTwInstrument(symbol)?.basePrice;
    const baseClose = universeRef && universeRef > 0 ? universeRef : fallbackClose;
    const valid = q && Number.isFinite(q.marketTime) && q.marketTime > 0
      && Number.isFinite(q.price) && q.price > 0 && Number.isFinite(q.changePercent);
    const change = valid ? q.changePercent : pct;
    return {
      symbol,
      name,
      rank: index < 10 ? String(index + 1).padStart(2, '0') : '',
      value: number.format(valid ? q.price : baseClose) + (symbol.startsWith('^') ? ' 點' : ''),
      percent: (change > 0 ? '+' : '') + change.toFixed(2) + '%',
      up: change >= 0,
      stamp: valid ? tpe.format(q.marketTime) + ' TPE' : '台股參考收盤',
    };
  });
}

export function paintMarketBoard(canvas: HTMLCanvasElement, rows: MarketRows, market: 'us' | 'tw' = 'us') {
  const g = canvas.getContext('2d')!;
  const isTw = market === 'tw';
  const groups = isTw ? twBoardGroups : boardGroups;
  const font = (size: number, weight = 500) => {
    g.font = weight + ' ' + size + 'px "Microsoft JhengHei", system-ui, sans-serif';
  };
  g.fillStyle = '#0b1922'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#ffb86d'; font(22, 700); g.fillText('華西街   /   MARKET MONITOR', 40, 40);
  g.fillStyle = '#f1faf8'; font(48, 750); g.fillText(isTw ? '台股行情巨幕' : '美股行情巨幕', 38, 99);
  g.textAlign = 'right'; font(22); g.fillStyle = '#b4c8c9';
  g.fillText(
    isTw ? 'Yahoo Finance   ·   新台幣／加權指數   ·   台北時間' : 'Yahoo Finance   ·   美元／指數點   ·   美東時間',
    canvas.width - 40,
    94,
  );
  g.textAlign = 'left';
  const width = (canvas.width - 80 - 40) / 3;
  groups.forEach((title, col) => {
    const x = 40 + col * (width + 20);
    g.fillStyle = '#17343d'; g.fillRect(x, 127, width, 47);
    g.fillStyle = '#a9eee1'; font(26, 700); g.fillText(title, x + 12, 160);
    rows.slice(col * 5, col * 5 + 5).forEach((r, n) => {
      const y = 180 + n * 78;
      g.fillStyle = n % 2 ? '#10252e' : '#142a34'; g.fillRect(x, y, width, 75);
      const code = displaySymbol(r.symbol);
      g.fillStyle = '#f4f8f5'; font(31, 700);
      g.fillText(r.rank ? r.rank + '  ' + code : r.name, x + 12, y + 35);
      g.textAlign = 'right'; g.fillText(r.value, x + width - 12, y + 35);
      // 台股紅漲綠跌，美股綠漲紅跌
      const upColor = isTw ? '#ff998c' : '#92e8bf';
      const downColor = isTw ? '#92e8bf' : '#ff998c';
      g.fillStyle = r.up ? upColor : downColor;
      font(23, 650); g.fillText(r.percent, x + width - 12, y + 64);
      g.textAlign = 'left'; g.fillStyle = '#b2c2c7'; font(19);
      g.fillText((r.rank ? r.name : code) + '   ·   ' + r.stamp, x + 12, y + 64);
    });
  });
  g.fillStyle = '#b4c8c9'; font(21);
  g.fillText(
    isTw ? '台股採紅漲綠跌配色 · 上市/上櫃與大盤即時參考報價。' : '市值排名依遊戲名錄，同公司取一檔。',
    40,
    611,
  );
}
