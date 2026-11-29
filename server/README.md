# 美股即時行情服務

這個服務替所有玩家共用一條 Massive 美國股票 WebSocket，並為每個班次保留獨立的記憶體帳本。服務自行接收成交價、計算成交與結算，瀏覽器只傳送買賣方向、股數與委託編號。未設定公開行情時，練習版仍可獨立運作。

## 本機執行

在 `night-desk` 目錄使用 Node.js 22.18 或更新版本。安裝及執行指令如下。

```sh
npm ci
npm test --workspace night-desk-market
npm start --workspace night-desk-market
```

開啟 `http://127.0.0.1:8787/api/status` 可查看可用性、供應商連線和美股市場狀態。預設只在本機執行，回傳 `available: false`。如需用本機環境檔測試，將設定存為 `server/.env`，在 `night-desk` 執行 `node --env-file=server/.env server/index.mjs`。

## 正式配置

1. 確認 Massive 商業合約涵蓋遊戲向玩家公開顯示即時價格、衍生帳戶損益、當班走勢，以及 Trades 與 LULD 兩種即時頻道。確認資料涵蓋範圍和署名文字。[商業授權說明](https://massive.com/knowledge-base/article/how-can-i-redistribute-massives-market-data)
2. 在主機環境設定 `MASSIVE_API_KEY`、`MARKET_DATA_PUBLIC_DISPLAY=licensed`，並以合約核定的來源及市場範圍填寫 `MASSIVE_PUBLIC_SOURCE`。授權旗標代表營運方已確認合約。伺服器另外驗證即時頻道訂閱回應，成功才會接收盤中成交。只把遊戲網頁的確切來源填入 `CLIENT_ORIGINS`，多個以逗號分隔。
3. 部署完整的 `night-desk` 來源，讓 `server/` 能讀到共用的 `src/engine.ts`，以單一常駐 Node 程序執行服務。設定 HTTPS 反向代理，同時轉送 `/api/status`、`/api/live` 和 WebSocket upgrade，閒置逾時至少 60 秒。容器需要對外監聽時設定 `HOST=0.0.0.0` 及平台指定的 `PORT`。
4. 以前端建置變數 `VITE_LIVE_BASE_URL` 指向該服務的 HTTPS 來源，再重建遊戲。公開上線驗收時，使用另一部電腦確認來源與事件時間，並在正常交易時段核對同來源的逐筆成交、實際買賣、斷線與收班。後端尚未收到第一筆有效行情時，介面會等待新資料。

## 行情與班次規則

- 限 AAPL、MSFT 和 NVDA。以美東夏令時間、09:30–16:00 正常時段、NASDAQ 假日與提早收盤，以及最新交易所狀態共同決定是否開市。供應商狀態資料逾時或缺失會暫停成交。[行事曆](https://massive.com/docs/rest/stocks/market-operations/market-holidays) · [市場狀態](https://massive.com/docs/rest/stocks/market-operations/market-status)
- 過濾成交條件時，只接受普通成交、無條件更新最新價格的代碼，以及供應商省略條件欄位的一般成交。逐筆事件中有未知或附條件的代碼時會略過。這個過濾方式會略過部分市場成交。介面所示時間取 SIP 成交事件的毫秒時間戳，並依個股序號排除重送及亂序。[逐筆成交欄位](https://massive.com/docs/websocket/stocks/trades) · [成交條件](https://massive.com/glossary/conditions-indicators)
- 訂閱三檔 Nasdaq 上市標的的 LULD 事件。收到停牌或競價延長訊號便暫停該檔成交，收到復牌或當日開盤事件後，再等有效的新成交。行情中斷、過期或盤後也會限制交易。行情牆保留程序啟動後收到的最近有效成交，冷啟動於休市時會等待下一次開盤。[LULD 規格](https://massive.com/docs/websocket/stocks/luld)
- 班次存在單一程序的記憶體。瀏覽器連線中斷時會取消未成交委託並保留帳本 30 分鐘，可利用原本的班次憑證重連。程序重啟後班次到期。每班最多 256 筆委託，同時最多保留 64 班。

## 前端通訊

狀態端點的 `available` 表示已設定商業授權、金鑰與來源。準備下單時還要確認 `connection` 為 `online`、`market` 為 `open`，且所選股票有新成交。伺服器會再次檢查所有條件。

| WebSocket 訊息 | 用途 |
| --- | --- |
| 客戶端傳 `{type:"hello",session?:string}` | 建立班次或恢復同一帳本。 |
| 伺服器傳 `{type:"session",session:string}` | 班次憑證只需存在目前分頁的 sessionStorage。 |
| 伺服器傳 `{type:"state",status,account,quotes}` | account 是共用引擎的完整快照，走勢與成交時間單位皆為 epoch 毫秒。 |
| 客戶端傳 `{type:"order",id,symbol,side,quantity}` | 用戶端為每次確認產生新 ID，同一張委託重送沿用 ID。 |
| 客戶端傳 `{type:"finish"}` | 固定本班的虛擬帳戶與成交明細。 |
| 伺服器傳 `{type:"error",code,message}` | `session_expired` 表示舊憑證已失效，需要另開新班次。 |
