import type { MarketMode } from './rivals.ts'

export interface StatementCardData {
  playerName: string
  rankTitle: string
  day: number
  market: MarketMode
  modeLabel: string
  returnPct: number
  pnlDisplay: string
  badge: string
  title: string
  comment: string
  statsLine: string
  buffettGapPct?: number | null
  qingliuGapPct?: number | null
  hospitalVisitsCount: number
  usedLoan?: boolean
  dateStr?: string
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const chars = Array.from(text)
  let line = ''
  let currentY = y
  let linesDrawn = 0
  for (let i = 0; i < chars.length; i += 1) {
    const candidate = line + chars[i]
    if (ctx.measureText(candidate).width > maxWidth && line.length > 0) {
      linesDrawn += 1
      if (linesDrawn >= maxLines) {
        ctx.fillText(line.slice(0, Math.max(1, line.length - 1)) + '…', x, currentY)
        return currentY + lineHeight
      }
      ctx.fillText(line, x, currentY)
      line = chars[i]!
      currentY += lineHeight
    } else {
      line = candidate
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY)
    currentY += lineHeight
  }
  return currentY
}

/** Generates a 1080x760 dark-gold Wall Street / Huaxi Street meme statement card PNG canvas. */
export function renderStatementCard(data: StatementCardData): HTMLCanvasElement {
  const width = 1080
  const height = 760
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  const bgGrad = ctx.createLinearGradient(0, 0, width, height)
  bgGrad.addColorStop(0, '#070b14')
  bgGrad.addColorStop(0.55, '#0f1728')
  bgGrad.addColorStop(1, '#18111c')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  ctx.strokeStyle = 'rgba(242, 207, 126, 0.08)'
  ctx.lineWidth = 1
  for (let gx = 40; gx < width; gx += 54) {
    ctx.beginPath()
    ctx.moveTo(gx, 0)
    ctx.lineTo(gx, height)
    ctx.stroke()
  }
  for (let gy = 40; gy < height; gy += 54) {
    ctx.beginPath()
    ctx.moveTo(0, gy)
    ctx.lineTo(width, gy)
    ctx.stroke()
  }

  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 24)
  ctx.fillStyle = 'rgba(11, 17, 30, 0.86)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(242, 207, 126, 0.55)'
  ctx.lineWidth = 2.5
  ctx.stroke()

  ctx.fillStyle = '#f2cf7e'
  ctx.font = 'bold 28px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('📈 華西街操盤手 · 夜盤官方結算對帳單', 64, 86)

  const dateText = data.dateStr ?? new Date().toISOString().slice(0, 10)
  ctx.fillStyle = '#9db4d8'
  ctx.font = '600 18px "JetBrains Mono", monospace'
  ctx.textAlign = 'right'
  ctx.fillText(`DAY ${data.day} · ${data.market.toUpperCase()} · ${dateText}`, width - 64, 84)

  ctx.textAlign = 'left'
  drawRoundedRect(ctx, 64, 114, width - 128, 84, 14)
  ctx.fillStyle = 'rgba(24, 34, 56, 0.85)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(130, 165, 220, 0.25)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = '#f8fafc'
  ctx.font = 'bold 30px "Noto Sans TC", "Microsoft JhengHei", sans-serif'
  ctx.fillText(data.playerName || '華西街操盤手', 86, 154)

  ctx.fillStyle = '#f2cf7e'
  ctx.font = '600 18px "Noto Sans TC", "Microsoft JhengHei", sans-serif'
  ctx.fillText(`${data.rankTitle} · ${data.modeLabel}`, 86, 184)

  const isPositive = data.returnPct >= 0
  // Taiwan market: red gain / green loss; US market: green gain / red loss
  const perfColor = data.market === 'tw'
    ? (isPositive ? '#ff5c6c' : '#35d48a')
    : (isPositive ? '#35d48a' : '#ff5c6c')

  drawRoundedRect(ctx, 64, 218, 460, 215, 18)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)'
  ctx.fill()
  ctx.strokeStyle = perfColor
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = '#9db4d8'
  ctx.font = '600 19px "Noto Sans TC", "Microsoft JhengHei", sans-serif'
  ctx.fillText('本班結算報酬率 / 淨損益', 90, 256)

  const sign = data.returnPct > 0 ? '+' : ''
  ctx.fillStyle = perfColor
  ctx.font = '900 72px "JetBrains Mono", "Segoe UI", sans-serif'
  ctx.fillText(`${sign}${data.returnPct.toFixed(2)}%`, 88, 340)

  ctx.font = 'bold 30px "JetBrains Mono", "Noto Sans TC", sans-serif'
  ctx.fillText(data.pnlDisplay, 90, 398)

  drawRoundedRect(ctx, 548, 218, width - 612, 215, 18)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(242, 207, 126, 0.35)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = '#f2cf7e'
  ctx.font = 'bold 26px "Noto Sans TC", "Microsoft JhengHei", sans-serif'
  ctx.fillText(data.badge, 574, 260)

  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 22px "Noto Sans TC", "Microsoft JhengHei", sans-serif'
  const afterTitleY = drawWrappedText(ctx, data.title, 574, 300, width - 664, 30, 2)

  ctx.fillStyle = '#cbd5e1'
  ctx.font = '18px "Noto Sans TC", "Microsoft JhengHei", sans-serif'
  drawWrappedText(ctx, data.comment, 574, Math.max(afterTitleY + 6, 355), width - 664, 26, 3)

  drawRoundedRect(ctx, 64, 454, width - 128, 170, 16)
  ctx.fillStyle = 'rgba(20, 29, 48, 0.9)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(130, 165, 220, 0.25)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = '#9db4d8'
  ctx.font = 'bold 20px "Noto Sans TC", "Microsoft JhengHei", sans-serif'
  ctx.fillText('🏟️ 傳奇對決 & 交易室戰績紀錄', 88, 492)

  const formatGap = (label: string, gap: number | null | undefined) => {
    if (gap === null || gap === undefined || !Number.isFinite(gap)) return `${label}：尚無對比數據`
    const s = gap >= 0 ? `+${gap.toFixed(2)}% (勝出)` : `${gap.toFixed(2)}% (落敗)`
    return `${label}：${s}`
  }

  ctx.fillStyle = '#e2e8f0'
  ctx.font = '600 20px "Noto Sans TC", "JetBrains Mono", sans-serif'
  ctx.fillText(formatGap('vs 股神巴菲特', data.buffettGapPct), 88, 534)
  ctx.fillText(formatGap('vs 清流君 ETF', data.qingliuGapPct), 548, 534)

  const badges: string[] = [
    `🚑 急診送醫：${data.hospitalVisitsCount} 次`,
    data.usedLoan ? '🦈 已動用高利貸週轉' : '✅ 零地下錢莊借款',
  ]
  ctx.fillStyle = '#f2cf7e'
  ctx.fillText(badges.join('   ·   '), 88, 572)

  ctx.fillStyle = '#94a3b8'
  ctx.font = '17px "Noto Sans TC", "Microsoft JhengHei", sans-serif'
  ctx.fillText(data.statsLine, 88, 606)

  ctx.fillStyle = '#64748b'
  ctx.font = '600 16px "JetBrains Mono", "Noto Sans TC", sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('華西街操盤手 42F · 信義區夜盤模擬交易室官方核發（純屬戲劇娛樂效果）', 64, 686)

  ctx.textAlign = 'right'
  ctx.fillStyle = '#f2cf7e'
  ctx.fillText('github.com/huangchink/WuaxiStreet', width - 64, 686)

  return canvas
}

export function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string): void {
  const url = canvas.toDataURL('image/png')
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export async function copyCanvasToClipboard(canvas: HTMLCanvasElement): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    return false
  }
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return false
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
  return true
}
