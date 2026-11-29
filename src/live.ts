import { SYMBOLS } from './engine.ts'
import type { OrderRequest, Snapshot, Tick } from './engine.ts'

export interface LiveStatus {
  available: boolean
  market: 'open' | 'closed' | 'unknown'
  connection: 'online' | 'offline' | 'connecting'
  source: string
  reason: string
}

export type LivePhase = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'expired'

interface LiveCallbacks {
  onState: (account: Snapshot, status: LiveStatus) => void
  onConnection: (phase: LivePhase, message: string) => void
  onError?: (message: string) => void
}

const configuredBase: string = import.meta.env?.VITE_LIVE_BASE_URL?.trim() ?? ''
const unconfigured = '尚未設定即時行情服務'

function serviceUrl(base: string, path: string): URL | null {
  if (!base.trim()) return null
  try {
    const root = new URL(base, globalThis.location?.href)
    if (!['https:', 'http:'].includes(root.protocol) || root.username || root.password) return null
    root.pathname = root.pathname.replace(/\/?$/, '/')
    root.search = ''
    root.hash = ''
    return new URL(path, root)
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStatus(value: unknown): value is LiveStatus {
  if (!isRecord(value)) return false
  return typeof value.available === 'boolean' && ['open', 'closed', 'unknown'].includes(String(value.market))
    && ['online', 'offline', 'connecting'].includes(String(value.connection))
    && typeof value.source === 'string' && typeof value.reason === 'string'
}

function unavailable(reason: string): LiveStatus {
  return { available: false, market: 'unknown', connection: 'offline', source: '', reason }
}

/** A failed probe means that the service is unreachable. Market hours are unknown. */
export async function getLiveStatus(base = configuredBase): Promise<LiveStatus> {
  const url = serviceUrl(base, 'api/status')
  if (!url) return unavailable(unconfigured)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const response = await fetch(url, {
      signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error',
    })
    if (!response.ok) return unavailable('無法讀取即時行情服務狀態')
    const status: unknown = await response.json()
    return isStatus(status) ? status : unavailable('即時行情服務回應格式無效')
  } catch {
    return unavailable('無法連線到即時行情服務')
  } finally {
    clearTimeout(timeout)
  }
}

function isTick(value: unknown, symbol: string): value is Tick {
  return isRecord(value) && value.symbol === symbol && typeof value.price === 'number'
    && Number.isFinite(value.price) && value.price > 0 && Number.isSafeInteger(value.time)
}

function isAccount(value: unknown): value is Snapshot {
  if (!isRecord(value)) return false
  const { positions, quotes, history, orders, halted } = value
  if (!isRecord(positions) || !isRecord(quotes) || !isRecord(history) || !Array.isArray(orders)
    || !Array.isArray(halted) || !halted.every(symbol => SYMBOLS.includes(symbol))
    || typeof value.settled !== 'boolean' || !['open', 'closed', 'disconnected'].includes(String(value.market))) return false
  if (![value.cash, value.equity, value.pnl, value.startingCash].every(n => typeof n === 'number' && Number.isFinite(n))) return false
  if (!orders.every(order => isRecord(order) && typeof order.id === 'string'
    && (SYMBOLS as readonly unknown[]).includes(order.symbol) && ['buy', 'sell'].includes(String(order.side))
    && Number.isSafeInteger(order.quantity) && Number.isSafeInteger(order.submittedAt)
    && ['pending', 'filled', 'rejected', 'cancelled'].includes(String(order.status))
    && (order.status !== 'filled' || (Number.isFinite(order.fillPrice) && Number.isSafeInteger(order.fillTime))))) return false
  return SYMBOLS.every(symbol => {
    const series = history[symbol]
    return Number.isSafeInteger(positions[symbol]) && (quotes[symbol] === undefined || isTick(quotes[symbol], symbol))
      && Array.isArray(series) && series.every(point => isTick(point, symbol))
  })
}

export class LiveClient {
  private readonly callbacks: LiveCallbacks
  private readonly url: URL | null
  private readonly storageKey: string
  private session: string | null = null
  private expired = false
  private active = false
  private socket: WebSocket | null = null
  private retryTimer?: ReturnType<typeof setTimeout>
  private watchdog?: ReturnType<typeof setTimeout>
  private retries = 0
  private currentPhase: LivePhase = 'idle'

  constructor(callbacks: LiveCallbacks, base = configuredBase) {
    this.callbacks = callbacks
    this.url = serviceUrl(base, 'api/live')
    if (this.url) this.url.protocol = this.url.protocol === 'https:' ? 'wss:' : 'ws:'
    this.storageKey = 'night-desk:live-session:' + (this.url?.href ?? '')
    try { this.session = globalThis.sessionStorage?.getItem(this.storageKey) ?? null } catch { /* In-memory session remains available. */ }
  }

  get phase(): LivePhase { return this.currentPhase }

  connect(): void {
    if (this.active) return
    if (!this.url) { this.report('idle', unconfigured); return }
    if (this.expired) { this.report('expired', '此交易班次已到期，請開啟新班次'); return }
    this.active = true
    this.retries = 0
    this.openSocket()
  }

  private report(phase: LivePhase, message: string): void {
    this.currentPhase = phase
    this.callbacks.onConnection(phase, message)
  }

  private saveSession(value: string | null): void {
    this.session = value
    try {
      if (value) globalThis.sessionStorage?.setItem(this.storageKey, value)
      else globalThis.sessionStorage?.removeItem(this.storageKey)
    } catch { /* Staying in this tab still preserves the session. */ }
  }

  private openSocket(): void {
    if (!this.active || !this.url) return
    this.report(this.retries ? 'reconnecting' : 'connecting', this.retries ? '正在重新連線' : '正在連線到交易室')
    let socket: WebSocket
    try { socket = new WebSocket(this.url) } catch { this.scheduleRetry(); return }
    this.socket = socket
    this.armWatchdog(socket)
    socket.onopen = () => {
      if (this.socket !== socket) return
      try {
        socket.send(JSON.stringify({ type: 'hello', ...(this.session ? { session: this.session } : {}) }))
      } catch { this.interrupted(socket) }
    }
    socket.onmessage = event => {
      if (this.socket !== socket) return
      let message: unknown
      try { message = JSON.parse(event.data) } catch { this.interrupted(socket); return }
      if (!isRecord(message)) { this.interrupted(socket); return }
      if (message.type === 'session') {
        if (typeof message.session !== 'string' || !message.session || (this.session && message.session !== this.session)) {
          this.sessionExpired('交易班次無法恢復，請開啟新班次')
          return
        }
        this.saveSession(message.session)
      } else if (message.type === 'state') {
        if (!this.session || !isStatus(message.status) || !isAccount(message.account)) {
          this.interrupted(socket)
          return
        }
        this.retries = 0
        this.armWatchdog(socket)
        if (this.currentPhase !== 'connected') this.report('connected', '')
        if (this.socket === socket) this.callbacks.onState(message.account, message.status)
      } else if (message.type === 'error') {
        const reason = typeof message.message === 'string' ? message.message : '即時行情服務回報錯誤'
        if (message.code === 'session_expired') this.sessionExpired(reason)
        else this.callbacks.onError?.(reason)
      }
    }
    socket.onerror = () => this.interrupted(socket)
    socket.onclose = event => {
      if (this.socket !== socket) return
      if (event.code === 1000 && event.reason === 'Session resumed') {
        this.stopTransport()
        this.report('idle', '此班次已在另一個分頁開啟')
      } else this.interrupted(socket)
    }
  }

  private armWatchdog(socket: WebSocket): void {
    clearTimeout(this.watchdog)
    // The server sends a full state every second, including when the exchange is closed.
    this.watchdog = setTimeout(() => this.interrupted(socket), 12_000)
  }

  private releaseSocket(): void {
    clearTimeout(this.watchdog)
    const socket = this.socket
    this.socket = null
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close()
  }

  private interrupted(socket: WebSocket): void {
    if (socket !== this.socket) return
    this.releaseSocket()
    this.scheduleRetry()
  }

  private scheduleRetry(): void {
    if (!this.active) return
    const delay = Math.min(1000 * 2 ** Math.min(this.retries++, 5), 30_000)
    this.report('reconnecting', '交易室連線中斷，正在重新連線')
    if (this.active) this.retryTimer = setTimeout(() => this.openSocket(), delay)
  }

  private stopTransport(): void {
    this.active = false
    clearTimeout(this.retryTimer)
    this.releaseSocket()
  }

  private sessionExpired(message: string): void {
    this.stopTransport()
    this.expired = true
    this.report('expired', message)
  }

  private send(message: object): boolean {
    const socket = this.socket
    if (!socket || this.currentPhase !== 'connected' || socket.readyState !== WebSocket.OPEN) return false
    try {
      socket.send(JSON.stringify(message))
      return true
    } catch {
      this.interrupted(socket)
      return false
    }
  }

  submit(request: OrderRequest): boolean {
    const { id, side, symbol, quantity } = request
    return this.send({ type: 'order', id, side, symbol, quantity })
  }

  finish(): boolean { return this.send({ type: 'finish' }) }

  close(): void {
    this.stopTransport()
    this.report('idle', '')
  }

  /** The caller explicitly chose to start a new shift, abandoning the old account. */
  newSession(): void {
    this.stopTransport()
    this.saveSession(null)
    this.expired = false
    this.connect()
  }
}
