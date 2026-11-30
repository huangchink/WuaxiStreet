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
export const boardSymbols = instruments.map(([symbol]) => symbol);
export const boardGroups = ['美國企業市值　01–05', '美國企業市值　06–10', '台積電與市場指數'];
interface BoardQuote { price: number; changePercent: number; marketTime: number }
const et = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const number = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function marketRows(quotes: Record<string, BoardQuote> = {}) {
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
export type MarketRows = ReturnType<typeof marketRows>;
export function paintMarketBoard(canvas: HTMLCanvasElement, rows: MarketRows) {
  const g = canvas.getContext('2d')!;
  const font = (size: number, weight = 500) => { g.font = weight + ' ' + size + 'px "Microsoft JhengHei", system-ui, sans-serif'; };
  g.fillStyle = '#0b1922'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#ffb86d'; font(22, 700); g.fillText('華西街   /   MARKET MONITOR', 40, 40);
  g.fillStyle = '#f1faf8'; font(48, 750); g.fillText('美股行情巨幕', 38, 99);
  g.textAlign = 'right'; font(22); g.fillStyle = '#b4c8c9';
  g.fillText('Yahoo Finance   ·   美元／指數點   ·   美東時間', canvas.width - 40, 94);
  g.textAlign = 'left';
  const width = (canvas.width - 80 - 40) / 3;
  boardGroups.forEach((title, col) => {
    const x = 40 + col * (width + 20);
    g.fillStyle = '#17343d'; g.fillRect(x, 127, width, 47);
    g.fillStyle = '#a9eee1'; font(26, 700); g.fillText(title, x + 12, 160);
    rows.slice(col * 5, col * 5 + 5).forEach((r, n) => {
      const y = 180 + n * 78;
      g.fillStyle = n % 2 ? '#10252e' : '#142a34'; g.fillRect(x, y, width, 75);
      g.fillStyle = '#f4f8f5'; font(31, 700);
      g.fillText(r.rank ? r.rank + '  ' + r.symbol : r.name, x + 12, y + 35);
      g.textAlign = 'right'; g.fillText(r.value, x + width - 12, y + 35);
      g.fillStyle = r.up ? '#92e8bf' : '#ff998c'; font(23, 650); g.fillText(r.percent, x + width - 12, y + 64);
      g.textAlign = 'left'; g.fillStyle = '#b2c2c7'; font(19);
      g.fillText((r.rank ? r.name : r.symbol) + '   ·   ' + r.stamp, x + 12, y + 64);
    });
  });
  g.fillStyle = '#b4c8c9'; font(21);
  g.fillText('市值排名依遊戲名錄，同公司取一檔。', 40, 611);
}
