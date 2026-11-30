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

  const isIntradaySession = sessionInfo.session === 'pre' || sessionInfo.session === 'regular';
  const completedDates = Object.keys(regularClosesByDate)
    .filter(d => (isIntradaySession ? d < sessionInfo.etDate : true))
    .sort();
  const prevTradingClose = (Number.isFinite(meta.previousClose) && meta.previousClose > 0)
    ? round2(meta.previousClose)
    : completedDates.length > 0
      ? regularClosesByDate[completedDates[completedDates.length - 1]]
      : (Number.isFinite(meta.chartPreviousClose) && meta.chartPreviousClose > 0)
        ? round2(meta.chartPreviousClose)
        : regularClose;

  let activePrice = regularClose;
  let referenceClose = completedDates.length >= 2
    ? regularClosesByDate[completedDates[completedDates.length - 2]]
    : prevTradingClose;
  let marketTime = regTimeMs || points.at(-1)?.time || Date.now();

  if (sessionInfo.session === 'regular') {
    activePrice = Number.isFinite(meta.regularMarketPrice) && meta.regularMarketPrice > 0
      ? round2(meta.regularMarketPrice)
      : round2(points.at(-1)?.price ?? regularClose);
    referenceClose = prevTradingClose;
    const latest = points.at(-1);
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

  let seriesSource = points;
  if (sessionInfo.session === 'regular') {
    const todayRegular = points.filter(p => {
      const et = toEtInfo(p.time);
      return et.date === sessionInfo.etDate && et.minutes >= 570;
    });
    if (todayRegular.length >= 2) {
      seriesSource = todayRegular;
    } else {
      const todayAny = points.filter(p => toEtInfo(p.time).date === sessionInfo.etDate);
      if (todayAny.length > 0) seriesSource = todayAny;
    }
  }

  const series = seriesSource.slice(-59).map(p => round2(p.price));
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
  const symbolCache = new Map();
  let lastPayload = null;
  const pendingByKey = new Map();

  async function fetchSymbolChart(symbol, sessionInfo) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=2m&includePrePost=true&range=5d`;
    const res = await request(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(6500),
      redirect: 'error',
    });
    if (!res.ok) throw new Error(`Quote upstream HTTP ${res.status} for ${symbol}`);
    const payload = await res.json();
    return parseSymbolChart(symbol, payload, sessionInfo);
  }

  async function refresh(requested) {
    const now = clock();
    const sessionInfo = classifyUsSession(now);
    const staleSymbols = requested.filter(symbol => {
      const entry = symbolCache.get(symbol);
      return !entry || now < entry.fetchedAt || now >= entry.expiresAt || entry.session !== sessionInfo.session;
    });

    for (let i = 0; i < staleSymbols.length; i += 12) {
      const chunk = staleSymbols.slice(i, i + 12);
      const settled = await Promise.allSettled(
        chunk.map(async symbol => [symbol, await fetchSymbolChart(symbol, sessionInfo)]),
      );
      const doneAt = clock();
      for (let j = 0; j < chunk.length; j++) {
        const symbol = chunk[j];
        const outcome = settled[j];
        if (outcome.status === 'fulfilled') {
          const [, parsed] = outcome.value;
          symbolCache.set(symbol, {
            parsed,
            fetchedAt: now,
            expiresAt: doneAt + ttlMs,
            session: sessionInfo.session,
          });
        } else if (SYMBOLS.includes(symbol) && !symbolCache.has(symbol)) {
          throw outcome.reason;
        }
      }
    }

    const quotes = {};
    const dateMaps = {};
    for (const symbol of requested) {
      const entry = symbolCache.get(symbol);
      if (!entry) continue;
      quotes[symbol] = entry.parsed.quote;
      dateMaps[symbol] = entry.parsed.regularClosesByDate;
    }

    const isIntraday = sessionInfo.session === 'pre' || sessionInfo.session === 'regular';
    const baseDates = dateMaps[SYMBOLS[0]] ?? {};
    const allCommon = Object.keys(baseDates)
      .filter(date => SYMBOLS.every(sym => Number.isFinite(dateMaps[sym]?.[date])))
      .sort();
    const completedCommon = isIntraday ? allCommon.filter(date => date < sessionInfo.etDate) : allCommon;
    const commonDates = (completedCommon.length > 0 ? completedCommon : allCommon).slice(-5);

    const closes = commonDates.map(date => ({
      date,
      prices: Object.fromEntries(SYMBOLS.map(sym => [sym, dateMaps[sym][date]])),
    }));

    lastPayload = {
      available: true,
      source: 'Yahoo Finance · 美股即時報價',
      fetchedAt: now,
      stale: false,
      session: sessionInfo,
      quotes,
      closes,
    };
    return lastPayload;
  }

  return async (extraSymbols) => {
    const extras = Array.isArray(extraSymbols)
      ? extraSymbols
          .map(s => (typeof s === 'string' ? s.trim().toUpperCase() : ''))
          .filter(s => /^[A-Z][A-Z0-9.-]{0,9}$/.test(s) || ['^GSPC', '^IXIC', '^SOX'].includes(s))
      : [];
    const requested = [...new Set([...SYMBOLS, ...extras])].slice(0, 48);
    const now = clock();
    const sessionInfo = classifyUsSession(now);
    const allFresh = requested.every(symbol => {
      const entry = symbolCache.get(symbol);
      return entry && now >= entry.fetchedAt && now < entry.expiresAt && entry.session === sessionInfo.session;
    });

    if (allFresh && lastPayload && requested.every(s => lastPayload.quotes[s] || !symbolCache.has(s))) {
      const quotes = {};
      for (const symbol of requested) {
        const entry = symbolCache.get(symbol);
        if (entry) quotes[symbol] = entry.parsed.quote;
      }
      return { ...lastPayload, session: sessionInfo, quotes };
    }

    const key = requested.join(',');
    let promise = pendingByKey.get(key);
    if (!promise) {
      promise = refresh(requested)
        .catch(() => (lastPayload ? { ...lastPayload, session: classifyUsSession(clock()), stale: true } : null))
        .finally(() => { pendingByKey.delete(key); });
      pendingByKey.set(key, promise);
    }
    return promise;
  };
}
