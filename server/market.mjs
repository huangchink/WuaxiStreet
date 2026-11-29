import { EventEmitter } from 'node:events';
import { SYMBOLS } from '../src/engine.ts';

const eastern = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', weekday: 'short', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

// Only unconditional, last-sale-eligible codes in the provider's glossary.
const lastSaleCodes = new Set([0, 1, 3, 4, 8, 9, 11, 14, 23, 25, 27, 28, 34, 36]);
export const topics = SYMBOLS.flatMap(symbol => [`T.${symbol}`, `LULD.${symbol}`]);

export class Market extends EventEmitter {
  constructor({ licensed = false, source = '' } = {}) {
    super();
    this.licensed = licensed;
    this.source = source;
    this.connection = 'offline';
    this.holidays = new Map();
    this.calendarAt = 0;
    this.exchangeAt = 0;
    this.exchange = 'unknown';
    this.halts = new Set();
    this.latest = {};
    this.controls = {};
    this.notBefore = {};
    this.partKey = -1;
  }

  calendar(rows, now) {
    if (!Array.isArray(rows)) throw new Error('Invalid calendar');
    // The endpoint is forward-looking. Retain today's previously announced exception.
    for (const row of rows) {
      if (row.exchange === 'NASDAQ' && typeof row.date === 'string') this.holidays.set(row.date, row);
    }
    const today = this.parts(now).date;
    for (const date of this.holidays.keys()) if (date < today) this.holidays.delete(date);
    this.calendarAt = now;
  }

  parts(time) {
    const key = Math.floor(time / 60000);
    if (key !== this.partKey) {
      const fields = Object.fromEntries(eastern.formatToParts(time).map(part => [part.type, part.value]));
      this.partKey = key;
      this.partValue = { date: `${fields.year}-${fields.month}-${fields.day}`, weekday: fields.weekday,
        minute: Number(fields.hour) * 60 + Number(fields.minute) };
    }
    return this.partValue;
  }

  market(time) {
    const { date, weekday, minute } = this.parts(time);
    if (weekday === 'Sun' || weekday === 'Sat' || minute < 570 || minute >= 960) return 'closed';
    if (!this.calendarAt || time - this.calendarAt > 30 * 3600000) return 'unknown';
    const exception = this.holidays.get(date);
    if (exception?.status === 'closed') return 'closed';
    if (exception) {
      const open = Date.parse(exception.open), close = Date.parse(exception.close);
      if (!Number.isFinite(open + close)) return 'unknown';
      if (time < open || time >= close) return 'closed';
    }
    return this.exchangeAt && Math.abs(time - this.exchangeAt) < 45000 ? this.exchange : 'unknown';
  }

  status(now = Date.now()) {
    const market = this.market(now);
    const reason = !this.licensed ? '即時行情尚未設定公開展示授權'
      : market === 'closed' ? '美股正常交易時段已休市'
      : market === 'unknown' ? '正在確認交易時段'
      : this.connection !== 'online' ? '等待行情服務連線' : '';
    return { available: this.licensed, market, connection: this.connection, source: this.source, reason };
  }

  ingest(event, now) {
    if (!this.licensed || this.connection !== 'online') return;
    if (event.ev === 'LULD') {
      const symbol = event.T;
      if (!SYMBOLS.includes(symbol) || !Array.isArray(event.i)) return;
      // The specification says ms; some LULD payloads use nanoseconds.
      const time = event.t > 1e17 ? Math.floor(event.t / 1e6) : event.t;
      if (!Number.isSafeInteger(time) || time > now + 1000 || !Number.isSafeInteger(event.q)) return;
      const last = this.controls[symbol];
      if (last && (time < last.time || (time === last.time && event.q <= last.sequence))) return;
      const stopped = event.i.includes(17) || event.i.includes(20);
      const resumed = event.i.includes(18) || event.i.includes(14);
      if (!stopped && !resumed) return;
      this.controls[symbol] = { time, sequence: event.q };
      this.notBefore[symbol] = Math.max(time, this.notBefore[symbol] ?? 0);
      if (stopped) this.halts.add(symbol);
      else this.halts.delete(symbol);
      this.emit('halt', symbol, stopped, now);
      return;
    }
    const { sym: symbol, t: time, p: price, q: sequence, c: conditions } = event;
    if (event.ev !== 'T' || !SYMBOLS.includes(symbol) || !Number.isSafeInteger(time)
      || !Number.isSafeInteger(sequence) || sequence < 0 || !Number.isFinite(price) || price <= 0
      || !Number.isFinite(event.s) || event.s <= 0
      || (conditions != null && (!Array.isArray(conditions) || !conditions.every(c => lastSaleCodes.has(c))))
      || time > now || now - time > 10000 || time < (this.notBefore[symbol] ?? 0)
      || this.halts.has(symbol) || this.market(now) !== 'open' || this.market(time) !== 'open') return;
    const last = this.latest[symbol];
    if (last && (time < last.time || (this.parts(time).date === this.parts(last.time).date
      && sequence <= last.sequence))) return;
    const tick = { symbol, time, price, sequence };
    this.latest[symbol] = tick;
    this.emit('tick', tick, now);
  }
}

export function startMassive(market, key) {
  if (!market.licensed) return () => {};
  let stopped = false, peer, retry, lastFrame = 0, delay = 1000;
  const timers = [];
  function connection(state) {
    market.connection = state;
    market.emit('status');
  }
  function poll(path, period, receive) {
    async function run() {
      try {
        const response = await fetch(`https://api.massive.com${path}`, {
          headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000), redirect: 'error',
        });
        if (!response.ok) throw new Error('Request failed');
        const value = await response.json();
        if (!stopped) receive(value, Date.now());
      } catch {
        // Each successful result has a freshness deadline. Never infer an open session on failure.
      }
      if (!stopped) market.emit('status');
    }
    void run();
    timers.push(setInterval(run, period));
  }
  poll('/v1/marketstatus/upcoming', 6 * 3600000, (rows, now) => market.calendar(rows, now));
  poll('/v1/marketstatus/now', 15000, (value, now) => {
    const asOf = Date.parse(value.serverTime);
    if (!Number.isFinite(asOf) || Math.abs(now - asOf) >= 45000) return;
    market.exchangeAt = asOf;
    market.exchange = value.exchanges?.nasdaq === 'open' && value.market === 'open' ? 'open'
      : ['closed', 'extended-hours'].includes(value.exchanges?.nasdaq) ? 'closed' : 'unknown';
  });

  function connect() {
    connection('connecting');
    const socket = new WebSocket('wss://socket.massive.com/stocks');
    peer = socket;
    lastFrame = Date.now();
    const confirmed = new Set();
    const handshake = setTimeout(() => socket.close(), 18000);
    socket.onmessage = ({ data }) => {
      if (stopped || peer !== socket) return;
      lastFrame = Date.now();
      try {
        for (const event of JSON.parse(data)) {
          if (event.ev !== 'status') {
            market.ingest(event, Date.now());
          } else if (event.status === 'connected') {
            socket.send(JSON.stringify({ action: 'auth', params: key }));
          } else if (event.status === 'auth_success') {
            socket.send(JSON.stringify({ action: 'subscribe', params: topics.join(',') }));
          } else if (event.status === 'success') {
            for (const topic of topics) if (event.message?.includes(topic)) confirmed.add(topic);
            if (confirmed.size === topics.length && market.connection !== 'online') {
              clearTimeout(handshake);
              delay = 1000;
              for (const symbol of SYMBOLS) market.notBefore[symbol] = Date.now();
              connection('online');
            }
          } else if (['auth_failed','error','not_authorized','max_connections'].includes(event.status)) {
            socket.close();
            return;
          }
        }
      } catch { socket.close(); }
    };
    socket.onerror = () => socket.close();
    socket.onclose = () => {
      clearTimeout(handshake);
      if (stopped) return;
      connection('offline');
      retry = setTimeout(connect, delay);
      delay = Math.min(delay * 2, 60000);
    };
  }
  connect();
  timers.push(setInterval(() => {
    const now = Date.now();
    if (market.connection === 'online' && market.market(now) === 'open' && now - lastFrame > 45000) peer.close();
  }, 10000));
  return () => {
    stopped = true;
    for (const timer of timers) clearInterval(timer);
    clearTimeout(retry);
    peer?.close();
  };
}
