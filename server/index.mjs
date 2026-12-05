import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { WebSocketServer, WebSocket as Socket } from 'ws';
import { SYMBOLS, TradingEngine } from '../src/engine.ts';
import { Market, startMassive } from './market.mjs';
import { closingReader } from './closes.mjs';
import { quoteReader } from './quotes.mjs';
import { createLeaderboardStore, handleLeaderboardHttp } from './leaderboard.mjs';

const sessionLifetime = 30 * 60000;
const defaultOrigins = 'http://localhost:5173,http://127.0.0.1:5173';
const marketState = status => status.market === 'closed' ? 'closed'
  : status.market === 'open' && status.connection === 'online' ? 'open' : 'disconnected';

export function createService({
  market,
  readCloses,
  readQuotes = quoteReader(),
  leaderboard = createLeaderboardStore(null),
  origins = defaultOrigins,
  now = Date.now,
  maxSessions = 64,
}) {
  const allowed = new Set(origins.split(',').map(origin => origin.trim()).filter(Boolean));
  const sessions = new Map();
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
  const http = createServer(async (request, response) => {
    const origin = request.headers.origin;
    response.setHeader('Cache-Control', 'no-store');
    if (origin && !allowed.has(origin)) { response.writeHead(403).end(); return; }
    if (origin) response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
    const urlObj = new URL(request.url ?? '/', 'http://localhost');
    const pathname = urlObj.pathname;
    if (pathname === '/api/leaderboard') {
      await handleLeaderboardHttp(request, response, leaderboard);
      return;
    }
    if (!['/api/status','/api/closes','/api/quotes'].includes(pathname)) { response.writeHead(404).end(); return; }
    if (request.method !== 'GET') { response.writeHead(405, { Allow: 'GET' }).end(); return; }
    if (pathname === '/api/closes') {
      const result = await readCloses?.();
      response.writeHead(result ? 200 : 503, {'Content-Type':'application/json'});
      response.end(JSON.stringify(result ?? {available:false})); return;
    }
    if (pathname === '/api/quotes') {
      const rawSyms = urlObj.searchParams.get('symbols');
      const rawMarket = urlObj.searchParams.get('market');
      const marketParam = rawMarket === 'tw' ? 'tw' : 'us';
      const extra = rawSyms ? rawSyms.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : undefined;
      const result = (extra?.length || marketParam !== 'us')
        ? await readQuotes?.(extra, marketParam)
        : await readQuotes?.();
      response.writeHead(result ? 200 : 503, {'Content-Type':'application/json; charset=utf-8'});
      response.end(JSON.stringify(result ?? {available:false})); return;
    }
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(market.status(now())));
  });

  http.on('upgrade', (request, socket, head) => {
    if (request.url !== '/api/live' || !allowed.has(request.headers.origin) || !market.licensed
      || sockets.clients.size >= maxSessions * 2) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, socket, head, client => sockets.emit('connection', client));
  });

  function send(socket, data) {
    if (socket.readyState !== Socket.OPEN) return;
    if (socket.bufferedAmount > 200000) { socket.close(1013, 'Connection too slow'); return; }
    socket.send(JSON.stringify(data));
  }

  function sendState(session, time) {
    const status = market.status(time);
    session.engine.setMarket(marketState(status), time);
    session.engine.expire(time);
    const account = session.engine.snapshot();
    send(session.peer, { type: 'state', status, account, quotes: account.quotes });
  }

  function sync(time, sendUpdate) {
    const state = marketState(market.status(time));
    for (const [id, session] of sessions) {
      if (!session.peer && time - session.detachedAt >= sessionLifetime) {
        sessions.delete(id);
        continue;
      }
      session.engine.setMarket(state, time);
      if (sendUpdate && session.peer) sendState(session, time);
    }
  }
  const onStatus = () => sync(now(), true);
  const onHalt = (symbol, halted, time) => {
    for (const session of sessions.values()) session.engine.setHalted(symbol, halted, time);
    sync(time, true);
  };
  const onTick = (tick, time) => {
    for (const session of sessions.values()) {
      // Disconnected players keep their marked portfolio until the resume window ends.
      session.engine.setMarket('open', time);
      session.engine.tick(tick, time);
    }
  };
  market.on('tick', onTick);
  market.on('halt', onHalt);
  market.on('status', onStatus);
  const broadcast = setInterval(() => sync(now(), true), 1000);
  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (socket.alive === false) socket.terminate();
      else { socket.alive = false; socket.ping(); }
    }
  }, 30000);

  sockets.on('connection', peer => {
    let session, bucket = -1, received = 0;
    const helloDeadline = setTimeout(() => peer.close(1008, 'Handshake timeout'), 7000);
    const fail = (message, code = 'invalid') => send(peer, { type: 'error', code, message });
    peer.on('error', () => peer.terminate());
    peer.on('pong', () => { peer.alive = true; });
    peer.on('close', () => {
      clearTimeout(helloDeadline);
      if (session?.peer !== peer) return;
      session.peer = null;
      session.detachedAt = now();
      session.engine.setMarket('disconnected', session.detachedAt);
      session.engine.setMarket(marketState(market.status(session.detachedAt)), session.detachedAt);
    });
    peer.on('message', (raw, binary) => {
      const time = now();
      if (bucket !== Math.floor(time / 1000)) { bucket = Math.floor(time / 1000); received = 0; }
      if (++received > 16 || binary) { peer.close(1008, 'Invalid message rate or format'); return; }
      let message;
      try { message = JSON.parse(raw.toString()); } catch { fail('訊息格式無效'); return; }
      if (!message || typeof message !== 'object' || Array.isArray(message)) { fail('訊息格式無效'); return; }
      if (!session) {
        if (message.type !== 'hello') { fail('請先建立交易連線'); return; }
        let id = message.session;
        if (id !== undefined) {
          session = sessions.get(id);
          if (!session || (!session.peer && time - session.detachedAt >= sessionLifetime)) {
            session = undefined;
            fail('此交易班次已到期，請開啟新班次', 'session_expired');
            peer.close(1008, 'Session expired');
            return;
          }
          if (session.peer) session.peer.close(1000, 'Session resumed');
          session.engine.setMarket('disconnected', time);
        } else {
          if (sessions.size >= maxSessions) { fail('交易室目前已滿'); peer.close(1013); return; }
          id = randomBytes(24).toString('base64url');
          session = { engine: new TradingEngine(), count: new Set(), peer, detachedAt: 0 };
          // Keep known closing marks available even when the new shift begins after hours.
          for (const tick of Object.values(market.latest)) session.engine.tick(tick, tick.time);
          // Cached marks are for display; each connection must see a fresh live event before ordering.
          session.engine.setMarket('disconnected', time);
          sessions.set(id, session);
        }
        session.peer = peer;
        session.engine.setMarket(marketState(market.status(time)), time);
        for (const symbol of SYMBOLS) session.engine.setHalted(symbol, market.halts.has(symbol), time);
        clearTimeout(helloDeadline);
        send(peer, { type: 'session', session: id });
        sendState(session, time);
        return;
      }
      if (session.peer !== peer) return;
      if (message.type === 'order') {
        const { id, symbol, side, quantity } = message;
        if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,96}$/.test(id) || !SYMBOLS.includes(symbol)
          || !['buy','sell'].includes(side) || !Number.isSafeInteger(quantity) || quantity < 1) {
          fail('委託資料無效'); return;
        }
        if (!session.count.has(id) && session.count.size >= 256) { fail('本班已達委託上限，請先收班'); return; }
        session.count.add(id);
        session.engine.setMarket(marketState(market.status(time)), time);
        const order = session.engine.submit({ id, symbol, side, quantity }, time);
        if (order.status === 'rejected') fail(order.reason, 'order_rejected');
      } else if (message.type === 'finish') {
        session.engine.settle(time);
      } else {
        fail('未知的操作');
      }
      sendState(session, time);
    });
  });

  return { http, close() {
    clearInterval(broadcast);
    clearInterval(heartbeat);
    market.off('tick', onTick).off('halt', onHalt).off('status', onStatus);
    for (const peer of sockets.clients) peer.terminate();
    sockets.close();
    http.closeAllConnections();
    return new Promise(resolve => http.close(resolve));
  } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const key = process.env.MASSIVE_API_KEY;
  const source = process.env.MASSIVE_PUBLIC_SOURCE?.trim();
  const licensed = Boolean(key && source && process.env.MARKET_DATA_PUBLIC_DISPLAY === 'licensed');
  const market = new Market({ licensed, source: licensed ? source : '' });
  const readCloses = key && process.env.MARKET_EOD_PUBLIC_DISPLAY === 'licensed' ? closingReader(key) : undefined;
  const service = createService({ market, readCloses, origins: process.env.CLIENT_ORIGINS ?? defaultOrigins });
  const stopFeed = startMassive(market, key);
  const port = Number(process.env.PORT ?? 8787);
  service.http.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(`Night Desk market service on port ${port}`));
  for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => { stopFeed(); void service.close(); });
}
