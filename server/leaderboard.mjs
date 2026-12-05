import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_SEEDS = [
  {
    playerName: '哲哲本人 (0050信仰)',
    rankTitle: 'Lv.4 華西街傳奇大鱷',
    market: 'tw',
    modeLabel: '台股加權日盤',
    returnPct: 18.4,
    pnlTwd: 248000,
    totalNetProfitTwd: 920000,
    hospitalVisitsCount: 0,
    badge: '🏯 信義區旋轉豪宅潛在屋主',
    updatedAt: '2026-12-01T09:00:00.000Z',
  },
  {
    playerName: '清流君信徒',
    rankTitle: 'Lv.3 投信王牌經理人',
    market: 'us',
    modeLabel: '美股 24H 即時報價',
    returnPct: 9.2,
    pnlTwd: 84000,
    totalNetProfitTwd: 410000,
    hospitalVisitsCount: 0,
    badge: '📊 華西街穩健指數大贏家',
    updatedAt: '2026-12-01T10:15:00.000Z',
  },
  {
    playerName: '信義區巴逆逆',
    rankTitle: 'Lv.1 華西街菜鳥實習生',
    market: 'us',
    modeLabel: '5x 當沖實驗室',
    returnPct: -28.6,
    pnlTwd: -91520,
    totalNetProfitTwd: -245000,
    hospitalVisitsCount: 4,
    badge: '🚑 信義急診室職災病患',
    updatedAt: '2026-12-01T11:30:00.000Z',
  },
  {
    playerName: '阿哲歐印哥',
    rankTitle: 'Lv.1 華西街菜鳥實習生',
    market: 'tw',
    modeLabel: '台股日內實盤',
    returnPct: -19.4,
    pnlTwd: -62080,
    totalNetProfitTwd: -138000,
    hospitalVisitsCount: 2,
    badge: '📦 大安森林公園紙箱榮譽住戶',
    updatedAt: '2026-12-01T12:00:00.000Z',
  },
];

function sanitizeText(value, fallback, maxLen = 40) {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\r\n\t<>]/g, ' ').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function normalizeEntry(raw) {
  const playerName = sanitizeText(raw?.playerName, '無名操盤手', 18);
  const market = raw?.market === 'tw' ? 'tw' : 'us';
  const returnPct = Number.isFinite(Number(raw?.returnPct)) ? Math.round(Number(raw.returnPct) * 100) / 100 : 0;
  const pnlTwd = Number.isFinite(Number(raw?.pnlTwd)) ? Math.round(Number(raw.pnlTwd)) : 0;
  const totalNetProfitTwd = Number.isFinite(Number(raw?.totalNetProfitTwd)) ? Math.round(Number(raw.totalNetProfitTwd)) : 0;
  const hospitalVisitsCount = Number.isFinite(Number(raw?.hospitalVisitsCount))
    ? Math.max(0, Math.trunc(Number(raw.hospitalVisitsCount)))
    : 0;
  return {
    playerName,
    rankTitle: sanitizeText(raw?.rankTitle, 'Lv.1 華西街菜鳥實習生', 28),
    market,
    modeLabel: sanitizeText(raw?.modeLabel, '即時盤口', 28),
    returnPct,
    pnlTwd,
    totalNetProfitTwd,
    hospitalVisitsCount,
    badge: sanitizeText(raw?.badge, '📈 華西街操盤手', 36),
    updatedAt: new Date().toISOString(),
  };
}

export function createLeaderboardStore(filePath = path.join(process.cwd(), 'data', 'leaderboard.json')) {
  let entries = DEFAULT_SEEDS.map(item => ({ ...item }));
  if (filePath) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (Array.isArray(parsed) && parsed.length > 0) {
          entries = parsed.map(normalizeEntry);
        }
      }
    } catch {
      /* fallback to default seeds */
    }
  }

  function persist() {
    if (!filePath) return;
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(entries, null, 2), 'utf8');
    } catch {
      /* ignore write errors in read-only env */
    }
  }

  function boards() {
    const heroes = [...entries]
      .sort((a, b) => b.totalNetProfitTwd - a.totalNetProfitTwd || b.returnPct - a.returnPct)
      .slice(0, 20);
    const leeks = [...entries]
      .sort((a, b) => a.returnPct - b.returnPct || a.totalNetProfitTwd - b.totalNetProfitTwd)
      .slice(0, 20);
    const hospital = [...entries]
      .filter(item => item.hospitalVisitsCount > 0 || item.returnPct <= -15)
      .sort((a, b) => b.hospitalVisitsCount - a.hospitalVisitsCount || a.returnPct - b.returnPct)
      .slice(0, 20);
    return { heroes, leeks, hospital, totalCount: entries.length };
  }

  function submit(payload) {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, reason: '無效的排行榜資料格式' };
    }
    if (typeof payload.playerName !== 'string' || !payload.playerName.trim()) {
      return { ok: false, reason: '請填寫操盤手暱稱' };
    }
    const entry = normalizeEntry(payload);
    const existingIndex = entries.findIndex(
      item => item.playerName === entry.playerName && item.market === entry.market,
    );
    if (existingIndex >= 0) {
      entries[existingIndex] = entry;
    } else {
      entries.push(entry);
    }
    if (entries.length > 120) {
      entries = entries.slice(-120);
    }
    persist();
    return { ok: true, entry, ...boards() };
  }

  return { boards, submit };
}

function readJsonBody(req, limitBytes = 16 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

export async function handleLeaderboardHttp(req, res, store) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'GET') {
    res.statusCode = 200;
    res.end(JSON.stringify(store.boards()));
    return;
  }
  if (req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const result = store.submit(body);
      res.statusCode = result.ok ? 200 : 400;
      res.end(JSON.stringify(result));
    } catch (error) {
      const msg = error instanceof Error && error.message === 'PAYLOAD_TOO_LARGE'
        ? '上傳內容過大'
        : '無效的 JSON 格式';
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, reason: msg }));
    }
    return;
  }
  res.statusCode = 405;
  res.setHeader('Allow', 'GET, POST');
  res.end(JSON.stringify({ ok: false, reason: 'Method not allowed' }));
}
