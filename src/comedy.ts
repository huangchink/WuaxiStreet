import type { Snapshot } from './engine.ts'
import type { UsSession } from './sessions.ts'

export type SceneId = 'floor' | 'rooftop' | 'taipei' | 'yacht' | 'park' | 'er' | 'mansion'
export type NpcId =
  | 'kevin'
  | 'ahzhe'
  | 'auntie'
  | 'kai'
  | 'senpai'
  | 'banini'
  | 'qingliu'
  | 'buffett'
  | 'doctor'
  | 'zhezhe'
  | 'boss'
  | 'butler'
export type InteractId =
  | 'terminal'
  | 'woodfish'
  | 'coffee'
  | 'coin'
  | 'panic'
  | 'altar'
  | 'espresso'
  | 'shredder'
  | 'market-board'
  | 'pit-chatter'
  | 'tv-news'
  | 'meme-gamble'
  | 'meme-loss'
  | 'meme-money'
  | 'weapon-rack'
  | 'rooftop-door'
  | 'taipei-door'
  | 'floor-door'
  | 'shout'
  | 'boba'
  | 'chicken'
  | 'stinky-tofu'
  | 'oyster-omelet'
  | 'pepper-bun'
  | 'bubble-waffle'
  | 'ring-toss'
  | 'balloon-darts'
  | 'claw'
  | 'scooter'
  | 'familymart'
  | 'ubike-dock'
  | 'ubike-parked'
  | 'tourist-chat'
  | 'champagne'
  | 'cardboard'
  | 'iv-drip'
  | 'er-bill'
  | 'mansion-wine'
  | 'mansion-car'
  | 'npc-kevin'
  | 'npc-ahzhe'
  | 'npc-auntie'
  | 'npc-kai'
  | 'npc-senpai'
  | 'npc-banini'
  | 'npc-qingliu'
  | 'npc-buffett'
  | 'npc-doctor'
  | 'npc-zhezhe'
  | 'npc-boss'
  | 'npc-butler'

export interface ComedyStats {
  woodfishHits: number
  coffees: number
  caffeineUntil: number
  panicPresses: number
  panicArmed: boolean
  prayers: number
  coinFlips: number
  shredded: number
  clawPlays: number
  bobaDrinks: number
  knockedOut: boolean
  usedLoan: boolean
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
    clawPlays: 0,
    bobaDrinks: 0,
    knockedOut: false,
    usedLoan: false,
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
    advice: '宜：果斷進場、喝雙倍濃縮｜忌：熬夜看盤不睡覺',
  },
  {
    number: 8,
    rank: '上吉',
    title: '冥燈指路・反買發財籤',
    poem: '實習生喊穩到爆，主力微笑準備倒；悄悄反手接籌碼，大稻埕遊艇自己挑。',
    advice: '宜：聆聽阿哲喊單並反向操作｜忌：跟單群組老師',
  },
  {
    number: 13,
    rank: '中吉',
    title: '阿姨茶葉蛋・長抱得道籤',
    poem: '少年追高心慌慌，阿姨拖地穩如山；信義區收租數十載，股息買蛋吃不完。',
    advice: '宜：請教掃地阿姨｜忌：一分鐘看八百次損益',
  },
  {
    number: 24,
    rank: '小吉',
    title: '綠色乖乖・機房保平安籤',
    poem: '美股紅跌綠才漲，一包乖乖坐鎮旁；不求翻倍做股神，只求夜盤別滑價。',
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
    title: 'HR 備箱・大安公園籤',
    poem: '風控主管微笑近，手中紙箱早備齊；大安森林公園暖，今晚蚊子特別親。',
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
    advice: '宜：用命運硬幣決定方向｜忌：事後怪罪夜盤波動',
  },
  {
    number: 88,
    rank: '大吉',
    title: '天降橫財・香檳預備籤',
    poem: '綠盤閃耀破前高，主管瞬間變臉笑；今晚大稻埕已訂位，不醉不歸不加班。',
    advice: '宜：高調路過 Kevin 面前｜忌：太早收班少賺一波',
  },
]

export function drawFortune(random: () => number = Math.random): FortuneStick {
  const index = Math.min(FORTUNE_POOL.length - 1, Math.floor(random() * FORTUNE_POOL.length))
  return FORTUNE_POOL[Math.max(0, index)]!
}

export interface ClawPrize {
  kind: 'bull' | 'kuaikuai' | 'air' | 'egg'
  title: string
  message: string
}

const CLAW_PRIZES: readonly ClawPrize[] = [
  {
    kind: 'bull',
    title: '🏆 夾到「華爾街迷你金牛絨毛娃」！',
    message: '天選之手！連機台老闆都跑出來問你要不要改行專門操作機械手臂！',
  },
  {
    kind: 'kuaikuai',
    title: '💚 夾到「限定巨大綠色乖乖抱枕」！',
    message: '帶回 42F 放在主機旁邊，下週美股開盤保證一路綠到底！',
  },
  {
    kind: 'air',
    title: '💨 爪子在洞口無情鬆開，夾到了「信義區的空氣」！',
    message: '阿哲在旁邊拍手：「學長你看吧！這台跟美股一樣會在最後一秒洗你出去！」',
  },
  {
    kind: 'egg',
    title: '🥚 保夾贈送「超商茶葉蛋兌換券」！',
    message: '雖然沒中大獎，但至少比跟單冥燈阿哲划算多了。',
  },
]

export function drawClawPrize(random: () => number = Math.random): ClawPrize {
  const roll = random()
  if (roll < 0.2) return CLAW_PRIZES[0]!
  if (roll < 0.45) return CLAW_PRIZES[1]!
  if (roll < 0.85) return CLAW_PRIZES[2]!
  return CLAW_PRIZES[3]!
}

export interface NightMarketGameResult {
  tier: 'jackpot' | 'win' | 'small' | 'miss'
  title: string
  message: string
  rewardTwd: number
  meritBonus: number
}

export function drawNightMarketGame(
  game: 'ring-toss' | 'balloon-darts',
  rng: () => number = Math.random,
): NightMarketGameResult {
  const roll = rng()
  if (game === 'ring-toss') {
    if (roll < 0.12) {
      return {
        tier: 'jackpot',
        title: '🎯 套中壓軸最大尊金牛存錢筒！',
        message: '全場遊客鼓掌歡呼！老闆咬牙掏出獎金紅包 NT$150，功德 +3！',
        rewardTwd: 150,
        meritBonus: 3,
      }
    }
    if (roll < 0.42) {
      return {
        tier: 'win',
        title: '🎯 套中「多頭招財貓」布偶！',
        message: '準度堪比當沖鎖單！獲頒現金獎金 NT$80，功德 +1！',
        rewardTwd: 80,
        meritBonus: 1,
      }
    }
    if (roll < 0.75) {
      return {
        tier: 'small',
        title: '🎯 套中安慰獎「機房綠乖乖」一包！',
        message: '退回部分飲料券現金 NT$20，保佑明天開盤系統順暢，功德 +1！',
        rewardTwd: 20,
        meritBonus: 1,
      }
    }
    return {
      tier: 'miss',
      title: '🎯 塑膠圈全部彈飛啦！',
      message: '老闆笑咪咪遞水：「少年仔，這跟追高一樣不能太用力啦！」',
      rewardTwd: 0,
      meritBonus: 0,
    }
  }

  if (roll < 0.12) {
    return {
      tier: 'jackpot',
      title: '🎈 百發百中！射破整排金色氣球！',
      message: '神射手降臨夜市！老闆直接奉上頭獎獎金 NT$150，功德 +3！',
      rewardTwd: 150,
      meritBonus: 3,
    }
  }
  if (roll < 0.42) {
    return {
      tier: 'win',
      title: '🎈 連破五顆！帶走大娃娃與紅包！',
      message: '準心比停損單還穩！贏得現金獎金 NT$80，功德 +1！',
      rewardTwd: 80,
      meritBonus: 1,
    }
  }
  if (roll < 0.75) {
    return {
      tier: 'small',
      title: '🎈 射破三顆氣球・領取小獎！',
      message: '獲得夜市現金折價券 NT$20 與脆皮雞排折價微笑，功德 +1！',
      rewardTwd: 20,
      meritBonus: 1,
    }
  }
  return {
    tier: 'miss',
    title: '🎈 飛鏢全擦邊彈開！',
    message: '老闆攤手：「氣球老闆有灌少一點氣啦…下次再來！」',
    rewardTwd: 0,
    meritBonus: 0,
  }
}

export const NIGHT_MARKET_TOURIST_LINES: readonly string[] = [
  '遊客小美：「剛買的豪大雞排真的比臉還大，一口珍奶一口雞排超幸福！」',
  '遊客阿傑：「前面深坑臭豆腐香到十條街外都聞得到，排隊也甘願～」',
  '大學生阿凱：「騎 YouBike 2.0 逛信義夜市也太方便了吧，前面還看得到 101！」',
  '情侶檔：「你看那個穿西裝的人一直站在保夾娃娃機前哭，好像叫什麼阿哲…」',
  '日本觀光客：「台灣夜市の蚵仔煎と胡椒餅、最高です！太好吃了！」',
  '下班族：「今天台美股都休市，終於不用盯 K 線圖可以好好逛夜市了！」',
  '路人阿伯：「胡椒餅剛出窯超燙，吃的時候小心別像追高一樣燙到嘴巴！」',
  'YouBike 騎士：「叮鈴鈴～前面這條綠色單車道可以直接騎去拍台北 101 喔！」',
  '學生妹：「全家門口的穿囚服吉伊卡哇也太可愛了吧，居然在抱友善食光貼紙！」',
  '老饕大哥：「饒河窯烤胡椒餅配全糖大冰奶，是信義區宵夜最強組合！」',
  '夜市常客：「剛剛看有人套圈圈一甩就套中金牛，根本天選之手！」',
  '外國旅人：「The lanterns and Taipei 101 view from this night market are amazing!」',
]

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
  mode: 'auto' | 'holiday' | 'live'
  session?: UsSession
  scene: SceneId
  variant?: number
}

function pickLine(lines: readonly string[], variant = 0): string {
  return lines[((Math.trunc(variant) % lines.length) + lines.length) % lines.length]!
}

export function getNpcReaction(id: NpcId, context: NpcContext): NpcState {
  const { account, mode, session = 'regular', scene, variant = 0 } = context
  const pnl = account?.pnl ?? 0
  const hasCashRejection = Boolean(account?.orders.some(order => order.status === 'rejected' && order.reason === '可用現金不足'))
  const isHoliday = mode === 'holiday' || session === 'closed'

  if (id === 'kevin') {
    if (scene === 'yacht' || pnl > 25) {
      return {
        id: 'kevin',
        name: '風控主管 Kevin',
        role: '看臉色大師',
        mood: 'happy',
        prop: 'champagne',
        line: pickLine([
          '我就知道你是我們信義區的少年股神！年終分紅記得算我一份～',
          '這波操作太神啦！風險報告我都寫「在我的英明指導下穩健獲利」囉！',
          '大稻埕遊艇都替你備好了，神手不要累著了，我幫你搥搥背！',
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
          'HR 叫我先把紙箱拿給你，勞健保退保單晚點寄，不用謝。',
          '沒關係啦，大安森林公園今晚涼風徐徐，長椅還有空位喔。',
          '你剛剛看的那條均線……其實是 101 玻璃帷幕反光對吧？紙箱放這邊囉。',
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
        isHoliday
          ? [
              '今天美股休市放假，還在 42F 吹免費冷氣？電梯已解鎖，快下樓逛台北街頭啦！',
              '休假還盯著收盤數字不會自己生利息好嗎？去買杯珍奶冷靜一下吧。（狂按原子筆）',
            ]
          : [
              '這單不設停損嗎？我阿嬤買中華電信領股息都屌打你欸。',
              '熬夜打美股盤前盤後還不賺錢？手抖就少喝點濃縮咖啡！（喀噠喀噠）',
              '你確定要這樣操作？我這邊信義區《績效檢討表》已經開好 Word 檔了喔。',
            ],
        variant,
      ),
    }
  }

  if (id === 'ahzhe') {
    if (scene === 'taipei') {
      return {
        id: 'ahzhe',
        name: '實習生 冥燈阿哲',
        role: '夜市保夾苦主',
        mood: 'panic',
        prop: 'phone',
        line: pickLine([
          '學長救命！連信義區夾娃娃機的保夾金額都在割我韭菜，投了八百塊還沒出貨！！',
          '奇怪，美股放假沒開盤，怎麼我的手遊抽卡還是一樣十連全保底啊？',
        ], variant),
      }
    }
    const sessionHint = session === 'overnight' ? '24H 夜盤' : session === 'pre' ? '盤前' : session === 'post' ? '盤後' : '盤中'
    return {
      id: 'ahzhe',
      name: '實習生 冥燈阿哲',
      role: '行走反指標',
      mood: pnl < 0 ? 'panic' : 'happy',
      prop: 'phone',
      line: pickLine([
        `學長！我剛在台北把下個月房租歐印買進 NVDA ${sessionHint}了！這次穩到不行！`,
        '救命啊熬夜看美股看到眼花，原本要買 1 股 AAPL 直接多按一個零！',
        '我的策略很簡單：看哪支名字順眼就壓身家，反正不是漲就是去大安公園睡！',
      ], variant),
    }
  }

  if (id === 'auntie') {
    if (scene === 'taipei') {
      return {
        id: 'auntie',
        name: '掃地阿姨 林姐',
        role: '信義包租婆',
        mood: 'happy',
        prop: 'mop',
        line: pickLine([
          '少年仔你也趁美股放假出來逛喔？這整排雞排攤跟飲料店面其實都是阿姨收租的啦！',
          '要買珍奶還是雞排？報阿姨的名字不會打折，但老闆會多送你一張微笑喔。',
        ], variant),
      }
    }
    if (scene === 'park') {
      return {
        id: 'auntie',
        name: '掃地阿姨 林姐',
        role: '隱藏大戶',
        mood: 'neutral',
        prop: 'box',
        line: pickLine([
          '少年仔，大安森林公園晚上蚊子多喔，阿姨去光華商場幫你撿了一個 RTX 5090 大紙箱啦！',
          '沒事啦，住公園省房租，台北水電費歸零也是一種開源節流喔。',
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
        line: '沒錢還想買那麼多股喔？年輕人腳踏實地，先把信義區辦公室地拖乾淨比較實在。',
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
          '少年仔，追高吼？阿姨十年前買的 AAPL 放到現在都沒賣，要不要請你吃超商茶葉蛋？',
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
          '唷，賺點便當錢就笑成這樣？阿姨上個月領的股息都夠買你這排落地窗囉。',
          '不錯喔沒亂追高，下班去街口多點一塊比臉大雞排慶祝啦！',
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
        '窗外台北 101 夜景這麼美，不要天天緊盯螢幕，啊記得腳抬起來我要拖地。',
        '茶水間左邊那尊金牛我有每天擦灰塵，綠色乖乖也是阿姨幫忙補貨的啦！',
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
        '我訓練了八百層神經網路，結果績效輸給掃地阿姨去行天宮擲筊！！',
        '台北凌晨兩點還在跑美股回測，已經喝掉第六罐能量飲料，看 101 都有兩個塔尖。',
      ], variant),
    }
  }

  if (id === 'banini') {
    return {
      id: 'banini',
      name: '八年級股海女神 巴逆逆',
      role: '妖股反指標',
      mood: 'panic',
      prop: 'phone',
      line: pickLine([
        '奇怪！！為什麼我剛 5x 融資歐印買進 GME 跟 MSTR，主力就立刻倒貨砸盤啦？！你們不要偷反著買喔！',
        '今天一定噴出啦！我剛砍在阿呆谷換手追進 SMCI，這波肯定從賠錢變成華西街首富……欸怎麼又跌停？',
        '誰叫跟單群組說快跌破 -30% 了？那是黎明前的假摔懂不懂！(狂敲下單鍵)',
      ], variant),
    }
  }

  if (id === 'qingliu') {
    return {
      id: 'qingliu',
      name: '指數化傳教士 清流君',
      role: '只買大盤 ETF',
      mood: 'happy',
      prop: 'clipboard',
      line: pickLine([
        '他奶奶的all in就對了',
        '買高股息會睡公園',
        '買主動式etf必定賠錢',
        '別再畫 K 線了！All-in VTI + VOO + VEA 買下全世界大盤、死抱不賣，主動選股 90% 都會輸給指數！',
        '按 Shift 看看戰績榜吧，巴逆逆天天追妖股衝進衝出只會幫券商打工，買大盤 ETF 才能安心睡覺！',
        '連巴菲特都建議散戶買低成本 S&P 500 ETF (VOO/SPY)，還不把你手上的妖股換成大盤？',
      ], variant),
    }
  }

  if (id === 'buffett') {
    return {
      id: 'buffett',
      name: '奧馬哈股神 巴菲特',
      role: '波克夏前十大滿倉',
      mood: 'happy',
      prop: 'can',
      line: pickLine([
        '遇到優秀企業，又有出色的人經營，我們最喜歡的持有期限是永久。〔1988 股東信意譯〕',
        '如果不願意持有一檔股票十年，連持有十分鐘都不該考慮。〔1996 股東信意譯〕',
        '一家企業再出色，買入價也可能太高。〔1996 股東信意譯〕',
        '長期而言，搭上哪一艘船，比你划船的技巧更重要。〔1985 股東信意譯〕',
        '能力圈有多大並不重要，知道它的邊界才是要緊的事。〔1996 股東信意譯〕',
      ], variant),
    }
  }

  if (id === 'doctor') {
    return {
      id: 'doctor',
      name: '信義急診主治 陳醫師',
      role: '專治爆倉與折疊椅腦震盪',
      mood: 'nagging',
      prop: 'clipboard',
      line: pickLine([
        '年輕人，你這心電圖跳得比 5 倍槓桿當沖 K 線還刺激，再被散戶拿折疊椅砸一次就不用看夜盤了！',
        '今晚信義區已經送來三個跌破 -30% 的操盤手了，健保不給付「亂攤平被打」的自費項目喔。',
        '點滴裡幫你加了高單位維他命 B 群，出院回 42F 記得先設停損單，別把急診室當 VIP 休息室！',
      ], variant),
    }
  }

  if (id === 'zhezhe') {
    return {
      id: 'zhezhe',
      name: '全台灣最強分析師 哲哲',
      role: '190吋折折新聞台本尊',
      mood: pnl < 0 ? 'nagging' : 'happy',
      prop: 'phone',
      line: pickLine(
        pnl < 0
          ? [
              '是不能套是不是？巴菲特沒被套過是不是！你不要一點點賠你就受不了了好不好！',
              '看著我的眼睛——我知道你還有錢！抽屜定存跟私房錢快拿去加碼 0050！',
              '我沒有說賭不好，可是你不要騙自己在投資嘛！抱緊市值型大盤 ETF，最壞的情況已經過去了！',
            ]
          : [
              '一切盡在預告中！我早就叫你買 0050、VOO，現在噴出創高，空手仔連車尾燈都看不到！',
              '哲哲一億對帳單直接攤開給你看，這就是全台灣最強分析師的信仰底氣！',
            ],
        variant,
      ),
    }
  }

  if (id === 'boss') {
    return {
      id: 'boss',
      name: '董事長 Jenson',
      role: '華西街42F魚缸室掌門',
      mood: pnl >= 0 ? 'happy' : 'nagging',
      prop: 'can',
      line: pickLine(
        pnl < 0
          ? [
              '我在裡面練果嶺推桿都看到你螢幕一片綠了，績效跌破 -10% 就準備自己走去大安公園報到！',
              '華西街不養閒人，虧錢還敢敲魚缸門？回桌上把績效打回正報酬再來見我！',
            ]
          : [
              '推桿進洞！你這手盤感不錯，只要今日 PK 衝上第一名我就現場發 NT$15,000 分紅獎金！',
              '做得好！42F 的電費跟香檳都是你賺回來的，保持這個節奏衝上陶朱隱園旋轉豪宅！',
            ],
        variant,
      ),
    }
  }

  if (id === 'butler') {
    return {
      id: 'butler',
      name: '私人管家 Sebastian',
      role: '信義區旋轉豪宅總管',
      mood: 'happy',
      prop: 'champagne',
      line: pickLine([
        '主人您好，您的義大利紅色超跑已經停妥在 42F 以上旋轉展台，Dom Pérignon 香檳也冰鎮好了。',
        '從這座旋轉天空陽台俯瞰台北 101 夜景，華西街其他還在追高殺低的操盤手連車尾燈都看不到呢。',
        '若還想回交易廳收割最後一波尾盤，搭乘南側專用超跑電梯即可直達 42F！',
      ], variant),
    }
  }

  return {
    id: 'senpai',
    name: '43F 天台吹風前輩',
    role: '1200 梯山頂冤魂',
    mood: 'neutral',
    prop: 'bento',
    line: '媽的奪魂巨！國巨買在 1200……買入國巨，來世再聚！',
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

  if (stats.knockedOut) {
    return {
      badge: '🚑 信義急診室職災病患',
      title: '績效跌破 -30% 就算了，人還被散戶抬進信義區急診室',
      comment: '憤怒散戶衝進 42F 把你的鍵盤跟腦袋一起敲暈！系統已強制市價平倉所有部位，並從戰利品錢包扣除 NT$30,000 急診與設備維修費。',
      recommendedScene: 'er',
      statsLine,
    }
  }

  if (stats.usedLoan && account.pnl < 0) {
    return {
      badge: '🧋 信義手搖飲店打工還債生',
      title: '借了高利貸還是買在阿呆谷，老王已經帶人堵在電梯口',
      comment: '連本帶利 8% 利息沒還清，只好下樓去信義區手搖飲店打工搖珍珠奶茶慢慢還債！',
      recommendedScene: 'taipei',
      statsLine,
    }
  }

  if (filledCount === 0 && account.orders.length === 0) {
    return {
      badge: '🏆 薪水小偷宗師',
      title: '只要我不買股票，主力就割不到我',
      comment: '整輪連一張單都沒下，完美享用台北 42F 冷氣與免費咖啡。Kevin 氣到牙癢癢卻拿你沒轍！',
      recommendedScene: 'floor',
      statsLine,
    }
  }
  if (stats.panicPresses > 0 && account.pnl < 0) {
    return {
      badge: '🚨 恐慌指數代言人',
      title: '警鈴還沒停，持股已經倒光光',
      comment: '你拍下 PANIC 鍵的手速比光纖專線還快，可惜剛好賣在市場準備反彈前一秒。',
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
      badge: '📦 大安森林公園紙箱榮譽住戶',
      title: '信義區冷氣體驗卡已到期，歡迎入住公園第一排',
      comment: 'Kevin 已經貼心替你打包好個人物品，掃地阿姨也從光華商場留了一個雙層顯卡厚紙箱給你防風。',
      recommendedScene: 'park',
      statsLine,
    }
  }
  if (filledCount >= 3 && account.pnl < 0) {
    return {
      badge: '🤝 華爾街慈善基金會會長',
      title: '感謝您無私為美股市場提供寶貴流動性',
      comment: '高買低賣行雲流水、毫不拖泥帶水，華爾街各大基金今晚全體向台北方向舉杯致敬。',
      recommendedScene: 'park',
      statsLine,
    }
  }
  if (account.pnl < 0) {
    return {
      badge: '🥬 美股夜盤優質嫩韭菜',
      title: '翠綠鮮嫩，連金牛祭壇都還沒來得及拯救',
      comment: '小虧當買教訓，43F 天台的信義區晚風很涼，去吹一下再回來敲木魚翻身吧！',
      recommendedScene: 'park',
      statsLine,
    }
  }
  if (account.pnl >= 350) {
    return {
      badge: '🏯 信義區旋轉豪宅潛在屋主',
      title: '超跑直接停進 42F 以上旋轉天空客廳！今晚直衝豪宅慶功',
      comment: '這波暴賺足以在陶朱隱園旋轉陽台開香檳！私人管家與義大利超跑展台已經點亮燈光等你入住。',
      recommendedScene: 'mansion',
      statsLine,
    }
  }
  if (account.pnl >= 150) {
    return {
      badge: '🛥️ 華西街之狼（吉娃娃分部）',
      title: '大稻埕遊艇香檳已開瓶！今晚消費全由公司買單',
      comment: '這波獲利直接讓風控主管 Kevin 跪著遞毛巾！請立即前往私人遊艇甲板享受人生巔峰。',
      recommendedScene: 'yacht',
      statsLine,
    }
  }
  if (account.pnl > 0) {
    return {
      badge: '🥚 雞排加珍奶自由達成者',
      title: '小賺也是賺，今晚宵夜豪大雞排直接點兩份',
      comment: '至少沒賠錢還氣死了想看你笑話的 Kevin，遊艇甲板一樣有香檳可以開！',
      recommendedScene: 'yacht',
      statsLine,
    }
  }
  return {
    badge: '🧘 佛系木魚操盤手',
    title: '不賺不賠，心中自有一片寧靜交易大廳',
    comment: '歷經盤勢驚濤駭浪，帳戶淨值剛好停在起點，堪稱信義區金融界禪宗大師。',
    recommendedScene: 'floor',
    statsLine,
  }
}

export interface ZhezheNewsItem {
  tag: string
  shortLabel: string
  headline: string
  subhead: string
  quote: string
  chyron: string
  imageSrc: string
  imageAlt: string
  cropMode?: 'full' | 'top' | 'bottom'
}

export const ZHEZHE_NEWS_ITEMS: readonly ZhezheNewsItem[] = [
  {
    tag: '🚨 突發快訊 · ETF 巨鯨掃貨',
    shortLabel: '① 是不能套是不是',
    headline: '哲哲又買入一億 0050！！',
    subhead: '買進標的：元大台灣50 (0050) ｜ 成交總額：NT$ 100,000,000',
    quote: '「是不能套是不是？巴菲特沒被套過是不是！一億 0050 對帳單直接攤開給你看，這就是全台灣最強分析師的底氣！」',
    chyron: '快訊》哲哲霸氣亮單：又買入一億 0050！嗆辣開噴：「是不能套是不是？巴菲特沒被套過是不是？」',
    imageSrc: './zhezhe-meme.jpg',
    imageAlt: '哲哲經典梗圖：是不能套是不是 / 巴菲特沒被套過是不是',
    cropMode: 'top',
  },
  {
    tag: '🎲 靈魂拷問 · 當沖客集體破防',
    shortLabel: '② 不要騙自己在投資',
    headline: '「我沒有說賭不好，可是你不要騙自己在投資嘛！」',
    subhead: '華西街 5 倍槓桿當沖客聽完沉默三秒，默默關掉 K 線圖',
    quote: '「每天殺進殺出沖來沖去，贏一顆糖、輸一間房！我沒有說賭不好，可是你不要騙自己在投資嘛！」',
    chyron: '金句》哲哲閉眼攤手開示當沖仔：「我沒有說賭不好，可是你不要騙自己在投資嘛！」全場交易員膝蓋中箭！',
    imageSrc: './zhezhe-meme-gamble.jpg',
    imageAlt: '哲哲梗圖：我沒有說賭不好 可是你不要騙自己在投資嘛',
    cropMode: 'full',
  },
  {
    tag: '💔 信仰特訓 · 抗壓性零分警告',
    shortLabel: '③ 一點點賠就受不了',
    headline: '「你不要一點點賠你就受不了了好不好！」',
    subhead: '帳面才綠 -2% 就想拍 PANIC 鍵？先看看哲哲的表情！',
    quote: '「跌個兩三百點就在那邊鬼哭神號喊救命，你不要一點點賠你就受不了了好不好！抱不住股票怎麼賺大波段？」',
    chyron: '現場》散戶帳面剛轉綠就想停損，哲哲痛心疾首：「你不要一點點賠你就受不了了好不好！」',
    imageSrc: './zhezhe-meme-loss.jpg',
    imageAlt: '哲哲梗圖：你不要一點點賠你就受不了了好不好',
    cropMode: 'full',
  },
  {
    tag: '👉 靈魂穿透 · 小金庫無所遁形',
    shortLabel: '④ 我知道你還有錢',
    headline: '「我知道你還有錢！！」',
    subhead: '定存、私房錢、年終獎金跟戰利品錢包全部被一指看穿',
    quote: '「嘴巴說沒錢攤平了，結果抽屜打開還有私房錢！看著我的眼睛——我知道你還有錢！好買點不加碼嗎？」',
    chyron: '震撼》哲哲伸手直指螢幕前操盤手：「我知道你還有錢！」信義急診室批價櫃檯同步採用為催繳海報！',
    imageSrc: './zhezhe-meme-money.jpg',
    imageAlt: '哲哲梗圖：我知道你還有錢',
    cropMode: 'full',
  },
  {
    tag: '📈 預告在前 · 一切盡在預告中',
    shortLabel: '⑤ 巴菲特沒被套過？',
    headline: '哲哲再砸一億重壓 0050！預告大行情噴出',
    subhead: '台灣前五十強護城河信仰充值 · 空手仔車尾燈都看不到',
    quote: '「最壞的情況已經過去了！連股神巴菲特都曾經被套過，等 0050 噴出去創歷史新高，你連車尾燈都看不到！」',
    chyron: '獨家》哲哲四大鎮廳神圖齊聚華西街 42F 交易大廳，交易員下單前集體起立致敬！',
    imageSrc: './zhezhe-meme.jpg',
    imageAlt: '哲哲梗圖：巴菲特沒被套過是不是',
    cropMode: 'bottom',
  },
]

export function getZhezheNewsItem(index = 0): ZhezheNewsItem {
  const len = ZHEZHE_NEWS_ITEMS.length
  return ZHEZHE_NEWS_ITEMS[((Math.trunc(index) % len) + len) % len]!
}
