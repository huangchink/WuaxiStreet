import type { MarketMode } from './rivals.ts'

export type UpgradeId =
  | 'vip_fee'
  | 'margin_5x'
  | 'insider_antenna'
  | 'gold_woodfish'
  | 'espresso_pro'
  | 'riot_door'
  | 'gold_keyboard'
  | 'rolex_clock'
  | 'gold_bull_statue'
  | 'dadaocheng_yacht_pass'
  | 'xinyi_mansion_deed'

export type AchievementId =
  | 'first_trade'
  | 'beat_qingliu'
  | 'beat_buffett'
  | 'short_king'
  | 'taco_survivor'
  | 'raid_hero'
  | 'margin_call'
  | 'park_cardboard'
  | 'millionaire'
  | 'scenario_clear'
  | 'er_martyr'
  | 'loan_shark_winner'
  | 'yacht_owner'
  | 'mansion_owner'

export interface UpgradeItem {
  id: UpgradeId
  icon: string
  name: string
  costTwd: number
  effect: string
}

export interface AchievementItem {
  id: AchievementId
  icon: string
  name: string
  desc: string
}

export interface CareerRank {
  level: number
  title: string
  minProfitTwd: number
  perk: string
}

export interface DailyGoal {
  id: 'return_5' | 'beat_qingliu' | 'beat_buffett' | 'survive_profit'
  title: string
  rewardTwd: number
}

export interface ShiftRecord {
  day: number
  market: MarketMode
  modeLabel: string
  returnPct: number
  pnlTwd: number
  beatBuffett: boolean
  beatQingliu: boolean
  date: string
}

export interface CareerSave {
  version: 1
  playerName: string
  day: number
  totalNetProfitTwd: number
  walletTwd: number
  roundsPlayed: number
  winsVsBuffett: number
  winsVsQingliu: number
  raidsCleared: number
  shortProfitsCount: number
  tacoEventsSeen: number
  marginCallsCount: number
  hospitalVisitsCount: number
  upgrades: UpgradeId[]
  achievements: AchievementId[]
  history: ShiftRecord[]
  tutorialDone: boolean
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const CAREER_STORAGE_KEY = 'huaxi-trader-save-v1'
export const USD_TO_TWD = 32

export const CAREER_RANKS: readonly CareerRank[] = [
  { level: 1, title: 'Lv.1 華西街菜鳥實習生', minProfitTwd: -Infinity, perk: '開啟現股＋2x融資交易權限' },
  { level: 2, title: 'Lv.2 資深當沖操盤手', minProfitTwd: 30_000, perk: '交易室老手，解鎖全勤獎金加成' },
  { level: 3, title: 'Lv.3 投信王牌經理人', minProfitTwd: 150_000, perk: '掌握機構法人資金脈動' },
  { level: 4, title: 'Lv.4 華西街傳奇大鱷', minProfitTwd: 500_000, perk: '信義 42F 最高傳奇頭銜' },
]

export const UPGRADE_CATALOG: readonly UpgradeItem[] = [
  {
    id: 'vip_fee',
    icon: '💳',
    name: '券商 VIP 手續費 28 折卡',
    costTwd: 25_000,
    effect: '手續費率永久減免 70%，當沖隔日沖摩擦成本大幅下降。',
  },
  {
    id: 'margin_5x',
    icon: '⚡',
    name: '高槓桿 5x 信用擴容執照',
    costTwd: 60_000,
    effect: '解鎖 5x 高倍融資與融券做空額度（小心斷頭維持率！）。',
  },
  {
    id: 'insider_antenna',
    icon: '📡',
    name: '華西街內線財經天線',
    costTwd: 35_000,
    effect: '突發財經黑天鵝／TACO 利多提前 3 秒黃燈閃爍預警！',
  },
  {
    id: 'gold_woodfish',
    icon: '🪙',
    name: '24K 黃金電子木魚',
    costTwd: 20_000,
    effect: '每次敲電子木魚功德 +2，集滿信仰抗壓更強大。',
  },
  {
    id: 'espresso_pro',
    icon: '☕',
    name: '頂級雙份義式咖啡機',
    costTwd: 30_000,
    effect: '喝咖啡除了精神抖擻，還能瞬間把暴動護盾 HP 補滿 100！',
  },
  {
    id: 'riot_door',
    icon: '🛡️',
    name: '防暴強化裝甲裝備',
    costTwd: 45_000,
    effect: '散戶暴動衝進來時：手槍／西瓜刀傷害 +40%，受到傷害減少 35%！',
  },
  {
    id: 'gold_keyboard',
    icon: '⌨️',
    name: '24K 黃金機械鍵盤',
    costTwd: 38_000,
    effect: '42F 主桌鍵盤升級純金打造，敲單尊榮質感＋自帶富貴氣場。',
  },
  {
    id: 'rolex_clock',
    icon: '⌚',
    name: '綠金勞力士陀飛輪桌鐘',
    costTwd: 68_000,
    effect: '42F 交易桌左側擺放綠金桌鐘，奢華計時、分秒必賺。',
  },
  {
    id: 'gold_bull_statue',
    icon: '🐂',
    name: '純金華爾街衝鋒金牛像',
    costTwd: 88_000,
    effect: '42F 主桌右側鎮桌黃金巨牛，每日 KPI 獎金永久額外 +20%！',
  },
  {
    id: 'dadaocheng_yacht_pass',
    icon: '🛥️',
    name: '大稻埕私人遊艇會籍',
    costTwd: 120_000,
    effect: '解鎖《大稻埕私人遊艇》專屬登船權！隨時前往淡水河甲板開香檳慶功。',
  },
  {
    id: 'xinyi_mansion_deed',
    icon: '🏯',
    name: '信義區旋轉豪宅權狀',
    costTwd: 250_000,
    effect: '解鎖《信義區旋轉豪宅》專屬入場權與屋主身分！屋頂旋轉超跑展台＋私人管家正式歸你。',
  },
]

export const ACHIEVEMENT_CATALOG: readonly AchievementItem[] = [
  { id: 'first_trade', icon: '🎯', name: '初入華西街', desc: '完成至少一筆成交並結算上班日。' },
  { id: 'beat_qingliu', icon: '📊', name: '踢館指數教主', desc: '單輪報酬率跑贏清流君的指數組合。' },
  { id: 'beat_buffett', icon: '🥤', name: '幹掉奧馬哈股神', desc: '單輪報酬率跑贏巴菲特。' },
  { id: 'short_king', icon: '🐻', name: '空軍總司令', desc: '成功透過放空（賣出建空倉）在下跌中獲利結算。' },
  { id: 'taco_survivor', icon: '🌮', name: 'TACO 關稅倖存者', desc: '經歷川普 145% 關稅或 TACO 反轉行情並完成結算。' },
  { id: 'raid_hero', icon: '🔫', name: '華西街戰神', desc: '成功擊退 6 名因 -30% 暴動衝進交易室的憤怒散戶。' },
  { id: 'margin_call', icon: '💀', name: '斷頭紀念碑', desc: '高槓桿操作維持率跌破 15%，體驗遭券商強制平倉。' },
  { id: 'park_cardboard', icon: '📦', name: '大安森林公園 VIP', desc: '單輪報酬率慘跌 <= -15% 收班去睡紙箱。' },
  { id: 'millionaire', icon: '🛥️', name: '華西街大鱷', desc: '生涯累計淨利突破新台幣 500,000 元！' },
  { id: 'scenario_clear', icon: '🎬', name: '歷史見證者', desc: '完整通關一場歷史行情劇本模式。' },
  { id: 'er_martyr', icon: '🚑', name: '華西街職災烈士', desc: '在散戶暴動中被圍毆倒地，體驗被抬進信義區急診室。' },
  { id: 'loan_shark_winner', icon: '🦈', name: '信貸翻身戰神', desc: '向地下錢莊老王借高利貸週轉，最後仍正報酬成功上岸！' },
  { id: 'yacht_owner', icon: '🛥️', name: '大稻埕遊艇船東', desc: '購買《大稻埕私人遊艇會籍》，解鎖淡水河私人遊艇甲板。' },
  { id: 'mansion_owner', icon: '🏯', name: '陶朱隱園旋轉屋主', desc: '購買《信義區旋轉豪宅權狀》，超跑直接搭電梯停進客廳。' },
]

export const ER_MEDICAL_FEE_TWD = 30_000

export const NIGHT_MARKET_PRICES = {
  boba: 60,
  chicken: 85,
  stinkyTofu: 70,
  oysterOmelet: 80,
  pepperBun: 65,
  bubbleWaffle: 60,
  ringToss: 50,
  balloonDarts: 50,
  claw: 10,
  familymart: 55,
  ubikeRent: 10,
} as const

export function spendWallet(
  save: CareerSave,
  amountTwd: number,
  itemLabel?: string,
): { ok: boolean; spent: number; reason?: string; save: CareerSave } {
  const cost = Math.max(0, Math.round(amountTwd))
  if (save.walletTwd < cost) {
    const labelPart = itemLabel ? `${itemLabel} ` : ''
    return {
      ok: false,
      spent: 0,
      reason: `現金不足！${labelPart}需要 NT$${cost.toLocaleString()}（目前錢包剩餘 NT$${save.walletTwd.toLocaleString()}）`,
      save,
    }
  }
  return {
    ok: true,
    spent: cost,
    save: {
      ...save,
      walletTwd: save.walletTwd - cost,
    },
  }
}

export function earnWallet(save: CareerSave, amountTwd: number): CareerSave {
  const gain = Math.max(0, Math.round(amountTwd))
  return {
    ...save,
    walletTwd: save.walletTwd + gain,
  }
}

export function defaultCareerSave(): CareerSave {
  return {
    version: 1,
    playerName: '華西街操盤手',
    day: 1,
    totalNetProfitTwd: 0,
    walletTwd: 30_000,
    roundsPlayed: 0,
    winsVsBuffett: 0,
    winsVsQingliu: 0,
    raidsCleared: 0,
    shortProfitsCount: 0,
    tacoEventsSeen: 0,
    marginCallsCount: 0,
    hospitalVisitsCount: 0,
    upgrades: [],
    achievements: [],
    history: [],
    tutorialDone: false,
  }
}

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

export function loadCareer(storage: StorageLike | null = getDefaultStorage()): CareerSave {
  if (!storage) return defaultCareerSave()
  try {
    const raw = storage.getItem(CAREER_STORAGE_KEY)
    if (!raw) return defaultCareerSave()
    const parsed = JSON.parse(raw) as Partial<CareerSave>
    if (parsed.version !== 1) return defaultCareerSave()
    return {
      ...defaultCareerSave(),
      ...parsed,
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim()
          ? parsed.playerName.trim().slice(0, 18)
          : '華西街操盤手',
      upgrades: Array.isArray(parsed.upgrades) ? parsed.upgrades : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 15) : [],
    }
  } catch {
    return defaultCareerSave()
  }
}

export function saveCareer(save: CareerSave, storage: StorageLike | null = getDefaultStorage()): void {
  if (!storage) return
  try {
    storage.setItem(CAREER_STORAGE_KEY, JSON.stringify(save))
  } catch {
    /* ignore quota errors */
  }
}

export function resetCareer(storage: StorageLike | null = getDefaultStorage()): CareerSave {
  const fresh = defaultCareerSave()
  if (storage) {
    try {
      storage.removeItem(CAREER_STORAGE_KEY)
    } catch {
      /* ignore */
    }
  }
  saveCareer(fresh, storage)
  return fresh
}

export function getCareerRank(save: CareerSave): CareerRank {
  let current = CAREER_RANKS[0]!
  for (const r of CAREER_RANKS) {
    if (save.totalNetProfitTwd >= r.minProfitTwd) current = r
  }
  return current
}

const DAILY_GOALS: readonly DailyGoal[] = [
  { id: 'return_5', title: '今日 KPI：單輪報酬率達 +5.00% 以上', rewardTwd: 25_000 },
  { id: 'beat_qingliu', title: '今日 KPI：報酬率贏過清流君（指數教主）', rewardTwd: 22_000 },
  { id: 'beat_buffett', title: '今日 KPI：報酬率贏過巴菲特（股神）', rewardTwd: 30_000 },
  { id: 'survive_profit', title: '今日 KPI：零斷頭且本輪正報酬 (+NT$1 以上)', rewardTwd: 18_000 },
]

export function getDailyGoal(day: number): DailyGoal {
  const idx = Math.max(0, day - 1) % DAILY_GOALS.length
  return DAILY_GOALS[idx]!
}

export function getSceneUnlockRequirement(scene: string): UpgradeItem | null {
  if (scene === 'yacht') {
    return UPGRADE_CATALOG.find(u => u.id === 'dadaocheng_yacht_pass') ?? null
  }
  if (scene === 'mansion') {
    return UPGRADE_CATALOG.find(u => u.id === 'xinyi_mansion_deed') ?? null
  }
  return null
}

export function isSceneUnlocked(save: CareerSave, scene: string): boolean {
  const req = getSceneUnlockRequirement(scene)
  return req ? save.upgrades.includes(req.id) : true
}

export function buyUpgrade(
  save: CareerSave,
  id: UpgradeId,
): { ok: boolean; reason?: string; save: CareerSave } {
  if (save.upgrades.includes(id)) {
    return { ok: false, reason: '已經購買過此升級項目！', save }
  }
  const item = UPGRADE_CATALOG.find(u => u.id === id)
  if (!item) {
    return { ok: false, reason: '找不到升級商品', save }
  }
  if (save.walletTwd < item.costTwd) {
    return { ok: false, reason: `戰利品錢包不足（需要 NT$${item.costTwd.toLocaleString()}）`, save }
  }
  const nextUpgrades = [...save.upgrades, id]
  const nextAchievements = [...save.achievements]
  if (id === 'xinyi_mansion_deed' && !nextAchievements.includes('mansion_owner')) {
    nextAchievements.push('mansion_owner')
  }
  if (id === 'dadaocheng_yacht_pass' && !nextAchievements.includes('yacht_owner')) {
    nextAchievements.push('yacht_owner')
  }
  const updated: CareerSave = {
    ...save,
    walletTwd: save.walletTwd - item.costTwd,
    upgrades: nextUpgrades,
    achievements: nextAchievements,
  }
  return { ok: true, save: updated }
}

export interface SettlementSummaryInput {
  market: MarketMode
  modeLabel: string
  pnl: number
  returnPct: number
  filledCount: number
  beatBuffett: boolean
  beatQingliu: boolean
  hadShortProfit: boolean
  tacoSeenCount: number
  raidsClearedInShift: number
  marginCallsInShift: number
  scenarioCompleted: boolean
  knockedOutInShift?: boolean
  usedLoanInShift?: boolean
}

export interface SettlementOutcome {
  save: CareerSave
  newlyUnlocked: AchievementItem[]
  goalCompleted: boolean
  goalTitle: string
  bonusTwd: number
  pnlTwd: number
  medicalFeeTwd: number
}

export function recordShiftSettlement(
  save: CareerSave,
  input: SettlementSummaryInput,
): SettlementOutcome {
  const pnlTwd = Math.round(input.market === 'us' ? input.pnl * USD_TO_TWD : input.pnl)
  const goal = getDailyGoal(save.day)
  const knockedOut = Boolean(input.knockedOutInShift)

  let goalCompleted = false
  if (!knockedOut) {
    if (goal.id === 'return_5') goalCompleted = input.returnPct >= 5
    else if (goal.id === 'beat_qingliu') goalCompleted = input.beatQingliu
    else if (goal.id === 'beat_buffett') goalCompleted = input.beatBuffett
    else goalCompleted = pnlTwd > 0 && input.marginCallsInShift === 0
  }

  const kpiMultiplier = save.upgrades.includes('gold_bull_statue') ? 1.2 : 1
  const bonusTwd = goalCompleted ? Math.round(goal.rewardTwd * kpiMultiplier) : 0
  const medicalFeeTwd = knockedOut ? ER_MEDICAL_FEE_TWD : 0
  const earnedProfitToWallet = Math.max(0, pnlTwd)
  const nextTotalProfit = save.totalNetProfitTwd + pnlTwd - medicalFeeTwd
  const nextWallet = Math.max(0, save.walletTwd + earnedProfitToWallet + bonusTwd - medicalFeeTwd)

  const achSet = new Set<AchievementId>(save.achievements)
  const candidates: [AchievementId, boolean][] = [
    ['first_trade', input.filledCount > 0],
    ['beat_qingliu', input.beatQingliu && input.filledCount > 0],
    ['beat_buffett', input.beatBuffett && input.filledCount > 0],
    ['short_king', input.hadShortProfit],
    ['taco_survivor', input.tacoSeenCount > 0],
    ['raid_hero', save.raidsCleared + input.raidsClearedInShift > 0],
    ['margin_call', save.marginCallsCount + input.marginCallsInShift > 0],
    ['park_cardboard', input.returnPct <= -15],
    ['millionaire', nextTotalProfit >= 500_000],
    ['scenario_clear', input.scenarioCompleted],
    ['er_martyr', knockedOut],
    ['loan_shark_winner', Boolean(input.usedLoanInShift) && !knockedOut && pnlTwd > 0],
    ['yacht_owner', save.upgrades.includes('dadaocheng_yacht_pass')],
    ['mansion_owner', save.upgrades.includes('xinyi_mansion_deed')],
  ]

  const newlyUnlocked: AchievementItem[] = []
  for (const [id, ok] of candidates) {
    if (ok && !achSet.has(id)) {
      achSet.add(id)
      const item = ACHIEVEMENT_CATALOG.find(a => a.id === id)
      if (item) newlyUnlocked.push(item)
    }
  }

  const nowDate = new Date().toISOString().slice(0, 10)
  const nextRecord: ShiftRecord = {
    day: save.day,
    market: input.market,
    modeLabel: knockedOut ? `${input.modeLabel} · 🚑急診` : input.modeLabel,
    returnPct: Math.round(input.returnPct * 100) / 100,
    pnlTwd: pnlTwd - medicalFeeTwd,
    beatBuffett: input.beatBuffett,
    beatQingliu: input.beatQingliu,
    date: nowDate,
  }

  const nextSave: CareerSave = {
    ...save,
    day: save.day + 1,
    totalNetProfitTwd: nextTotalProfit,
    walletTwd: nextWallet,
    roundsPlayed: save.roundsPlayed + 1,
    winsVsBuffett: save.winsVsBuffett + (input.beatBuffett ? 1 : 0),
    winsVsQingliu: save.winsVsQingliu + (input.beatQingliu ? 1 : 0),
    raidsCleared: save.raidsCleared + input.raidsClearedInShift,
    shortProfitsCount: save.shortProfitsCount + (input.hadShortProfit ? 1 : 0),
    tacoEventsSeen: save.tacoEventsSeen + input.tacoSeenCount,
    marginCallsCount: save.marginCallsCount + input.marginCallsInShift,
    hospitalVisitsCount: (save.hospitalVisitsCount ?? 0) + (knockedOut ? 1 : 0),
    achievements: [...achSet],
    history: [nextRecord, ...save.history].slice(0, 15),
  }

  return {
    save: nextSave,
    newlyUnlocked,
    goalCompleted,
    goalTitle: goal.title,
    bonusTwd,
    pnlTwd,
    medicalFeeTwd,
  }
}
