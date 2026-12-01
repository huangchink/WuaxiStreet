export type UsSession = 'regular' | 'pre' | 'post' | 'overnight' | 'closed'

export interface SessionInfo {
  session: UsSession
  tradable: boolean
  isHoliday: boolean
  label: string
  detail: string
  etDate: string
}

const etFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function utcWeekday(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

function nthWeekdayOfMonth(year: number, month: number, weekday: number, nth: number): number {
  const firstDow = utcWeekday(year, month, 1)
  const offset = (weekday - firstDow + 7) % 7
  return 1 + offset + (nth - 1) * 7
}

function lastWeekdayOfMonth(year: number, month: number, weekday: number): number {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const lastDow = utcWeekday(year, month, daysInMonth)
  const offset = (lastDow - weekday + 7) % 7
  return daysInMonth - offset
}

function easterSundayUtc(year: number): number {
  // Anonymous Gregorian algorithm
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return Date.UTC(year, month - 1, day)
}

function matchesObservedFixed(year: number, month: number, day: number, targetMonth: number, targetDay: number): boolean {
  const dow = utcWeekday(year, targetMonth, targetDay)
  if (dow === 6) {
    const prev = new Date(Date.UTC(year, targetMonth - 1, targetDay - 1))
    return prev.getUTCFullYear() === year && prev.getUTCMonth() + 1 === month && prev.getUTCDate() === day
  }
  if (dow === 0) {
    return month === targetMonth && day === targetDay + 1
  }
  return month === targetMonth && day === targetDay
}

export function isUsMarketHoliday(year: number, month: number, day: number): boolean {
  const dow = utcWeekday(year, month, day)
  if (dow === 0 || dow === 6) return false

  // New Year's Day (Jan 1, or Mon Jan 2 if Sun, or Fri Dec 31 if next year's Jan 1 is Sat)
  if (matchesObservedFixed(year, month, day, 1, 1)) return true
  if (month === 12 && day === 31 && utcWeekday(year + 1, 1, 1) === 6) return true

  // MLK Jr. Day: 3rd Monday in Jan
  if (month === 1 && day === nthWeekdayOfMonth(year, 1, 1, 3)) return true

  // Presidents' Day: 3rd Monday in Feb
  if (month === 2 && day === nthWeekdayOfMonth(year, 2, 1, 3)) return true

  // Good Friday: 2 days before Easter Sunday
  const gf = new Date(easterSundayUtc(year) - 2 * 86_400_000)
  if (gf.getUTCFullYear() === year && gf.getUTCMonth() + 1 === month && gf.getUTCDate() === day) return true

  // Memorial Day: last Monday in May
  if (month === 5 && day === lastWeekdayOfMonth(year, 5, 1)) return true

  // Juneteenth: Jun 19 (observed since 2022)
  if (year >= 2022 && matchesObservedFixed(year, month, day, 6, 19)) return true

  // Independence Day: Jul 4
  if (matchesObservedFixed(year, month, day, 7, 4)) return true

  // Labor Day: 1st Monday in Sep
  if (month === 9 && day === nthWeekdayOfMonth(year, 9, 1, 1)) return true

  // Thanksgiving Day: 4th Thursday in Nov
  if (month === 11 && day === nthWeekdayOfMonth(year, 11, 4, 4)) return true

  // Christmas Day: Dec 25
  if (matchesObservedFixed(year, month, day, 12, 25)) return true

  return false
}

export function isUsEarlyClose(year: number, month: number, day: number): boolean {
  const dow = utcWeekday(year, month, day)
  if (dow === 0 || dow === 6 || isUsMarketHoliday(year, month, day)) return false

  // Day after Thanksgiving (Friday after 4th Thursday in Nov)
  if (month === 11 && day === nthWeekdayOfMonth(year, 11, 4, 4) + 1) return true

  // Jul 3 and Dec 24 when weekdays and not observed holidays
  if (month === 7 && day === 3) return true
  if (month === 12 && day === 24) return true

  return false
}

function isTradingDate(year: number, month: number, day: number): boolean {
  const dow = utcWeekday(year, month, day)
  return dow >= 1 && dow <= 5 && !isUsMarketHoliday(year, month, day)
}

function etCalendarParts(nowMs: number): {
  year: number
  month: number
  day: number
  minutes: number
  etDate: string
} {
  const parts = Object.fromEntries(etFormatter.formatToParts(nowMs).map(p => [p.type, p.value]))
  const year = Number(parts.year)
  const month = Number(parts.month)
  const day = Number(parts.day)
  const minutes = Number(parts.hour) * 60 + Number(parts.minute)
  return {
    year,
    month,
    day,
    minutes,
    etDate: `${parts.year}-${parts.month}-${parts.day}`,
  }
}

export function classifyUsSession(nowMs = Date.now()): SessionInfo {
  const { year, month, day, minutes, etDate } = etCalendarParts(nowMs)
  const nextUtc = new Date(Date.UTC(year, month - 1, day + 1))
  const nextTrading = isTradingDate(nextUtc.getUTCFullYear(), nextUtc.getUTCMonth() + 1, nextUtc.getUTCDate())
  const tradingToday = isTradingDate(year, month, day)

  if (tradingToday) {
    const early = isUsEarlyClose(year, month, day)
    const regClose = early ? 780 : 960
    const postClose = early ? 1020 : 1200

    if (minutes < 240) {
      return { session: 'overnight', tradable: true, isHoliday: false, label: '美股夜盤', detail: '24H 夜盤交易時段', etDate }
    }
    if (minutes < 570) {
      return { session: 'pre', tradable: true, isHoliday: false, label: '美股盤前', detail: '盤前電子交易時段', etDate }
    }
    if (minutes < regClose) {
      return { session: 'regular', tradable: true, isHoliday: false, label: '美股盤中', detail: early ? '提早收盤交易日' : '正常開盤交易時段', etDate }
    }
    if (minutes < postClose) {
      return { session: 'post', tradable: true, isHoliday: false, label: '美股盤後', detail: '盤後電子交易時段', etDate }
    }
    if (minutes >= 1200 && nextTrading) {
      return { session: 'overnight', tradable: true, isHoliday: false, label: '美股夜盤', detail: '24H 夜盤交易時段', etDate }
    }
    return { session: 'closed', tradable: false, isHoliday: true, label: '休市放假', detail: '美股休市放假 · 開放離開大樓逛台北', etDate }
  }

  if (minutes >= 1200 && nextTrading) {
    return { session: 'overnight', tradable: true, isHoliday: false, label: '美股夜盤', detail: '24H 夜盤交易時段', etDate }
  }

  return { session: 'closed', tradable: false, isHoliday: true, label: '休市放假', detail: '美股休市放假 · 開放離開大樓逛台北', etDate }
}

const tpeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  hourCycle: 'h23',
})

// 台股主要國定及農曆休市日（2025–2027 農曆春節、端午、中秋與固定假日補假）
const TW_EXTRA_HOLIDAYS = new Set([
  // 2025
  '2025-01-23', '2025-01-24', '2025-01-27', '2025-01-28', '2025-01-29', '2025-01-30', '2025-01-31',
  '2025-04-03', '2025-05-30', '2025-10-06', '2025-10-24', '2025-12-25',
  // 2026
  '2026-02-12', '2026-02-13', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19', '2026-02-20',
  '2026-02-27', '2026-04-03', '2026-04-06', '2026-06-19', '2026-09-25', '2026-09-28', '2026-10-09',
  // 2027
  '2027-02-04', '2027-02-05', '2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11', '2027-02-12',
  '2027-03-01', '2027-06-09', '2027-09-15', '2027-10-11',
])

const TW_FIXED_HOLIDAYS = new Set(['01-01', '02-28', '04-04', '04-05', '05-01', '10-10'])

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function isTwMarketHoliday(year: number, month: number, day: number): boolean {
  const dow = utcWeekday(year, month, day)
  if (dow === 0 || dow === 6) return true
  const mmdd = `${pad2(month)}-${pad2(day)}`
  if (TW_FIXED_HOLIDAYS.has(mmdd)) return true
  return TW_EXTRA_HOLIDAYS.has(`${year}-${mmdd}`)
}

function tpeCalendarParts(nowMs: number): {
  year: number
  month: number
  day: number
  minutes: number
  tpeDate: string
} {
  const parts = Object.fromEntries(tpeFormatter.formatToParts(nowMs).map(p => [p.type, p.value]))
  const year = Number(parts.year)
  const month = Number(parts.month)
  const day = Number(parts.day)
  const minutes = Number(parts.hour) * 60 + Number(parts.minute)
  return {
    year,
    month,
    day,
    minutes,
    tpeDate: `${parts.year}-${parts.month}-${parts.day}`,
  }
}

export interface TwSessionInfo extends SessionInfo {
  tpeDate: string
}

export function classifyTwSession(nowMs = Date.now()): TwSessionInfo {
  const { year, month, day, minutes, tpeDate } = tpeCalendarParts(nowMs)
  const dow = utcWeekday(year, month, day)
  const tradingToday = dow >= 1 && dow <= 5 && !isTwMarketHoliday(year, month, day)

  if (!tradingToday) {
    return {
      session: 'closed',
      tradable: false,
      isHoliday: true,
      label: '台股休市',
      detail: '台股假日或週末休市 · 開放離開大樓逛台北',
      etDate: tpeDate,
      tpeDate,
    }
  }

  if (minutes >= 510 && minutes < 540) {
    return {
      session: 'pre',
      tradable: true,
      isHoliday: false,
      label: '台股盤前',
      detail: '08:30–09:00 盤前試撮時段',
      etDate: tpeDate,
      tpeDate,
    }
  }

  if (minutes >= 540 && minutes < 810) {
    return {
      session: 'regular',
      tradable: true,
      isHoliday: false,
      label: '台股盤中',
      detail: '09:00–13:30 集中與櫃買交易時段',
      etDate: tpeDate,
      tpeDate,
    }
  }

  if (minutes >= 810 && minutes < 870) {
    return {
      session: 'post',
      tradable: true,
      isHoliday: false,
      label: '台股盤後',
      detail: '13:30–14:30 盤後定價與零股時段',
      etDate: tpeDate,
      tpeDate,
    }
  }

  return {
    session: 'closed',
    tradable: false,
    isHoliday: false,
    label: '台股收盤',
    detail: '已收盤 · 可切換練習模式操盤',
    etDate: tpeDate,
    tpeDate,
  }
}
