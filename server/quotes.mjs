import { SYMBOLS } from '../src/engine.ts';
import { classifyUsSession } from '../src/sessions.ts';

const etPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function toEtInfo(timeMs) {
  const parts = Object.fromEntries(etPartsFormatter.formatToParts(timeMs).map(p => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function parseSymbolChart(symbol, payload, sessionInfo) {
  const result = payload?.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta) throw new Error(`Missing chart metadata for ${symbol}`);

  const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const closes = Array.isArray(result.indicators?.quote?.[0]?.close) ? result.indicators.quote[0].close : [];
  const points = [];
  const regularClosesByDate = {};

  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const price = closes[i];
    if (!Number.isFinite(ts) || !Number.isFinite(price) || price <= 0) continue;
    const timeMs = Math.round(ts * 1000);
    points.push({ time: timeMs, price });
    const et = toEtInfo(timeMs);
    if (et.minutes >= 570 && et.minutes <= 960) {
      regularClosesByDate[et.date] = round2(price);
    }
  }

  const regTimeMs = Number.isFinite(meta.regularMarketTime) ? Math.round(meta.regularMarketTime * 1000) : 0;
  const regPriceRaw = Number.isFinite(meta.regularMarketPrice) && meta.regularMarketPrice > 0
    ? meta.regularMarketPrice
    : points.at(-1)?.price;
  if (!Number.isFinite(regPriceRaw) || regPriceRaw <= 0) {
    throw new Error(`Invalid market price for ${symbol}`);
  }
  const regularClose = round2(regPriceRaw);
  if (regTimeMs > 0) {
    regularClosesByDate[toEtInfo(regTimeMs).date] = regularClose;
  }

  const sortedDates = Object.keys(regularClosesByDate).sort();
  const prevDailyClose = sortedDates.length >= 2
    ? regularClosesByDate[sortedDates[sortedDates.length - 2]]
    : undefined;
  const metaPrevClose = Number.isFinite(meta.chartPreviousClose) && meta.chartPreviousClose > 0
    ? round2(meta.chartPreviousClose)
    : Number.isFinite(meta.previousClose) && meta.previousClose > 0
      ? round2(meta.previousClose)
      : regularClose;

  let activePrice = regularClose;
  let referenceClose = prevDailyClose ?? metaPrevClose;
  let marketTime = regTimeMs || points.at(-1)?.time || Date.now();

  if (sessionInfo.session === 'regular') {
    const latest = points.at(-1);
    activePrice = latest && latest.time >= regTimeMs ? round2(latest.price) : regularClose;
    referenceClose = metaPrevClose;
    if (latest && latest.time > marketTime) marketTime = latest.time;
  } else if (sessionInfo.session === 'pre' || sessionInfo.session === 'post' || sessionInfo.session === 'overnight') {
    const fullday = Number.isFinite(meta.fulldayPrice) && meta.fulldayPrice > 0 ? round2(meta.fulldayPrice) : undefined;
    const latest = points.at(-1);
    if (fullday !== undefined) {
      activePrice = fullday;
      if (latest && latest.time > marketTime) marketTime = latest.time;
    } else if (latest && latest.time > regTimeMs) {
      activePrice = round2(latest.price);
      marketTime = latest.time;
    } else {
      activePrice = regularClose;
    }
    referenceClose = regularClose;
  }

  const series = points.slice(-59).map(p => round2(p.price));
  if (series[series.length - 1] !== activePrice) {
    series.push(activePrice);
  }
  if (series.length > 60) series.shift();

  const changePercent = referenceClose > 0 ? ((activePrice / referenceClose) - 1) * 100 : 0;

  return {
    quote: {
      price: activePrice,
      regularClose,
      referenceClose,
      changePercent,
      marketTime,
      series,
    },
    regularClosesByDate,
  };
}

/** Fetches live US equity quotes across pre/regular/post/overnight/closed sessions with short caching. */
export function quoteReader({ request = fetch, clock = Date.now, ttlMs = 3500 } = {}) {
  let cached = null;
  let expiresAt = 0;
  let pending;

  async function refresh() {
    const now = clock();
    const sessionInfo = classifyUsSession(now);
    const parsedEntries = await Promise.all(
      SYMBOLS.map(async symbol => {
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=2m&includePrePost=true&range=5d`;
        const res = await request(url, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(6500),
          redirect: 'error',
        });
        if (!res.ok) throw new Error(`Quote upstream HTTP ${res.status} for ${symbol}`);
        const payload = await res.json();
        return [symbol, parseSymbolChart(symbol, payload, sessionInfo)];
      }),
    );

    const quotes = {};
    const dateMaps = {};
    for (const [symbol, parsed] of parsedEntries) {
      quotes[symbol] = parsed.quote;
      dateMaps[symbol] = parsed.regularClosesByDate;
    }

    const commonDates = Object.keys(dateMaps[SYMBOLS[0]])
      .filter(date => SYMBOLS.every(sym => Number.isFinite(dateMaps[sym][date])))
      .sort()
      .slice(-5);

    const closes = commonDates.map(date => ({
      date,
      prices: Object.fromEntries(SYMBOLS.map(sym => [sym, dateMaps[sym][date]])),
    }));

    cached = {
      available: true,
      source: 'Yahoo Finance · 美股即時報價',
      fetchedAt: now,
      stale: false,
      session: sessionInfo,
      quotes,
      closes,
    };
    expiresAt = now + ttlMs;
    return cached;
  }

  return async () => {
    const now = clock();
    if (cached && now >= cached.fetchedAt && now < expiresAt) {
      return { ...cached, session: classifyUsSession(now) };
    }
    if (!pending) {
      pending = refresh()
        .catch(() => (cached ? { ...cached, session: classifyUsSession(clock()), stale: true } : null))
        .finally(() => { pending = undefined; });
    }
    return pending;
  };
}
