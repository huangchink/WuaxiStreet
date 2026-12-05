import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { Market } from './market.mjs';
import { createService } from './index.mjs';

const monday = Date.parse('2026-11-30T15:00:00Z');
const origin = 'https://game.example';
function openMarket(time = monday) {
  const market = new Market({ licensed: true, source: 'TEST' });
  market.calendar([], time);
  market.exchangeAt = time;
  market.exchange = 'open';
  market.connection = 'online';
  return market;
}
const trade = (t, p, q, extra) => ({ ev: 'T', sym: 'AAPL', t, p, q, s: 100, c: [0], ...extra });

test('Eastern core session, summer hours, holiday, early close and stale lookup', () => {
  const early = Date.parse('2026-11-27T17:59:59Z');
  const m = openMarket(early);
  m.calendar([{date:'2026-11-27', exchange:'NASDAQ',status:'early-close',open:'2026-11-27T14:30Z',close:'2026-11-27T18:00Z'}], early);
  assert.equal(m.market(early), 'open');
  assert.equal(m.market(early + 1000), 'closed');
  m.calendar([], early + 500);
  assert.equal(m.market(early + 1000), 'closed');
  const summer = Date.parse('2026-07-02T13:30:00Z');
  const s = openMarket(summer);
  assert.equal(s.market(summer), 'open');
  assert.equal(s.market(summer - 1), 'closed');
  assert.equal(s.market(summer + 60000), 'unknown');
  const holiday = Date.parse('2026-11-26T15:00Z');
  m.calendar([{date:'2026-11-26', exchange:'NASDAQ', status:'closed'}], holiday);
  assert.equal(m.market(holiday), 'closed');
  assert.equal(m.market(Date.parse('2026-11-28T15:00Z')), 'closed');
});

test('filters non-last sales, delayed/reversed events, halt and reopening frames', () => {
  const m = openMarket();
  const prices = [];
  m.on('tick', tick => prices.push(tick.price));
  m.ingest(trade(monday, 100, 10), monday);
  m.ingest(trade(monday + 1, 6, 9), monday + 1);
  m.ingest(trade(monday + 1, 9, 11, { c:[0, 37] }), monday + 1);
  m.ingest(trade(monday + 1, 9, 12, { sym:'OTHER' }), monday + 1);
  m.ingest(trade(monday + 1, 10, 13), monday + 15000);
  m.ingest({ ev:'LULD', T:'AAPL', t:(monday + 2) * 1e6, q:11, i:[17] }, monday + 2);
  m.ingest(trade(monday + 3, 10, 14), monday + 3);
  m.ingest({ ev:'LULD', T:'AAPL', t:monday + 1, q:10, i:[18] }, monday + 3);
  assert.ok(m.halts.has('AAPL'));
  m.ingest({ ev:'LULD', T:'AAPL', t:monday + 4, q:12, i:[18] }, monday + 4);
  m.ingest(trade(monday + 3, 10, 14), monday + 5);
  m.ingest(trade(monday + 5, 101, 15), monday + 5);
  assert.deepEqual(prices, [100, 101]);
});

async function listen(service) {
  service.http.listen(0, '127.0.0.1');
  await once(service.http, 'listening');
  return 'http://127.0.0.1:' + service.http.address().port;
}

async function client(url, session) {
  const peer = new WebSocket(url.replace('http://', 'ws://') + '/api/live', { origin });
  const received = [];
  let next;
  peer.on('message', data => {
    received.push(JSON.parse(data));
    next?.();
  });
  await once(peer, 'open');
  const send = message => peer.send(JSON.stringify(message));
  send({ type:'hello', session });
  async function read(type, predicate = () => true) {
    for (;;) {
      const index = received.findIndex(msg => msg.type === type && predicate(msg));
      if (index >= 0) return received.splice(index, 1)[0];
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Timeout: ' + type)), 3000);
        next = () => { clearTimeout(timer); next = undefined; resolve(); };
      });
    }
  }
  return { peer, send, read };
}

test('no configured license disables websocket, status CORS uses exact origin', async t => {
  const service = createService({ market: new Market(), origins: origin });
  const url = await listen(service);
  t.after(() => service.close());
  const res = await fetch(url + '/api/status', { headers:{ Origin:origin } });
  assert.equal((await res.json()).available, false);
  assert.equal(res.headers.get('access-control-allow-origin'), origin);
  const denied = await fetch(url + '/api/status', { headers:{ Origin:'https://somewhere.example' } });
  assert.equal(denied.status, 403);
  const peer = new WebSocket(url.replace('http://', 'ws://') + '/api/live', { origin });
  const [error] = await once(peer, 'error');
  assert.match(error.message, /403/);
});

test('real sockets isolate accounts, reject price injection, deduplicate retries and resume a shift', async t => {
  let time = monday;
  const market = openMarket();
  const service = createService({ market, origins:origin, now:() => time });
  const url = await listen(service);
  t.after(() => service.close());
  const first = await client(url), second = await client(url);
  const identity = (await first.read('session')).session;
  assert.notEqual(identity, (await second.read('session')).session);
  market.ingest(trade(++time, 100, 1), time);
  const request = { type:'order', id:'first-buy', side:'buy', symbol:'AAPL', quantity:10, price:1 };
  first.send(request);
  await first.read('state', m => m.account.orders[0]?.status === 'pending');
  first.send({ type:'tick', symbol:'AAPL', price:99999 });
  await first.read('error');
  market.ingest(trade(++time, 100, 2), time);
  first.send(request);
  let state = await first.read('state', m => m.account.orders[0]?.status === 'filled');
  assert.equal(state.account.cash, 9000);
  assert.equal(state.account.positions.AAPL, 10);
  assert.equal(state.account.orders.length, 1);
  first.send({ type:'order', id:'pending', side:'sell', symbol:'AAPL', quantity:1 });
  await first.read('state', m => m.account.orders[1]?.status === 'pending');
  first.peer.close();
  await once(first.peer, 'close');
  const resumed = await client(url, identity);
  state = await resumed.read('state');
  assert.equal(state.account.orders[1].status, 'cancelled');
  market.ingest(trade(++time, 102, 3), time);
  resumed.send({ type:'order', id:'sell-four', side:'sell', symbol:'AAPL', quantity:4 });
  await resumed.read('state', m => m.account.orders[2]?.status === 'pending');
  market.ingest(trade(++time, 102, 4), time);
  resumed.send({ type:'finish' });
  state = await resumed.read('state', m => m.account.settled);
  assert.equal(state.account.cash, 9408);
  assert.equal(state.account.positions.AAPL, 6);
  assert.equal(state.account.equity, 10020);
  second.send({ type:'finish' });
  assert.equal((await second.read('state', m => m.account.settled)).account.equity, 10000);
  const expired = await client(url, 'missing');
  assert.equal((await expired.read('error')).code, 'session_expired');
});

test('holdings revalue while detached; after-hours reconnection and cold account use the closing mark', async t => {
  let time = Date.parse('2026-11-30T20:59:55Z');
  const market = openMarket(time);
  const service = createService({ market, origins:origin, now:() => time });
  const url = await listen(service);
  t.after(() => service.close());
  const player = await client(url);
  const identity = (await player.read('session')).session;
  market.ingest(trade(++time, 100, 10), time);
  player.send({ type:'order', id:'buy-ten', side:'buy', symbol:'AAPL', quantity:10 });
  await player.read('state', m => m.account.orders[0]?.status === 'pending');
  market.ingest(trade(++time, 100, 11), time);
  player.peer.close();
  await once(player.peer, 'close');
  market.ingest(trade(++time, 103, 12), time);
  time = Date.parse('2026-11-30T21:00:00Z');
  market.emit('status');
  market.ingest(trade(time, 99, 13), time);
  const resumed = await client(url, identity);
  const view = await resumed.read('state');
  assert.equal(view.account.market, 'closed');
  assert.equal(view.account.equity, 10030);
  assert.equal(view.account.quotes.AAPL.price, 103);
  const visitor = await client(url);
  const fresh = await visitor.read('state');
  assert.equal(fresh.account.quotes.AAPL.price, 103);
  assert.equal(fresh.account.equity, 10000);
});
import { closingReader } from './closes.mjs';

test('daily closes use one completed session across a holiday, exclude after-hours and cache requests', async () => {
  let calls = 0;
  const read = closingReader('fixture', async url => {
    calls++;
    const [symbol,date] = new URL(url).pathname.split('/').slice(-2);
    if (date === '2026-11-27') return {status:404};
    if (date === '2026-11-26') return {status:404};
    return {ok:true, json:async()=>({status:'OK',symbol,from:date,close:123,afterHours:456})};
  }, () => Date.parse('2026-11-30T15:00:00Z'));
  const [a,b] = await Promise.all([read(),read()]);
  assert.deepEqual(a,{date:'2026-11-25',prices:{AAPL:123,MSFT:123,NVDA:123}});
  assert.deepEqual(b,a);
  await read();
  assert.equal(calls,9);
});

test('GET /api/quotes exposes quoteReader payload with CORS check', async t => {
  const service = createService({
    market: new Market(),
    origins: origin,
    readQuotes: async () => ({ available: true, session: { session: 'pre', tradable: true }, quotes: {} }),
  });
  const url = await listen(service);
  t.after(() => service.close());
  const res = await fetch(url + '/api/quotes', { headers: { Origin: origin } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.available, true);
  assert.equal(body.session.session, 'pre');
});

test('GET and POST /api/leaderboard maintain 3 boards and validate submissions', async t => {
  const service = createService({
    market: new Market(),
    origins: origin,
    readQuotes: async () => ({ available: false }),
  });
  const url = await listen(service);
  t.after(() => service.close());

  const initRes = await fetch(url + '/api/leaderboard', { headers: { Origin: origin } });
  assert.equal(initRes.status, 200);
  const initBoards = await initRes.json();
  assert.ok(Array.isArray(initBoards.heroes) && initBoards.heroes.length >= 1);
  assert.ok(Array.isArray(initBoards.leeks) && initBoards.leeks.length >= 1);
  assert.ok(Array.isArray(initBoards.hospital) && initBoards.hospital.length >= 1);

  const badRes = await fetch(url + '/api/leaderboard', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerName: '   ' }),
  });
  assert.equal(badRes.status, 400);

  const postRes = await fetch(url + '/api/leaderboard', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerName: '測試大鱷阿明',
      rankTitle: 'Lv.4 華西街傳奇大鱷',
      market: 'tw',
      modeLabel: '台股測試',
      returnPct: 25.5,
      pnlTwd: 76500,
      totalNetProfitTwd: 1_250_000,
      hospitalVisitsCount: 7,
      badge: '🏯 信義區旋轉豪宅潛在屋主',
    }),
  });
  assert.equal(postRes.status, 200);
  const postData = await postRes.json();
  assert.equal(postData.ok, true);
  assert.equal(postData.heroes[0].playerName, '測試大鱷阿明');
  assert.equal(postData.hospital[0].playerName, '測試大鱷阿明');
});
