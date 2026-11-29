import { SYMBOLS } from './engine.ts'
import type { Snapshot, SymbolId, Tick } from './engine.ts'

export type SceneId = 'floor' | 'rooftop' | 'yacht' | 'park'
export type NpcId = 'kevin' | 'ahzhe' | 'auntie' | 'kai' | 'senpai'
export type InteractId =
  | 'terminal'
  | 'woodfish'
  | 'coffee'
  | 'coin'
  | 'panic'
  | 'altar'
  | 'espresso'
  | 'shredder'
  | 'rooftop-door'
  | 'floor-door'
  | 'shout'
  | 'champagne'
  | 'cardboard'
  | 'npc-kevin'
  | 'npc-ahzhe'
  | 'npc-auntie'
  | 'npc-kai'
  | 'npc-senpai'

export interface ComedyStats {
  woodfishHits: number
  coffees: number
  caffeineUntil: number
  panicPresses: number
  panicArmed: boolean
  prayers: number
  coinFlips: number
  shredded: number
}

export function createComedyStats(): ComedyStats {
  return {
    woodfishHits: 0,
    coffees: 0,
    caffeineUntil: 0,
    panicPresses: 0,
    panicArmed: false,
    prayers: 0,
    coinFlips: 0,
    shredded: 0,
  }
}

export interface FakeNewsEvent {
  id: string
  headline: string
  symbol?: SymbolId
  impact: number
  tag: string
}

export interface InternCall {
  symbol: SymbolId
  action: 'buy' | 'sell'
  speech: string
  createdAtStep: number
}

const FAKE_NEWS_POOL: readonly FakeNewsEvent[] = [
  {
    id: 'nvda-fengshui',
    symbol: 'NVDA',
    impact: 0.018,
    tag: '晶片玄學',
    headline: '快訊：NVIDIA 宣布下代 GPU 採用紫微斗數排程，華爾街分析師連夜補習八字',
  },
  {
    id: 'nvda-kuaikuai',
    symbol: 'NVDA',
    impact: -0.019,
    tag: '機房危機',
    headline: '驚爆：某超算中心機櫃上的綠色乖乖過期兩天，算力瞬間腰斬 15%',
  },
  {
    id: 'aapl-cat',
    symbol: 'AAPL',
    impact: 0.015,
    tag: '投行內幕',
    headline: '澄清：知名投行承認昨日 AAPL 目標價是橘貓踩到數字鍵打出來的，但市場表示買單',
  },
  {
    id: 'aapl-charger',
    symbol: 'AAPL',
    impact: -0.014,
    tag: '環保新品',
    headline: '快訊：Apple 為貫徹碳中和，新款手機改用「祈禱感應充電」，果粉震怒',
  },
  {
    id: 'msft-excel',
    symbol: 'MSFT',
    impact: 0.017,
    tag: '社畜剛需',
    headline: '利多：Microsoft 推出「老闆靠近自動切回空白 Excel」一鍵熱鍵，企業訂閱爆量',
  },
  {
    id: 'msft-update',
    symbol: 'MSFT',
    impact: -0.016,
    tag: '系統災情',
    headline: '悲報：Windows 在非農數據公布前 3 秒強制重開機更新，交易員集體崩潰',
  },
  {
    id: 'fed-egg',
    impact: 0.008,
    tag: '央行決議',
    headline: '聯準會主席受訪透露：本次利率決議取決於中午便當滷蛋有沒有滷透',
  },
  {
    id: 'quant-pork',
    impact: -0.009,
    tag: '量化翻車',
    headline: '獨家：某對沖基金 AI 誤解人類語意，半夜把風控資金全拿去掃貨冷凍豬腩肉期貨',
  },
  {
    id: 'nvda-leather',
    symbol: 'NVDA',
    impact: 0.016,
    tag: '穿搭經濟',
    headline: '時尚指標：黃仁勳換穿夏季透氣網眼皮衣，散熱概念股與 NVDA 同步走高',
  },
  {
    id: 'aapl-cloth',
    symbol: 'AAPL',
    impact: 0.013,
    tag: '奢華配件',
    headline: '新品發布：蘋果推出定價 999 美元擦拭布 Pro Max，支援 USB-C 與動態島',
  },
  {
    id: 'msft-clippy',
    symbol: 'MSFT',
    impact: -0.013,
    tag: '懷舊復辟',
    headline: '災難：迴紋針小助手 Clippy 取得管理員權限，開始幫全體員工自動發離職信',
  },
  {
    id: 'wallstreet-coffee',
    impact: 0.006,
    tag: '大盤體力',
    headline: '調查顯示華爾街本日成交量 68% 來自雙倍濃縮咖啡因過量後的滑鼠連點',
  },
  {
    id: 'nvda-gamer',
    symbol: 'NVDA',
    impact: -0.015,
    tag: '玩家怨念',
    headline: '傳聞：顯示卡定價高到可以用來直接抵押申請曼哈頓套房貸款',
  },
  {
    id: 'aapl-teaegg',
    symbol: 'AAPL',
    impact: 0.014,
    tag: '神秘資金',
    headline: '盤中異動：台北某棟大樓掃地阿姨宣布加碼 AAPL，市場解讀為長線買點',
  },
  {
    id: 'msft-teams',
    symbol: 'MSFT',
    impact: 0.015,
    tag: '辦公奇蹟',
    headline: '統計指出 Teams「已讀但假裝在開會」狀態功能讓全球社畜壽命延長三年',
  },
  {
    id: 'sec-woodfish',
    impact: 0.005,
    tag: '監管快訊',
    headline: 'SEC 正式公告：操盤手敲電子木魚積功德不構成內線交易，可放心狂敲',
  },
  {
    id: 'intern-signal',
    impact: -0.007,
    tag: '反指標警告',
    headline: '市場警報：實習生冥燈阿哲剛領到微薄薪水並打開下單視窗，各機構緊急避險',
  },
]

const MIN_MODIFIER = 0.72
const MAX_MODIFIER = 1.35

function clampModifier(value: number): number {
  return Math.min(MAX_MODIFIER, Math.max(MIN_MODIFIER, value))
}

interface SymbolModifier {
  current: number
  target: number
}

/** Manages fake news headlines, contrarian intern jinxes, and smooth synthetic multipliers. */
export class ComedyDirector {
  private readonly modifiers: Record<SymbolId, SymbolModifier> = {
    AAPL: { current: 1, target: 1 },
    MSFT: { current: 1, target: 1 },
    NVDA: { current: 1, target: 1 },
  }
  private stepCount = 0
  latestNews: FakeNewsEvent | undefined
  latestInternCall: InternCall | undefined

  getMultiplier(symbol: SymbolId): number {
    return this.modifiers[symbol].current
  }

  getTargetMultiplier(symbol: SymbolId): number {
    return this.modifiers[symbol].target
  }

  stepModifiers(): void {
    this.stepCount += 1
    for (const symbol of SYMBOLS) {
      const mod = this.modifiers[symbol]
      mod.current = clampModifier(mod.current + (mod.target - mod.current) * 0.22)
      mod.target = clampModifier(1 + (mod.target - 1) * 0.96)
    }
  }

  applyToTicks(ticks: Tick[]): Tick[] {
    return ticks.map(tick => {
      const factor = this.modifiers[tick.symbol]?.current ?? 1
      return {
        ...tick,
        price: Math.max(0.01, Math.round(tick.price * factor * 100) / 100),
      }
    })
  }

  nextFakeNews(random: () => number = Math.random): FakeNewsEvent {
    const candidates = this.latestNews
      ? FAKE_NEWS_POOL.filter(item => item.id !== this.latestNews!.id)
      : FAKE_NEWS_POOL
    const index = Math.min(candidates.length - 1, Math.floor(random() * candidates.length))
    const picked = candidates[Math.max(0, index)]!
    if (picked.symbol) {
      const mod = this.modifiers[picked.symbol]
      mod.target = clampModifier(mod.target * (1 + picked.impact))
    }
    this.latestNews = picked
    return picked
  }

  nextInternCall(random: () => number = Math.random): InternCall {
    const symbolIndex = Math.min(SYMBOLS.length - 1, Math.floor(random() * SYMBOLS.length))
    const symbol = SYMBOLS[Math.max(0, symbolIndex)]!
    // Ah-Zhe buys tops (70%) and panic-sells bottoms (30%); the market promptly moves opposite.
    const action: 'buy' | 'sell' = random() < 0.7 ? 'buy' : 'sell'
    const mod = this.modifiers[symbol]
    mod.target = clampModifier(mod.target * (action === 'buy' ? 0.978 : 1.024))

    const buyLines = [
      `「學長！我剛把下個月房租全歐印 ${symbol} 了！這次線型穩到不行！」`,
      `「兄弟們衝啊！我壓身家買進 ${symbol}，準備下週訂保時捷！」`,
      `「相信我之術！${symbol} 要噴到外太空了，我已經滿倉！」`,
    ]
    const sellLines = [
      `「救命啊我不玩了！我把 ${symbol} 全砍在阿呆谷最低點了！！」`,
      `「心態炸裂，${symbol} 我剛停損出清，再見了華爾街！」`,
    ]
    const pool = action === 'buy' ? buyLines : sellLines
    const speech = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]!

    const call: InternCall = {
      symbol,
      action,
      speech,
      createdAtStep: this.stepCount,
    }
    this.latestInternCall = call
    return call
  }

  reset(): void {
    for (const symbol of SYMBOLS) {
      this.modifiers[symbol].current = 1
      this.modifiers[symbol].target = 1
    }
    this.stepCount = 0
    this.latestNews = undefined
    this.latestInternCall = undefined
  }
}

export interface FortuneStick {
  number: number
  rank: '大吉' | '上吉' | '中吉' | '小吉' | '末吉' | '凶' | '大凶'
  title: string
  poem: string
  advice: string
}

const FORTUNE_POOL: readonly FortuneStick[] = [
  {
    number: 1,
    rank: '大吉',
    title: '金牛開光・閉眼歐印籤',
    poem: '技術分析全是空，線條畫滿也發瘋；不如木魚敲三下，買對一張就起飛。',
    advice: '宜：果斷進場、喝雙倍濃縮｜忌：研究財報與本益比',
  },
  {
    number: 8,
    rank: '上吉',
    title: '冥燈指路・反買發財籤',
    poem: '實習生喊穩到爆，主力微笑準備倒；悄悄反手接籌碼，年底遊艇自己挑。',
    advice: '宜：聆聽阿哲喊單並反向操作｜忌：跟單群組老師',
  },
  {
    number: 13,
    rank: '中吉',
    title: '阿姨茶葉蛋・長抱得道籤',
    poem: '少年追高心慌慌，阿姨拖地穩如山；抱得十年風與浪，股息買蛋吃不完。',
    advice: '宜：請教掃地阿姨｜忌：一分鐘看八百次損益',
  },
  {
    number: 24,
    rank: '小吉',
    title: '綠色乖乖・機房保平安籤',
    poem: '美股紅跌綠才漲，一包乖乖坐鎮旁；不求翻倍做股神，只求網路別斷線。',
    advice: '宜：誠心拜金牛｜忌：手滑拍開 PANIC 蓋',
  },
  {
    number: 37,
    rank: '末吉',
    title: '咖啡續命・手抖成交籤',
    poem: '三杯下肚手微抖，原本買一按成九；錯有錯著莫懊惱，權當財神替你押。',
    advice: '宜：少喝第四杯｜忌：開盤前檢查存款餘額',
  },
  {
    number: 44,
    rank: '凶',
    title: '主力點名・專割散戶籤',
    poem: '你買一股它跳水，你剛砍單它噴飛；天地之大無處逃，全市場就等你這單。',
    advice: '宜：敲木魚十下消災｜忌：情緒化加碼攤平',
  },
  {
    number: 49,
    rank: '大凶',
    title: 'HR 備箱・天台吹風籤',
    poem: '風控主管微笑近，手中紙箱早備齊；中央公園長椅暖，今晚月色特別圓。',
    advice: '宜：提前參觀天台吹風區｜忌：無視可用現金餘額',
  },
  {
    number: 66,
    rank: '上吉',
    title: '薪水小偷・不動如山籤',
    poem: '盤勢上沖又下洗，唯我喝茶裝忙碌；只要本日零下單，誰也別想割到我。',
    advice: '宜：巡視辦公室跟同事聊天｜忌：手癢按市價單',
  },
  {
    number: 77,
    rank: '中吉',
    title: '命運銅板・交給老天籤',
    poem: '漲跌機率五五開，分析半天也是猜；桌上銅板彈起來，對錯全推給老天。',
    advice: '宜：用命運硬幣決定方向｜忌：事後怪罪程式邏輯',
  },
  {
    number: 88,
    rank: '大吉',
    title: '天降橫財・香檳預備籤',
    poem: '紅盤閃耀破萬點，主管瞬間變臉笑；今晚遊艇已就位，不醉不歸不加班。',
    advice: '宜：高調路過 Kevin 面前｜忌：太早收班少賺一波',
  },
]

export function drawFortune(random: () => number = Math.random): FortuneStick {
  const index = Math.min(FORTUNE_POOL.length - 1, Math.floor(random() * FORTUNE_POOL.length))
  return FORTUNE_POOL[Math.max(0, index)]!
}

export interface NpcState {
  id: NpcId
  name: string
  role: string
  mood: 'happy' | 'neutral' | 'nagging' | 'box' | 'panic'
  prop: 'champagne' | 'clipboard' | 'box' | 'phone' | 'mop' | 'can' | 'bento'
  line: string
}

export interface NpcContext {
  account?: Snapshot
  mode: 'closes' | 'practice' | 'live'
  scene: SceneId
  internCall?: InternCall
  variant?: number
}

function pickLine(lines: readonly string[], variant = 0): string {
  return lines[((Math.trunc(variant) % lines.length) + lines.length) % lines.length]!
}

export function getNpcReaction(id: NpcId, context: NpcContext): NpcState {
  const { account, mode, scene, internCall, variant = 0 } = context
  const pnl = account?.pnl ?? 0
  const hasCashRejection = Boolean(account?.orders.some(order => order.status === 'rejected' && order.reason === '可用現金不足'))

  if (id === 'kevin') {
    if (scene === 'yacht' || pnl > 25) {
      return {
        id: 'kevin',
        name: '風控主管 Kevin',
        role: '看臉色大師',
        mood: 'happy',
        prop: 'champagne',
        line: pickLine([
          '我就知道你是我們部門的少年股神！年終分紅記得算我一份～',
          '這波操作太神啦！風險報告我都寫「在我的英明指導下穩健獲利」囉！',
          '需要我幫你按摩肩膀嗎？神手不要累著了！',
        ], variant),
      }
    }
    if (pnl <= -80) {
      return {
        id: 'kevin',
        name: '風控主管 Kevin',
        role: '人資兼快遞',
        mood: 'box',
        prop: 'box',
        line: pickLine([
          'HR 叫我先把空紙箱拿給你，省得收班還要排隊領，不用謝。',
          '沒關係啦，中央公園長椅今晚還有空位，風景不錯。',
          '你剛剛看的那條均線……其實是螢幕裂痕對吧？紙箱放這邊囉。',
        ], variant),
      }
    }
    return {
      id: 'kevin',
      name: '風控主管 Kevin',
      role: '背後靈風控',
      mood: 'nagging',
      prop: 'clipboard',
      line: pickLine(
        mode === 'closes'
          ? [
              '還在觀摩歷史收盤價喔？快切「模擬練習」開單讓我看看你的本事。',
              '公司冷氣費很貴的，盯著收盤數字不會自己生利息好嗎？（狂按原子筆）',
            ]
          : [
              '這單不設停損嗎？我阿嬤把錢存郵局績效都屌打你欸。',
              '發什麼呆？手抖就少喝點咖啡，帳面沒賺錢我筆就會一直按。（喀噠喀噠）',
              '你確定要這樣操作？我這邊《績效檢討表》已經開好 Word 檔了喔。',
            ],
        variant,
      ),
    }
  }

  if (id === 'ahzhe') {
    if (mode === 'practice' && internCall) {
      return {
        id: 'ahzhe',
        name: '實習生 冥燈阿哲',
        role: '行走反指標',
        mood: internCall.action === 'sell' ? 'panic' : 'happy',
        prop: 'phone',
        line: `${internCall.speech}（反著做勝率極高）`,
      }
    }
    return {
      id: 'ahzhe',
      name: '實習生 冥燈阿哲',
      role: '行走反指標',
      mood: 'neutral',
      prop: 'phone',
      line: pickLine([
        '學長！我昨天用星座運勢買股票，結果連星座專家都封鎖我了。',
        '只要我切去模擬模式喊買進，據說主力都會立刻按下倒貨鈕……錯覺吧？',
        '我的投資策略很簡單：看哪支名字好聽就歐印！',
      ], variant),
    }
  }

  if (id === 'auntie') {
    if (scene === 'park') {
      return {
        id: 'auntie',
        name: '掃地阿姨 林姐',
        role: '隱藏大戶',
        mood: 'neutral',
        prop: 'box',
        line: pickLine([
          '少年仔，紙箱夠不夠厚？阿姨家裡還多一個裝高階顯卡的大紙箱啦！',
          '沒事啦，住公園省房租，水電費歸零也是一種開源節流喔。',
        ], variant),
      }
    }
    if (hasCashRejection) {
      return {
        id: 'auntie',
        name: '掃地阿姨 林姐',
        role: '隱藏大戶',
        mood: 'nagging',
        prop: 'mop',
        line: '沒錢還想買那麼多股喔？年輕人腳踏實地，先把地拖乾淨比較實在。',
      }
    }
    if (pnl < 0) {
      return {
        id: 'auntie',
        name: '掃地阿姨 林姐',
        role: '隱藏大戶',
        mood: 'neutral',
        prop: 'mop',
        line: pickLine([
          '少年仔，追高吼？阿姨十年前買的 AAPL 放到現在都沒賣，要不要請你吃茶葉蛋？',
          '唉唷別哭啦，把手抬起來讓阿姨拖一下你的淚水。',
        ], variant),
      }
    }
    if (pnl > 0) {
      return {
        id: 'auntie',
        name: '掃地阿姨 林姐',
        role: '隱藏大戶',
        mood: 'happy',
        prop: 'mop',
        line: pickLine([
          '唷，賺點便當錢就笑成這樣？阿姨上個月領的股息都夠買你這張桌子囉。',
          '不錯喔有聽阿姨的話沒亂追高，晚上記得去吃顆加蛋滷肉飯。',
        ], variant),
      }
    }
    return {
      id: 'auntie',
      name: '掃地阿姨 林姐',
      role: '隱藏大戶',
      mood: 'neutral',
      prop: 'mop',
      line: pickLine([
        '年輕人不要天天盯螢幕，多看看窗外，啊記得腳抬起來我要拖地。',
        '茶水間左邊那尊金牛我有每天幫忙擦灰塵，拜一下比較穩啦。',
      ], variant),
    }
  }

  if (id === 'kai') {
    return {
      id: 'kai',
      name: '量化工程師 爆肝阿凱',
      role: '模型失控中',
      mood: 'panic',
      prop: 'can',
      line: pickLine([
        '為什麼我的 AI 模型凌晨三點把公司資金拿去買冷凍豬腩肉期貨啦！！',
        '我訓練了八百層神經網路，結果回測績效輸給掃地阿姨擲筊！！',
        '別問我迴歸係數了，我已經喝掉第六罐能量飲料，現在看螢幕有四個游標。',
      ], variant),
    }
  }

  return {
    id: 'senpai',
    name: '天台吹風前輩',
    role: '2021 山頂駐守',
    mood: 'neutral',
    prop: 'bento',
    line: pickLine([
      '別難過，學長我 2021 年買在山頂吹風吹到現在，便當都涼三年了……',
      '看開點，只要永遠不點開「我的帳本」，法律上就不算真的賠錢。',
      '這條欄杆很穩，吹夠冷風就回去按電子木魚吧。',
    ], variant),
  }
}

export type CoinOutcome = 'heads' | 'tails' | 'edge'

export function flipDestinyCoin(random: () => number = Math.random): CoinOutcome {
  const roll = random()
  if (roll < 0.475) return 'heads'
  if (roll < 0.95) return 'tails'
  return 'edge'
}

export interface ShiftRoast {
  badge: string
  title: string
  comment: string
  recommendedScene: SceneId
  statsLine: string
}

export function evaluateShiftRoast(account: Snapshot, stats: ComedyStats): ShiftRoast {
  const filledCount = account.orders.filter(order => order.status === 'filled').length
  const cashRejections = account.orders.filter(
    order => order.status === 'rejected' && order.reason === '可用現金不足',
  ).length
  const statsLine = `敲木魚 ${stats.woodfishHits} 次 · 灌咖啡 ${stats.coffees} 杯 · 碎掉風控手冊 ${stats.shredded} 頁`

  if (filledCount === 0 && account.orders.length === 0) {
    return {
      badge: '🏆 薪水小偷宗師',
      title: '只要我不買股票，主力就割不到我',
      comment: '整輪連一張單都沒下，完美利用公司冷氣與免費咖啡。Kevin 氣到牙癢癢卻拿你沒轍！',
      recommendedScene: 'floor',
      statsLine,
    }
  }
  if (stats.panicPresses > 0 && account.pnl < 0) {
    return {
      badge: '🚨 恐慌指數代言人',
      title: '警鈴還沒停，持股已經倒光光',
      comment: '你拍下 PANIC 鍵的手速比任何高頻交易程式都快，可惜賣在市場正要反彈前一秒。',
      recommendedScene: 'park',
      statsLine,
    }
  }
  if (cashRejections >= 2) {
    return {
      badge: '💸 無本當沖夢想家',
      title: '帳面一萬美元，下單氣勢一千萬',
      comment: `本輪共有 ${cashRejections} 次因「可用現金不足」被系統勸退，氣魄可嘉，錢包表示抗議。`,
      recommendedScene: account.pnl > 0 ? 'yacht' : 'park',
      statsLine,
    }
  }
  if (account.pnl <= -150) {
    return {
      badge: '📦 中央公園紙箱榮譽住戶',
      title: '華爾街體驗卡已到期，歡迎入住公園第一排',
      comment: 'Kevin 已經貼心替你打包好個人物品，掃地阿姨也預留了一個雙層顯卡厚紙箱給你防風。',
      recommendedScene: 'park',
      statsLine,
    }
  }
  if (filledCount >= 3 && account.pnl < 0) {
    return {
      badge: '🤝 華爾街慈善基金會會長',
      title: '感謝您無私為美股市場提供寶貴流動性',
      comment: '高買低賣行雲流水、毫不拖泥帶水，各大對沖基金今晚全體起立為你鼓掌致敬。',
      recommendedScene: 'park',
      statsLine,
    }
  }
  if (account.pnl < 0) {
    return {
      badge: '🥬 華爾街優質嫩韭菜',
      title: '翠綠鮮嫩，連金牛祭壇都還沒來得及拯救',
      comment: '小虧當買教訓，天台的風很涼，去吹一下再回來跟冥燈阿哲反著買吧！',
      recommendedScene: 'park',
      statsLine,
    }
  }
  if (account.pnl >= 150) {
    return {
      badge: '🛥️ 華爾街之狼（吉娃娃分部）',
      title: '遊艇香檳已開瓶！今晚消費全由公司買單',
      comment: '這波獲利直接讓風控主管 Kevin 跪著遞毛巾！請立即前往私人遊艇甲板享受人生巔峰。',
      recommendedScene: 'yacht',
      statsLine,
    }
  }
  if (account.pnl > 0) {
    return {
      badge: '🥚 茶葉蛋自由達成者',
      title: '小賺也是賺，今晚便當可以放心加滷蛋',
      comment: '至少沒賠錢還氣死了想看你笑話的 Kevin，遊艇甲板雖然小一號但一樣有香檳可以開！',
      recommendedScene: 'yacht',
      statsLine,
    }
  }
  return {
    badge: '🧘 佛系木魚操盤手',
    title: '不賺不賠，心中自有一片寧靜交易大廳',
    comment: '歷經市場驚濤駭浪，帳戶淨值剛好停在起點，堪稱金融界禪宗大師。',
    recommendedScene: 'floor',
    statsLine,
  }
}
