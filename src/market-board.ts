import { displaySymbol, getTwInstrument } from './tw-universe.ts';
import { getInstrument } from './universe.ts';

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

// ============================================================================
// 美股 11 大 GICS 產業板塊 × 各板塊前 5 大權值股看板 (11 Sector Boards × Top 5 = 55 檔)
// ============================================================================
export interface SectorDef {
  id: string;
  code: string;
  name: string;
  accent: string;
  stocks: readonly (readonly [string, string])[];
}

export const US_SECTOR_BOARDS: readonly SectorDef[] = [
  {
    id: 'tech',
    code: 'XLK',
    name: '資訊科技',
    accent: '#5ad2ff',
    stocks: [['AAPL', '蘋果'], ['MSFT', '微軟'], ['NVDA', '輝達'], ['AVGO', '博通'], ['ORCL', '甲骨文']],
  },
  {
    id: 'comm',
    code: 'XLC',
    name: '通訊服務',
    accent: '#82aaff',
    stocks: [['GOOGL', 'Alphabet'], ['META', 'Meta'], ['NFLX', 'Netflix'], ['TMUS', 'T-Mobile'], ['DIS', '迪士尼']],
  },
  {
    id: 'disc',
    code: 'XLY',
    name: '非必需消費',
    accent: '#ffb86d',
    stocks: [['AMZN', '亞馬遜'], ['TSLA', '特斯拉'], ['HD', '家得寶'], ['MCD', '麥當勞'], ['BKNG', 'Booking']],
  },
  {
    id: 'fin',
    code: 'XLF',
    name: '金融板塊',
    accent: '#f2cf7e',
    stocks: [['BRK-B', '波克夏'], ['JPM', '摩根大通'], ['V', 'Visa'], ['MA', '萬事達卡'], ['BAC', '美國銀行']],
  },
  {
    id: 'hlth',
    code: 'XLV',
    name: '醫療保健',
    accent: '#6fe6b2',
    stocks: [['LLY', '禮來'], ['UNH', '聯合健康'], ['JNJ', '嬌生'], ['ABBV', '艾伯維'], ['MRK', '默克']],
  },
  {
    id: 'ind',
    code: 'XLI',
    name: '工業板塊',
    accent: '#a8c5da',
    stocks: [['GE', '奇異航太'], ['CAT', '卡特彼勒'], ['RTX', '雷神技術'], ['GEV', 'GE Vernova'], ['UBER', 'Uber']],
  },
  {
    id: 'stpl',
    code: 'XLP',
    name: '必需消費',
    accent: '#9be28f',
    stocks: [['WMT', '沃爾瑪'], ['COST', '好市多'], ['PG', '寶僑'], ['KO', '可口可樂'], ['PEP', '百事可樂']],
  },
  {
    id: 'enrg',
    code: 'XLE',
    name: '能源板塊',
    accent: '#ff9b6a',
    stocks: [['XOM', '埃克森美孚'], ['CVX', '雪佛龍'], ['COP', '康菲石油'], ['EOG', 'EOG資源'], ['WMB', '威廉姆斯']],
  },
  {
    id: 'util',
    code: 'XLU',
    name: '公用事業',
    accent: '#7ce0d3',
    stocks: [['NEE', '新紀元能源'], ['SO', '南方電力'], ['CEG', 'Constellation'], ['DUK', '杜克能源'], ['AEP', '美國電力']],
  },
  {
    id: 'real',
    code: 'XLRE',
    name: '房地產',
    accent: '#d9a6ff',
    stocks: [['PLD', '安博物流'], ['AMT', '美國電塔'], ['EQIX', 'Equinix'], ['WELL', 'Welltower'], ['SPG', '西蒙地產']],
  },
  {
    id: 'matl',
    code: 'XLB',
    name: '原材料',
    accent: '#e8c48e',
    stocks: [['LIN', '林德集團'], ['SHW', '宣偉塗料'], ['SCCO', '南方銅業'], ['NEM', '紐蒙特礦業'], ['FCX', '自由港銅金']],
  },
];

export const usSectorSymbols: readonly string[] = US_SECTOR_BOARDS.flatMap(sec => sec.stocks.map(([s]) => s));

export interface SectorBoardState {
  id: string;
  code: string;
  name: string;
  accent: string;
  avgChangePct: number;
  avgPercentText: string;
  up: boolean;
  rows: MarketRow[];
}

export function usSectorBoardData(quotes: Record<string, BoardQuote> = {}): SectorBoardState[] {
  return US_SECTOR_BOARDS.map(sector => {
    let pctSum = 0;
    const rows: MarketRow[] = sector.stocks.map(([symbol, zhName], idx) => {
      const q = quotes[symbol];
      const fallback = getInstrument(symbol);
      const valid = q && Number.isFinite(q.marketTime) && q.marketTime > 0
        && Number.isFinite(q.price) && q.price > 0 && Number.isFinite(q.changePercent);
      const price = valid ? q.price : (fallback?.price ?? 100);
      const change = valid ? q.changePercent : (fallback?.changePct ?? 0);
      pctSum += change;
      return {
        symbol,
        name: zhName,
        rank: String(idx + 1).padStart(2, '0'),
        value: number.format(price),
        percent: (change > 0 ? '+' : '') + change.toFixed(2) + '%',
        up: change >= 0,
        stamp: valid ? et.format(q.marketTime) + ' ET' : '名錄收盤基準',
      };
    });
    const avg = rows.length > 0 ? pctSum / rows.length : 0;
    return {
      id: sector.id,
      code: sector.code,
      name: sector.name,
      accent: sector.accent,
      avgChangePct: avg,
      avgPercentText: (avg > 0 ? '+' : '') + avg.toFixed(2) + '%',
      up: avg >= 0,
      rows,
    };
  });
}

/** 繪製單塊 3D 板塊巨幕看板 (448 x 680) */
export function paintSectorBoardPanel(canvas: HTMLCanvasElement, sector: SectorBoardState): void {
  const g = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  g.fillStyle = '#08141c';
  g.fillRect(0, 0, w, h);

  // Top sector header bar
  g.fillStyle = '#112836';
  g.fillRect(0, 0, w, 102);
  g.fillStyle = sector.accent;
  g.fillRect(0, 0, w, 7);

  g.fillStyle = sector.accent;
  g.font = '700 18px Consolas, "Segoe UI", monospace';
  g.fillText(`GICS SECTOR  ·  ${sector.code}`, 18, 34);

  g.fillStyle = '#f4faf8';
  g.font = '700 34px "Microsoft JhengHei", system-ui, sans-serif';
  g.fillText(sector.name, 18, 80);

  // Sector average % pill on header right
  const avgColor = sector.up ? '#6fe6b2' : '#ff867c';
  const avgBg = sector.up ? 'rgba(38, 152, 102, 0.30)' : 'rgba(185, 52, 48, 0.32)';
  g.font = '700 22px Consolas, monospace';
  const pillW = Math.max(108, g.measureText(sector.avgPercentText).width + 24);
  g.fillStyle = avgBg;
  g.fillRect(w - 16 - pillW, 48, pillW, 38);
  g.strokeStyle = avgColor;
  g.lineWidth = 2;
  g.strokeRect(w - 16 - pillW, 48, pillW, 38);
  g.textAlign = 'right';
  g.fillStyle = avgColor;
  g.fillText(sector.avgPercentText, w - 28, 74);
  g.textAlign = 'left';

  // Top 5 stocks rows
  sector.rows.forEach((r, idx) => {
    const y = 112 + idx * 110;
    g.fillStyle = idx % 2 === 0 ? '#0e222d' : '#0b1b24';
    g.fillRect(10, y, w - 20, 102);
    g.fillStyle = sector.accent;
    g.fillRect(10, y, 4, 102);

    // Rank + Symbol
    g.fillStyle = '#89a8b8';
    g.font = '700 20px Consolas, monospace';
    g.fillText(r.rank, 22, y + 38);

    g.fillStyle = '#ffffff';
    g.font = '700 30px Consolas, "Segoe UI", monospace';
    g.fillText(r.symbol, 56, y + 40);

    // Price on top-right
    g.textAlign = 'right';
    g.fillStyle = '#f3fbf9';
    g.font = '700 29px Consolas, monospace';
    g.fillText('$' + r.value, w - 20, y + 40);

    // Chinese name on bottom-left
    g.textAlign = 'left';
    g.fillStyle = '#aec4cf';
    g.font = '600 22px "Microsoft JhengHei", sans-serif';
    g.fillText(r.name, 56, y + 80);

    // Change % pill on bottom-right
    const up = r.up;
    const pctTone = up ? '#6fe6b2' : '#ff867c';
    g.fillStyle = up ? 'rgba(38, 152, 102, 0.24)' : 'rgba(185, 52, 48, 0.26)';
    g.fillRect(w - 138, y + 52, 118, 36);
    g.textAlign = 'right';
    g.fillStyle = pctTone;
    g.font = '700 23px Consolas, monospace';
    g.fillText((up ? '▲' : '▼') + r.percent, w - 26, y + 78);
    g.textAlign = 'left';
  });
}
