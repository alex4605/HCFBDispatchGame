# 開發與發布

給想改《搶救指揮官：消防策略模擬》程式或自己架站的人。玩家說明請看 [README](../README.md)。

## 發布到網頁（GitHub Pages、itch.io）

遊戲是純靜態網頁，不需要伺服器。`npm run build:web` 會產生兩樣東西：

| 輸出 | 用途 |
| --- | --- |
| `build/web/` | 整個資料夾放到任何靜態主機（GitHub Pages、Netlify、Cloudflare Pages、自己的網站子目錄）就能玩 |
| `build/hcfb-web.zip` | 同樣的內容打包成 zip，`index.html` 在根目錄，可直接上傳 itch.io |

發布包的特性：
- 所有路徑都是相對路徑，放在網域根目錄、子路徑或 itch.io 的 iframe 裡都能執行。
- bundle 已壓縮（約 5.6 MB，傳輸時 gzip 約 2.2 MB），檔名帶內容雜湊，部署新版後玩家不會讀到舊快取。
- 載入時有載入畫面；程式檔載入失敗時會顯示說明，不會只剩空白頁。載入畫面分五個階段，並顯示正在載入的項目。
- 瀏覽器封鎖本機儲存時（itch.io 嵌入頁封鎖第三方 Cookie、無痕模式）遊戲照常執行，並提示玩家用遊戲選單「存檔」的「匯出／匯入存檔檔」保留進度。

### GitHub Pages

1. 到 repo 的 **Settings → Pages → Build and deployment**，Source 選 **GitHub Actions**。
2. 之後每次推送到 `main`，CI 全部通過後 `.github/workflows/pages.yml` 就會自動建置並部署；CI 沒過就維持前一版。急著上線時可到 Actions 頁手動執行「Deploy to GitHub Pages」（不等測試）。

### itch.io

**手動上傳**（第一次建議這樣做）：

1. 執行 `npm install && npm run build:web`，或到 GitHub Release 下載 `hcfb-web-v*.zip`。
2. 在 itch.io 建立新專案，**Kind of project** 選 **HTML**。
3. 上傳 `build/hcfb-web.zip`，勾選 **This file will be played in the browser**。
4. **Embed options** 建議設定：
   - Viewport dimensions：`1280 × 800`
   - 勾選 **Mobile friendly**（Orientation 選 Landscape 或 Default 皆可）
   - 勾選 **Fullscreen button**

**自動發布**：`.github/workflows/release.yml` 在推送 `v*` 標籤時會建立 GitHub Release 並附上 zip。如果要同時自動上傳 itch.io：

1. 在 itch.io 的帳號設定 → **API keys** 產生金鑰。
2. 在 repo 的 **Settings → Secrets and variables → Actions** 新增：
   - Secret `BUTLER_API_KEY`：剛才的金鑰
   - Variable `ITCH_TARGET`：`你的帳號/專案網址名稱`，例如 `your-name/harbor-city-fire-cad`
3. 推送標籤即可：

```bash
git tag v0.2.0   # 和 package.json 的 version 相同
git push origin v0.2.0
```

> 沒有設定 `BUTLER_API_KEY` 時會略過 itch.io 上傳，不會讓發布失敗。第一次用 butler 上傳後，要到 itch.io 專案頁把該檔案設為 **played in the browser**。

## 套件版本

開發工具的版本鎖在 `package-lock.json`，CI、發布與雲端環境都用 `npm ci` 照鎖定的版本安裝。要升級時執行 `npm update`（或 `npm install 套件@版本`），跑過測試後把 `package-lock.json` 一起提交。

## 版本號

版本只寫在 `package.json` 的 `version`，打包時寫成全域常數 `GAME_VER`，顯示在主選單下方；不要在別處另外寫一份。改完執行 `npm install --package-lock-only`，讓 `package-lock.json` 裡的版本一起更新。

| 等級 | 什麼時候 | 怎麼加 | 例 |
| --- | --- | --- | --- |
| 大修 | 大型更動 | 第一碼 +1，後兩碼歸零 | 0.2.3 → 1.0.0 |
| 中修 | 改變遊戲機制 | 第二碼 +1，第三碼歸零 | 0.2.3 → 0.3.0 |
| 小修 | 修正錯誤，不改機制 | 第三碼 +1 | 0.2.3 → 0.2.4 |

每個 PR 升一次版；同一個 PR 有多種修改時，取最大的那一級。併入別的分支時以 `main` 的版本為基準重算，不要重複加。

---

## 專案架構與開發

### 目錄

```text
├── index.html              # 入口（載入 dist/app.bundle.js）
├── server.js               # Express 本機靜態伺服器（預設只限本機連線；手機測試設 HOST=0.0.0.0）
├── css/                    # tokens／style／layout-responsive／panels／tactical／modals／hq-modals／title（依序載入，後面的蓋過前面）
├── src/                    # TypeScript ES Module 核心（經 src/bridge.ts 掛到全域）
│   ├── core/               # rng.ts（確定性亂數）、sfx*.ts（音效與環境音）、chatter.ts、storage.ts
│   ├── sim/                # traffic*.ts（路況號誌）、acct.ts（帳務）、speed.ts（遊戲速度）
│   ├── data/               # 純資料表：車種與車載器材、證照、救護主訴、醫囑科技樹
│   ├── opinion/            # 輿情區：狀態判斷、滾動留言、語料庫
│   └── ui/                 # dom、快速面板、介面密度、速查表、toast
├── js/                     # 傳統腳本（載入順序登記於 scripts/legacy-scripts.json）
│   ├── data/               # 參數、分隊與醫院、裝備、車種與改裝、案類、醫療差分、證照
│   ├── world/              # 地形、路網、分隔島、機場與港區、分隊配置、車輛移撥
│   ├── sim/                # 模擬主迴圈、派遣與醫院選擇、EMS、人事、經濟、預防、民力、特殊日、保養廠、訓練中心、存檔遷移
│   ├── render/             # 地圖 LOD、標線號誌、消防栓、近鏡頭現場
│   ├── tac/                # 戰術核心、火煙物理、ICS、歷史性跨區、車輛燈號、各類情境
│   └── ui/                 # 面板、名冊、局本部 9 科、改裝、ROE、立繪
├── scripts/
│   ├── legacy-scripts.json # 傳統腳本載入順序（ESLint／打包共用）
│   └── build-bundle.js     # esbuild 打包
│                           # 過長的腳本拆成「主檔＋接續檔」（如 map-bg.js → map-roads.js、dispatch.js → dispatch-send.js、tac-view.js → tac-input.js → tac-click.js），
│                           # 接續檔在 legacy-scripts.json 緊接主檔之後，打包後仍是同一個全域範圍
├── types.d.ts              # 全域型別（tsc --noEmit 檢查 js/；已遷移到 src/ 的資料表以 import() 型別宣告）
└── tests/
    ├── interact.js         # 核心互動測試入口（自動找出 interact/NN-*.js，同時執行）
    ├── interact/           # 測試殼 harness.js 與各主題互動測試
    ├── regress.js          # 回歸測試入口（fast 會分給數個子行程同時跑，JOBS=1 改回逐項）
    ├── regress/            # 各回歸項目與共用工具 common.js
    └── golden.json         # 確定性模擬雜湊基準
```

### 設計原則

- **不用防護性的 `typeof 函式 === 'function'`**：所有腳本打包成同一範圍，頂層函式一定存在；只有可能尚未初始化的變數才需要檢查。
- **確定性**：模擬只用 `rng()`；同一種子必定得到同一結果（`det` 測試以雜湊比對）。輿情、音效等表現層用雜湊，不消耗模擬亂數。
- **陣列對齊**：分隊資料（`SNAME`、`SIDX`、`STP`）依索引對齊，前 `NST0` 隊為開局分隊。已成立的分隊永遠是 `SPOT[0..S.nst-1]`；玩家可以任選候選分隊，完工時由 `stnSwap` 換到第 `S.nst` 位，順序記在 `S.stnOrd`，讀檔時由 `stnReorder` 重排（`js/sim/station-build.js`）。所以尚未成立的分隊不要記索引，要記隊名。
- **漸進遷移到 TypeScript**：`src/` 的模組在所有傳統腳本之前載入，經 `src/bridge.ts` 掛到全域。能搬的是「不依賴其他傳統腳本全域變數、也不被重新賦值」的檔案（例如 `src/data/`）；搬完把它從 `scripts/legacy-scripts.json` 移除，在 `bridge.ts` 的 `READONLY_EXPORTS` 登記，並在 `types.d.ts` 補上宣告。
- **相依方向**：`js/data`、`js/world`、`js/sim` 不可引用畫面與戰術層（`js/render`、`js/tac`、`js/ui`）宣告的名稱，ESLint 會擋。純計算的小工具放 `js/data/shared-tools.js`，戰術現場的共用狀態與常數放 `js/data/tac-shared.js`，只負責畫圖的檔放 `js/render`。整理前就有的引用列在 `scripts/layer-exceptions.json`，只減不增：改掉一處就刪一項，沒刪的由 `npm run test:lint` 提醒。
- **空資料檢查**：`js/data`、`js/world`、`js/sim`、`js/ui`、`js/tac`、`js/render` 不准把可能是 `null` 或 `undefined` 的值直接拿來用，`npm run typecheck:null` 會擋（已含在 `npm run build`）。`node scripts/check-null.js --all` 列出其他資料夾還剩幾處；清完一層就加進 `scripts/check-null.js` 的 `CLEAN`，只增不減。分隊門口的路用 `stnGate(si)`、依名稱找鄉鎮用 `rtown(n)`、畫布畫筆用 `cv2d(canvas)`、改裝草稿用 `garageDraft()`、頁面上一定有的元素用 `domEl(id)`；戰術層有沒有道路模型用 `tacRdHas(B)` 判斷（判斷後型別是 `RoadBoard`）、站點與幕僚名稱用 `tacStnNm(k)`、`tacRoleNm(k)`，看得到的地圖範圍用 `tacVr()`；民用機場的範圍用 `apBox()`。不要自己取 `SPOT[si].x`、`RTOWN.find()` 或 `getContext('2d')`。
- **名稱檢查**：`scripts/check-names.js`（`npm run lint:names`，已含在 `npm run build`）比對全部程式裡的名稱，擋下四種問題：讀取從來沒寫入過的欄位（多半是打錯字）、寫入後沒人讀的欄位、沒人用的全域名稱、`inc.k` 拿來比對不存在的案類。用組合字串存取的欄位（例如 `x[f + 'g']`）看不出來，確認沒問題後加進 `KNOWN` 並寫明原因。
- **`js/tac/` 子資料夾**：依內容放，檔名維持 `tac-` 開頭，載入順序仍看 `scripts/legacy-scripts.json`。最上層只留 `tac-core`、`tac-init`、`tac-incident`、`tac-pace` 四個主流程檔（`test:lint` 會擋）。
  - `building` 版面、門窗、牆、屋頂與四周；`fire` 火煙、化學品、水損與泡沫痕跡；`squad` 小組移動、作業、下令、救護編組與對話
  - `command` 戰術 AI、ICS、分區、增援、下一步、結案評等；`people` 民眾、自行逃生、檢傷；`vehicles` 車輛外觀、停放與提前離場
  - `road` 車禍與交通恢復；`venues` 各種場所火警自己的機制；`cbrne` 除污與管制區；`hist` 歷史性案件；`scenarios` 其他情境
  - `draw` 現場繪圖與特效；`ui` 面板、側欄與輸入；`sound` 警笛與環境音
- **判斷讀欄位，不比對中文文字**：站名、病況描述、案名只給人看。分隊類型讀 `SPOT[si].kind`（`stnKind(si)`、`stnReg(s)`），送醫預告的團隊讀 `MED`／`KIND` 的 `team`（對照 `EMS_TEAM`）。新增分隊或病況時一併填欄位。
- **檔名與函式用內容命名**：不用 `2`、`3`、`-b` 這類流水號（`test:lint` 會擋）。單檔盡量在 600 行以內，超過就依內容拆成接續檔，檔頭寫明接到哪裡；純資料表（案類、器材）可以例外。拆檔時依內容分，例如案類依 `cls` 放在 `kinds-fire.js`（場所與車船接在 `kinds-fire-places.js`）、`kinds-ems.js`（急病與心理接在 `kinds-ems-illness.js`）、`kinds-rescue.js`、`kinds-rescue-mass.js`、`kinds-other.js`。檔名寫出功能，不用只有作者看得懂的縮寫（例如 `water-plan.js` 而不是 `wsp.js`、`duty-injury.js` 而不是 `lod.js`）；程式裡的函式前綴沿用舊名。長函式依步驟拆成小函式，一長串 `if (類型 === …)` 改成對照表（例：`TAC_VEH_DECK`、`TAC_HIST_FLOOR`、`TAC_HIST_TABS`）。戰術場景對照：
  - `tac-vehgas` 車輛火災、油罐車、瓦斯、一氧化碳、侷限空間、氯氣
  - `tac-struct` 隧道、貨櫃場、建物倒塌、破門、電梯
  - `tac-ship` 船舶火警的船型與艙間；`-run` 導熱、積水、傾斜、沉船與船主反應；`-seal` 機艙封艙灌泡沫；`-raft` 旁邊的船（`B.ship.nbs`：`k` 是 `raft` 併靠漁船 1～3 艘、`bow`／`stern` 前後船席的貨輪；`h` 烤熱、`burn` 燒多大、`by` 誰在拖），畫面與側欄在 `-raft-draw`；`-cool` 碼頭的幫浦組與雲梯車冷卻船殼或鄰船（任務是 `cover`，`q.hull` 記對象：`h` 或第幾艘；每幀的水量在 `B.ship.ck`）；`-cg` 海巡射水；`-window` 船上沒人時請海巡對火射水的空檔；`-scuttle` 沉船戰術（`B.ship.sk`：纜繩 `cut`、拖船 `tug`、離岸距離 `dist` 0～1、灌水 `sk.fill`、沉沒位置 `at`；離岸後 `tacGeo` 會把船身外移，岸上的人與器材要用 `tacQuayG(G)` 取原位）；`-port` 港務同意（`B.ship.port`）、攔油索（`boom`）與油污（`oil`）；`-ui` 側欄與船上用語；`-draw` 船殼與海面。地點與船員在成案時由 `js/sim/ship-quay.js` 決定
  - `tac-sea-boat` 海上船艇的行動（船舶火警 `B.ship` 與岸邊建築火警 `B.shore` 共用，一律用 `tacSea(B)` 取狀態）：巡防艇的沿岸位置 `cg.u`、指定哪一段 `cg.sec`、依默契自主（`SEA_TRUST`：55 以上看到有人在裡面會先停水、會跟著火移動；40 以下照打、停在原地）、交給艇長（`cg.by = 'auto'`），以及救生艇戒護與接人；畫面在 `tac-sea-draw`
  - `tac-shore` 岸邊建築火警：`KIND_SET.shoreFire` 的案類旁邊那一格是海時成立，靠海側改成「海面」；默契 55 以上海巡看到煙會主動出港（`cgaCall`）。船艇俯視圖都在 `js/render/boat-art.js`（`cgaBoat`、`ribBoat`），大地圖與戰術共用
  - `tac-indus` 化學洩漏、實驗室、國道多車事故、吊車倒塌、人孔
  - `tac-major` 軌道、坍陷、邊坡、高空、航空器、變電箱、人潮、大量傷病患
  - `tac-minor` 車禍受困、機械夾傷、工安墜落、電線掉落等小型勤務
  - `tac-watrtf` 水域救助與 RTF 的整合調度
  - `tac-complex` 積水、爆裂物、鬥毆、山搜、儲能貨櫃、鷹架、夜市氣爆等
  - `tac-plant` 液氨外洩、粉塵爆炸
- **戰術版面**：`js/tac/building/tac-layout.js` 的 `tacLayout` 依格局呼叫 `-house`（透天）、`-open`（開放式）、`-corridor`（走廊式）擺房間，再依序鏡射、開門、開窗、定入口、編房號；新增格局寫成一個收 `tacLayBlocks` 積木的函式。
- **建立戰術板**：`js/tac/tac-init.js` 的 `tacBuild` 只列步驟，內容在 `building/tac-build-layout.js`（每格初始狀態、樓層用途）、`fire/tac-build-origin.js`（起火位置、火勢、受困者）、`building/tac-build-doors.js`（門鎖、防火門、瓦斯桶）。步驟順序就是取亂數的順序，調動會改變模擬結果。軌道、坍陷、高空、航空器、變電箱、人潮的開場在 `tac-major-init.js` 的 `TAC_MAJOR_INIT`。
- **後送註記**：改送目的地 `u.hTo`、危急註記 `u.hcrit`、交接倒數 `u.wait`／`u.clean`、送完返回現場 `u.retInc` 只在這一趟有效，結束或中斷（返隊、車禍、返回現場）一律由 `ambTripEnd(u)` 清掉；新增這類欄位時一起加進去，也加進 `save.js` 的 `SAVE_U_SKIP`。載著傷患或交接中的車（`ambBusy`）不能撤回。在院病人只有 `S.hospPt` 一份，床位由時刻推算，不另外加減計數；讀檔時間退回當天開頭，之後才到院的病人會清掉。OHCA 的倒下時刻與當時救護人員在不在場記在 `inc.pm.pt` 的 `zT`、`zEms`，和確認 OHCA 的時刻分開。`tests/interact/176-ems-state.js` 會檢查。
- **車輛離開案件、案件移除、後送**：一律走 `js/sim/case-leave.js`，不要在各入口自己改 `u.inc`、`S.inc` 或 `u.st`。車輛離開案件用 `unitLeave(inc, u)`（斷供水線、調回集結區、上車到一半的傷患留在現場、返隊；返隊後要報停就傳 `oos`，案件整件結束傳 `over`）；案件移除用 `incEnd(inc, ok)`；傷患上車出發用 `hospDepart`，沒有路可走會回傳 null，由呼叫端決定傷患怎麼辦；到院用 `hospArrive`。`tests/interact/180-case-flow.js` 會從各個入口檢查結果一樣，並用固定種子連跑 30 天。
- **用水紀錄**：`js/sim/water-use.js` 在 `stepWater` 每步把打出去的水記進 `inc.wu`（公升，換算同供水面板），補進水箱的水等真的打出去才算。只做記錄：不用 `rng()`，其他模擬程式也不可讀 `inc.wu` 來決定勝負。用水最多的 5 件火警在 `S.stats.wat`。
- **小組命令與屋外作業**：下命令從 `squad/tac-orders-do.js` 的 `tacOrderDo` 進去，佔水、周界防護、過渡射水、砲塔等各自的下法在 `tac-orders-kinds.js`。屋外每幀的工作由 `tac-squad-tasks.js` 的 `TAC_OUT_WORK` 對照表決定，射水在 `tac-squad-out-water.js`、雲梯在 `tac-squad-out-ladder.js`；新增屋外任務就加一項。
- **多組合力**：`js/tac/squad/tac-team-work.js`。同一處做同一件事的組共用一份進度（`B.tw`），換班接著做、重下命令不歸零，做完一起待命。第幾組有幾成效果、最多幾組有幫助都在 `TAC_TEAM`，空間分小（12 m² 以下與浴廁）、中、大（60 m² 以上）；最快的組算第一組，所以慢的組加入不會拖慢，超過組數每多一組慢 5%（`TAC_TEAM_JAM`）。新增作業時用 `tacTeamWk` 推進要幾秒做完的事，火勢、水位這類直接加減的量乘上 `tacTeamF`，不要自己累加 `q.wk`，否則兩組會各算各的；派組前的提示由 `tacTeamHint` 產生（右鍵選單與亮框）。搬運、拋繩、RTF 是一組帶一批人，不共用進度。測試 673～675。
- **戰術 AI**：`js/tac/command/tac-ai.js` 的 `tacAI` 每 1.5 秒跑一輪，依啟用的職務（`M`）呼叫 `-site`（站點與增援）、`-safety`（安全與 RIT）、`-attack`（水源與攻擊）、`-chem`（化災與氣體）、`-search`（搜救與雲梯）；共用資料放在 `tacAiCtx`，沒任務的小組由 `tacAiSquad` 依序找第一件能做的事。順序就是優先順序，調動會改變模擬結果。
- **鐵皮鋼構坍塌**：`js/tac/building/tac-steel.js`。單層或低矮的開放式廠房（牆體是 `tin` 或 `plant`，`B.steel` 為 1）看最旺那一間烤了多久，整層猛燒約 17 分鐘（現場時間）塌屋頂；水泥建物仍用 `tac-command-support.js` 的穩定度。塌的樓層都記在 `B.cz`，塌下來壓到人由 `tacCollapse` 處理。危險或坍塌的樓層只能從屋外射水（`tacCanStruct`），砲塔要打到熄並灌水浸透。屋頂塌下來後，屋頂上的火與人都落到頂樓，隔壁受熱變三倍（`TAC_STEEL_EXP`）。
- **放棄搶救**：`js/tac/fire/tac-defend.js`。`B.def.on` 為 1 時全員撤出、逐隊點名，牆外建物高度 1.5 倍劃為坍塌區；坍塌區超過 20 公尺，手持水線就打不到。結構還穩又有人救得到時不能下令。沒劃坍塌區就塌，貼著牆作業的組會受傷。火滅後由 `tacDefCold` 開放沒塌的樓層清查（`B.sOk`），火再大起來就重新封。
- **營建義消**：`js/tac/vehicles/tac-excavator.js`。`B.exc` 是到場的怪手，手臂搆得到三層樓。沒有探測、搜過或架支撐的地方不挖；清過的瓦礫記 `x.clr`，搜索、支撐與破壞救援快 1.5 倍，和民間怪手（`borrow.js`）取較快的，不疊加。火場塌下來的瓦礫要有人從外圍射水才翻得熄，否則翻開又冒火。
- **怪手的畫法**：`js/tac/vehicles/tac-excavator-draw.js`。`tacDrawDigger(g, s, arm, wk, o)` 畫一台履帶怪手，手臂朝 +x、原點是迴轉中心、`s` 約 1.6 公尺；`wk` 是上半身迴轉，`o.trk` 是履帶朝向，`o.load`、`o.curl` 是挖斗狀態，`excPose(T, 週期)` 給出挖、收斗、迴轉、倒料一輪的動作。營建義消、掩埋場的挖土機與道路現場共用這一支，不要另外畫。停放位置由 `tacExcAt` 決定：露天現場停在旁邊的車道，建物壓在靠邊的瓦礫上，不佔路邊停車與站點。道路畫布（`G.rs`）由 `tacRsPeople` 呼叫 `tacExcDraw`，大小由 `excS` 放大。
- **鄰棟屋頂與防火巷**：四周與對街的房子由 `js/tac/draw/tac-neighbor-roof.js` 排成一棟一棟的屋頂（`tacNbPlan`：同一排沿街連棟，屋後背對背，再過去是巷道），沿用 `tacHistDrawRoofBuilding`；排法由地點雜湊決定，不用 `rng()`。防火巷與後門在 `js/tac/building/tac-neighbor.js`（`tacAlleyInit`）：只有「鄰棟」那幾側會有，記在 `B.sd[s].alley`，後門是 `B.ents` 裡 `back: 1` 的出入口。防火巷的 `road` 仍是 0，所以不能停車、架梯、過渡射水，人可以走進去、從後門拉水線、破壞、門控或送風；沒有防火巷的鄰棟是緊貼的，人繞不過去也不能從那側爬窗。隔著防火巷時鄰棟受熱速度是緊貼時的四成（`TAC_ALLEY.heat`，在 `tacExpo`）。判斷請用 `tacAlley`、`tacWalled`、`tacBackDoor`、`tacEntShut`。
- **倒塌俯視圖**：`js/tac/draw/tac-draw-rubble.js` 畫瓦礫、斜壓樓板、鋼筋與塌下來的浪板，每層存成一張圖，瓦礫或支撐有變才重畫。六種倒塌樣子在 `tac-draw-rubble-kinds.js`，依樓層數與格局的雜湊決定（不用 `rng()`，不影響勝負），鐵皮屋頂另有三種。
- **倒塌後沒有樓板**：`js/tac/building/tac-floor-void.js`。`B.gone` 記地面層塌掉的房間，正上方每一層與屋頂都是缺口（`tacGone`）：`tacNb` 與 `tacRoofNb` 不會走進去、`tacCanStruct` 不能下令，畫面上看得到地面層的瓦礫。
- **上屋頂**：`js/tac/squad/tac-roof-rescue.js`，指令 `roofres`。避難民眾站在 `B.roofC`；小組由頂樓樓梯間走上去，經過就打開屋頂出入口（`B.roof`，樓梯間往上排煙）。雲梯搭在屋頂邊緣（`tacRoofEdge`），隊員分「登上、接人、帶到梯邊、下梯」四段（`q.rf`），帶下梯才扣 `B.roofV`；雲梯在接人時，屋頂上的小組改為幫忙扶人。`roof` 只剩關上出入口，出入口關著時下 `roof` 等於 `roofres`。
- **直接點門**：`js/tac/building/tac-door-pick.js`。`tacDrAt` 找游標旁的門，選單 `tacDrActs` 只列符合現況的事，`tacDrSide` 決定站在哪一側。沒試過的鎖（不在 `B.lkK`）不能先說出來。
- **民車俯視圖**：車體一律用 `js/tac/road/tac-road-civ.js` 的 `tacRdCivCar`（`burn` 燒毀、`cab` 車頭長度），不要各自畫方塊。停著的用 `js/tac/vehicles/tac-draw-civ-still.js`：`tacCivStill` 一輛、`tacCarRow` 一格停一排、`tacLongVeh` 佔兩格的長車；事故車 `tacRdWreckCar` 把同一個車體裁成撞擊後的輪廓。公務車用 `tacVeh`。
- **工程車俯視圖**：`js/tac/vehicles/tac-draw-work-veh.js`，車頭一律朝 +x。拖吊車 `tacRdTowDraw`（最後一個參數是重型）、防撞緩衝車 `tacRdTmaDraw`（`dir` 是開放車道在車身哪一側，燈板箭頭跟著轉）、垃圾車斗 `tacGarbBody`（投入口在車尾）、槽體 `tacTankBody`（`rear` 車尾在哪一頭）、電力工程車 `wkPower`、化災偵檢車 `wkEpa`、行動中風救護車 `wkMsu`、堆高機 `wkForklift`。新增工程車用 `wkBase`、`wkCab`、`wkBar` 組合；警示燈要畫在 `skyCar` 之後，夜裡才亮。大地圖上的車用 `artAt` 縮放。
- **案件現場示意圖**：大地圖放大後，現場畫什麼寫在 `KIND` 的 `look`（空白隔開、依序疊上去，冒號後面是參數，例如 `row gas:big`），新增案類一定要寫（測試 680 會檢查），地圖上已經有設施的寫 `none`。畫法是 `SC_ART` 的函式：屋頂在 `js/render/scene-art-roofs.js`、馬路上的事故在 `-road.js`、其他在 `-props.js`，會動的另外寫在 `SC_LIVE`。座標以公尺計、原點是災點；房屋類 +y 是門口的路，道路類 +x 沿著車道。`SC_ART` 的結果由 `scArtSheet` 存成一張圖，所以裡面不可以用 `S.t`；只畫物品與環境，不畫人員，不用 `rng()`。還沒有人到場（`inc.rev` 為假）時只顯示問號，不透露現場。
- **現場的火與煙**：`js/render/scene-fire.js` 一律畫成正上方俯視：焦痕、燒穿的洞、窗口往外捲的火舌、順風飄的煙，不可以往畫面上方竄。屋頂與道具把起火位置推進 `P.fire`（`roof` 一般屋頂、`thin` 輕屋頂會燒穿、`open` 露天、`ring` 往外擴的草地火線）。
- **指揮車俯視圖**：41 的車體在 `js/tac/vehicles/tac-veh-cmd.js`，分短車鼻廂型車與休旅車，由 `tacCmdKind` 依車輛編號固定（不存檔、不用 `rng()`；沒有編號的圖鑑與圖示用廂型車），尺寸比例在 `tacCmdGeo`。兩種車長、車寬相同，不影響停車與模擬。行動指揮車（指）是大車，車頂另在 `tac-veh-deck-command.js`。測試 656。
- **機車俯視圖**：一律用 `js/render/moto-art.js`，不要各自再畫。`motoArt` 畫立著的（`ride` 有騎士、`burn` 燒毀、`police` 警用），`motoAt` 多了位置與車頭方向，`motoDown` 畫倒在地上的側面。配色與配備由 `id` 的雜湊決定，不用 `rng()`；螢幕上很小時自動略過細節（`MOTO_LOD`）。
- **成就圖示**：`js/ui/achievement-icons.js` 的 `ACH_ART` 一個成就一張 48×48 的 SVG（圓角由樣式裁切），底色 `ACH_BG` 依類別；`achIcon(id)` 給成就頁與解鎖通知共用，條件還沒公開時傳空字串顯示問號。新增成就要一起加圖示，`124.` 測試會檢查。主體用 `aiFit(外框, 圖案)` 放進中央 40×40（四邊留 4），只有地面、海面等背景畫到邊，天空不另外上色，大小才會一致。解鎖橫幅在 `achievement-pop.js`（`achPop` 排隊，一次一張；MAYDAY 等演出與選單開著時先等；戰術畫面中不接收點擊），樣式在 `css/title.css` 的 `.ap`。`ACH.k` 跨局記下遇過的案類與由本局處理好幾件（「全部做過」類的成就共用，用 `achTodo(案類集合)` 看還差哪些，`r` 欄位列在成就頁；為民服務是 `KIND_SET.civic`、化災是 `KIND_SET.hazchem`、救生是 `KIND_SET.lifesave`；救護 `KIND_SET.emsMeet` 只要遇過就算，用 `achUnmet`）。「28秒、27秒、26秒、3250秒」（`jam`）跟著「車陣完全停滯」的無線電回報解鎖（`trafficUnitSlow` 判定停滯連續 8 秒）；塞車最多把車速降到三成，不會降到零。`ACH.n` 是還沒到成就頁看過的，離開成就頁時由 `achSeen` 清掉。
- **載入畫面**：樣式、版面與前兩階段（介面、程式下載量）在 `index.html` 的 `hcfbBoot`；後三階段（轄區、車隊、主畫面）由 `js/ui/boot-steps.js` 的 `stepsRun` 逐步執行 `bootSteps`。從選單讀檔也用同一個畫面：`saveLoadShow` 逐步執行 `saveLoadSteps`，期間 `booting` 為真、主迴圈停下；`saveLoad`、`saveApply` 仍一次跑完，結果相同。`buildSteps`、`resetSteps` 是 generator，`yield ['階段', '說明']` 只是讓畫面更新的停頓點，`reset()` 仍一次跑完，結果相同。增減 `yield` 時一併改 `BOOT_N`、`LOAD_N`（`web` 測試會檢查）。`?pause=1` 一律同步跑完。
- **標題背景**：`js/ui/title-stage.js` 真的開一座城市跑模擬，標記 `S.side = 'title'`；鏡頭加在 `TSTG_LIST`、`TSTG_SHOT` 與 `titleStageSet`。開新局時用同一個種子從頭重建（編號 `uid` 也歸零），所以不影響 `?seed=` 的結果。右下角的「鏡頭移動」可開關（存在 `hcfb.titleCam`）；關閉時鏡頭固定，車、火與人照常動，沒選過時依系統的「減少動態效果」決定。
- **頂欄**：桌面固定一排。`js/ui/header-fit.js` 量剩餘寬度，不夠就在 `header` 依序加上 `fit1`～`fit8`，各級收什麼寫在 `css/layout-responsive.css`；要加按鈕或數字時一併決定它在哪一級收起來，不要另加寬度斷點。
- **樓層格局**：每件案件開場時隨機產生。`tac-layout.js` 依案類抽一種格局（透天 `-house`、開放式 `-open`、走廊式 `-corridor`，雙拼／四戶梯廳、核心筒、U 型、天井街屋、環形賣場、L 型廠房在 `-more`），再切房間、開門窗、隨機鏡射。各案類的機率在 `tac-core.js` 的 `TAC_CVW`。新格局的房間要鋪滿整個矩形、不重疊，節點 0 一定是樓梯（`tests/interact/96-floor-plans.js` 會檢查）。同一棟樓各層柱位相同，隔間打通與用途差異由 `tac-layout-floors.js` 決定（`L.opF`、`n.nbF`）；找相鄰空間一律用 `tacNb(B, f, c)`，不要直接讀 `n.nb`。 排好後由 `tac-layout-use.js` 檢查房間用途：同一戶不會有並排的浴室；沒有人過夜的建物不用附浴缸的 `bath`，一層最多一間廁所 `wc`，其餘小間是茶水間、會議室或儲藏室。
- **室內陳設**：`js/tac/draw/tac-room-plan.js` 的 `FnRoom` 用公尺擺家具：`wall` 靠牆、`mid` 中間、`near` 相對另一件、`grid` 一排排，會自動避開門口與彼此。每種房間擺什麼寫在 `FN_FIT`（住家 `tac-room-fit-home.js`、其他 `tac-room-fit-work.js`），一件家具怎麼畫寫在 `FN_ART`（`tac-room-art.js`、`-work.js`；座標以中心為原點、-y 靠牆，顏色一律用 `P.c`，焦黑時自動變暗），地板、樓梯間與天井在 `tac-room-floor.js`（`FN_FLOOR_OF` 決定哪種房間可能鋪什麼）。新增房間種類時加一筆 `FN_FIT` 與 `FN_FLOOR_KIND`。擺法由地點與房間編號決定，不用 `rng()`；焦黑與煙燻每 5% 一級，才能存成圖。地圖上的字用 `tacHaloTxt` 描暗邊。測試 520。
- **露天現場的畫面**：地面由 `tac-yard-ground.js` 一次畫完整個場區（`ydGndOf` 依用途決定水泥、柏油、泥土、地磚、道碴、草地或山林），草木、步道、溪溝、岩壁與軌道也在這一層，所以會自然越過格線；每一格擺的東西和室內共用 `FnRoom`，寫成 `FN_FIT` 的 `yd`＋用途（`tac-yard-fit.js`），畫法在 `tac-yard-art.js`；有屋頂的（辦公室、廠房、鐵皮屋）登記在 `YD_BLDG`，畫成掀開屋頂的平面。會變的狀態（帶電、夾住、覆土）仍由各情境的 `draw` 畫。水域的岸、水底與消波塊也存在地面那一層（`tac-yard-water.js`），只有水紋每一格另外畫。街道現場不鋪這層地面。四周沒有道路的那幾側在 `js/tac/building/tac-band-land.js`（`BAND_KIND` 依名稱決定水面、山坡、農田、工地外的空地…），車禍與國道現場路外的草坡與屋頂在 `tac-road-surface.js`。燒過與否看焦黑程度，不只看燃料，鷹架與瓦礫才不會一開始就是黑的。街道類現場（含隧道）的路面由 `tac-street-paint.js` 畫，隧道的燈光、側牆與坑道在 `tac-yard-tunnel.js`；機場鋪面在 `airGround`。道路現場路外的樹與屋頂用 `tacRsSide` 另存一張圖，天色變化時不必重畫。
- **救助現場的物件**：`js/tac/draw/tac-rescue-art.js`（`ra*`）：人孔與救援三腳架、倒塌的路樹與招牌、掉落的電線、可疑包裹、翻倒的起重機車身，以及一整格的人群 `raCrowd`（和其他民眾同一種小人，用 `civStamp` 貼上，面向最近的出口）。列車在 `js/tac/scenarios/tac-train-draw.js`（`trainCar` 一節車，顏色在 `TRAIN_COL`）；貨輪甲板、艙口、貨艙、橋式機與貨櫃輪在 `js/tac/scenarios/tac-quay-ship-draw.js`。不會動的部分都用 `tacSprite` 存起來，位置與花紋用雜湊，不用 `rng()`。
- **電梯**：`tac-layout-lift.js`。六層以上、醫院、長照與百貨一定有，四、五層約四成有。井道是 `n.ev`（車廂數）加 `n.court`，四面是牆、不燃、不搜索；`n.lob` 是電梯口的走廊。火警時車廂回避難層，少數老舊大樓不會。消防專用升降機啟用後，小組找路（`tacPathOpt`）可以從電梯口搭到起火層下兩層；從屋外拉著水線的小組與民眾走樓梯，電梯口有濃煙就停用。
- **民眾行為（火場）**：受困者放在哪一間由 `js/tac/people/tac-vic-place.js` 決定（依時段與空間用途加權，臥床者只在病房、寢室）；報案內容沒提到樓梯的住宅火警約三成開場樓梯有煙（`tacStairSmoky`）。能不能自己走在 `js/tac/people/tac-self-evac.js`，留在原地一定要有原因（`TAC_WHY`），側欄與平面圖都用 `tacWhyTxt`／`tacWhyTag` 顯示同一句；叫醒、同伴陪著、家屬說明位置、往屋頂避難在 `tac-self-kin.js`。自己走出來的人站到集合點（`tac-assembly.js` 的 `B.asm`），可以派人去問。
- **無關民眾的人數**：同棟住戶、客人、房客、學生、員工（`B.by`）的人數在 `js/tac/people/tac-by-place.js` 的 `TAC_BY_PLACE`，依場所、時段與戶數決定，新場所加一筆並把案類放進 `TAC_BY_FIRE`。他們會自己避難，不算受困者、不耗用 `rng()`、不影響難度；要改難度請改受困人數（`TACK` 的 `vic`）。RTF 可行動民眾在 `tacRtfCivInit`（孤狼 30～50、對峙 15～30），站位用 `tacCvSpot` 依房間大小散開，同一間同狀態合用一個標示。CIT 旁人會影響當事人情緒，人數不要跟著調。樓下的人由 `tacBySpot` 排位，站不下的只算人數。畫面上人多的地方用 `civStamp`（`js/tac/draw/tac-draw-civ-stamp.js`）貼存好的小圖，不要逐一呼叫 `civAt`。測試 459～461。
- **民眾行為（RTF）**：`js/tac/scenarios/tac-rtf-civ.js` 與 `tac-rtf-civ-step.js` 管逃跑、躲藏、鎖門，`tac-rtf-contact.js` 管遇到警察之後（停下、確認身分、分流、陪同到集合點）、警力優先順序（`R.prio`，預設追捕）與全棟廣播。走到集合點才算安全（`escaped`），走出門口只是 `out`。
- **RTF 警組分配**：`tac-rtf-police.js` 的 `tacRtfPickThreat` 依嫌犯人數平均分組（`p.tid` 是正在追的嫌犯），追的人夠了其他組就找下一名。嫌犯只被濃煙隔開超過 `TAC_RTF_FLEE_T` 秒會往出口逃；最後目擊位置進不去而人在別處時，改搜他所在的位置。
- **RTF 樓梯路障與架梯**：路障在 `js/tac/scenarios/tac-rtf-hazard.js`、架梯在 `tac-rtf-ladder.js`，警方到樓梯口會自己拆，拆完才上樓。暖區傷患的樓梯全被封住時，`tacRtfLadWin` 找得到窗就由救助組改架雙節梯（SOP 建議與 AI 都用它）；窗內是已知熱區時拒絕架梯。
- **建物大門**：`js/tac/building/tac-door-main.js`。有管理室的大樓不上鎖；透天的屋主已經跑出來就一定是開的；有一部分的門沒帶上（`e.ajar`），煙會從那裡流通，派人門控就能擋住。
- **結案評等**：共同項目在 `js/tac/command/tac-grade.js` 與 `tac-report.js`，各類案件自己的項目在 `js/tac/command/tac-grade-kind.js`（CIT 溝通降階、RTF 傷患處置時效、火勢控制依規模給時間）。因為現場限制而做不到的事（樓梯被封、依法必須約束）不可以扣分。
- **民眾行為（CIT 旁人）**：`js/tac/scenarios/tac-cit-crowd.js` 依場所放旁人（街頭、校園、警察機關、住家、其他），只有看得到當事人的人會讓情緒上升，而且有上限；勸離由員警、老師、值班同仁或管理員執行。人數、位置與台詞一律用雜湊，不呼叫 `rng()`；不同螢幕大小的人數相同，因為人數會影響難度。訓練關卡沒有旁人。
- **詢問民眾**：`js/tac/people/tac-ask-people.js` 決定現場有誰可以問（屋主 `owner`、管理員 `guard`、鄰居或樓下住戶 `near`、目擊者 `wit`；誰在場用雜湊，不耗用 `rng()`）、派誰去、問多久；五題的問法與回答在 `tac-ops-ask.js`，特殊案類的說法在 `scenarios/tac-civ-kind.js` 與各場景的 `civ`。起火點、瓦斯、受困者標示等情報都要派人問過（或小組自己看到）才寫進 `B`；AI 指揮的現場仍由 `tacAskAuto` 自動問。
- **快速戰術**：`js/ui/quick-tac.js` 的 `QUICK` 一筆就是一個情境（案類、派遣級別、建物條件 `tv`、報案內容 `dlg`），標記 `S.side = 'quick'`。`S.side` 有值的局一律不存檔、不記成就與統計；新增會寫進 localStorage 的功能時要一併判斷。結案後的完成度顏色由 `QUICK_GRADE` 與 `quickMark` 決定（S 紫、A 綠、B 藍、C 黃、D 紅，沒打過是灰色，顏色在 `css/modals.css` 的 `.qg-*`），選單與結案報告共用。每次開局前由 `simCarryReset`（`js/ui/title-stage.js`）清掉上一局留在全域變數裡的狀態，同一個種子重玩過程才會相同；新增會影響模擬的全域快取時要一併清掉。
- **切換案件的鏡頭**：`js/render/map-fly.js` 先拉遠、移過去、再拉近。途中底圖與天色只貼一張全市小圖（`mapFlySheet`），同時分幀畫好目的地的近景（`mapFlyAhead`），落地直接換上。改這裡之後要實際量每幀耗時：拉遠時若照平常畫天色層，反而比原本更慢。
- **遠近景**：車輛與建物共用 `js/render/map-lod.js` 的 `mapLod(c)`：遠景（每格 < 20 px）只有圖示與色塊、中景（20～55）簡化輪廓、近景（56 以上）全部細節與動態。建物只寫一份細節畫法，包在 `lodArt(c, fn)` 裡，中景會自動略過實際尺寸太小的東西與文字；不想被略過的（車輛、進度環）用 `lodRaw`，停在建物裡的消防車用 `lodVeh`。機場與海、空軍基地、陸軍官校的遠景分區色塊在 `site-far.js`（改版面時要一起改）。不要在各檔另寫倍率門檻。
- **醫院**：名單與位置在 `js/data/places-fixed.js`（棋盤定位的 `HIDX`、後加的 `HNEAR`；蓋在基地裡的用 `site` 指定保留地 `HOLD` 裡的位置），分級量能在 `js/sim/ems-emoc.js`，外觀在 `js/ui/hosp-style.js`，三處順序要一致；存檔記的是第幾家，新的一律加在最後。`below` 為緊接在哪一家下方；`annex` 不是醫院，蓋城時先放在 `HOSP` 裡替旁邊的機關留地，`placeLandmarks` 再移到 `LMK`，所以一定要是最後一筆（衛生局）。
- **警消衛協力**：默契值都在 `js/sim/partner-sync.js` 的 `SYNC_AG`（警方、急診、海巡、衛生局），有 `cost` 的才能直接按鈕辦演練。警方與衛生局走 `js/sim/cit-joint.js`：`RANGE_DRILL` 是楠林室內靶場的 RTF、CIT 聯合演練（派員參演，或局長通過第 6、7 關），「CIT 聯合概論」有人結訓也算。`S.sync.pol.cit` 是員警的 CIT 熟練度，`citPolBehavior` 依它決定現場員警是警戒、主動降階還是不小心升階；衛生局默契決定派不派得出人（`citDohP`）、會同評估速度與安撫效果。教學關卡固定，不受這些數值影響。
- **新增預立醫囑**：在 `EMS_ORDER_IND` 登記適應症之後，也要在 `js/ui/amb-cabin-orders.js` 的 `AMBC_ORD` 補一項車內畫法（`k` 選現成的：推注 `push`、肌注 `im`、點滴 `drip`、幫浦 `pump` 等），表的順序就是演出的順序；漏掉時互動測試 653 會擋。戰略地圖上不演處置。
- **醫政事務科科長（醫囑審查）**：官銜比照高雄市政府衛生局組織規程（醫政事務科掌理緊急醫療救護）。衛生局有兩位窗口，CIT 是心理衛生科（`js/ui/doh-hq.js`），預立醫囑是醫政事務科（`js/ui/doh-review.js`）。態度只看保守度：55 以上存疑、35～54 審慎、低於 35 開放；整體看法在 `DOH_REV_LINES`，單一醫囑在 `DOH_REV_NODE`，沒有專屬台詞的依性質用 `DOH_REV_KIND`，新增醫囑不必另外補。立繪的表情寫在 `HQ_CAST_MOOD`，只列和平常不同的欄位。保守度的增減都在 `js/sim/ems-doh.js`：`emsDohCoop` 是和衛生局合作的緩慢下降（會同出勤、CIT 課堂各 0.1，CIT 聯合演練 0.3，每天合計最多 0.3）。
- **水邊失蹤與尋獲**：案類在 `js/data/kinds-water.js`，流程在 `js/sim/case-shore-find.js`。`shoremoto`（只找到機車）到場時抽結果，八成要長時間搜索，狀態在 `inc.pm.sf`；`sfHand` 把搜索交出去：設 `inc.handed`（不再自動派車、不逾時）並讓消防歸隊，海邊由海巡主責、河邊搜過四成後改定時巡查，之後由 `sfStep` 推進。默契 75 以上的海巡會自己接手。救溺未尋獲轉來的 `shore` 到場後走同一套交接，只是一定找得到。`shorebody`（明顯死亡）固定 `pm.dead`，`pm.float` 時要有救生艇或巡防艇才能移上岸。`shorecold` 只由搜索尋獲衍生。沒有車又沒交接的案件一律用 `incNoUnit` 判斷。
- **颱風天泛舟受困**（`raft`）：流程在 `js/sim/case-raft.js`，一局只出現一次，在第一場颱風進行到三成五時進線，記在 `S.sday.raft`（1 已進線、2 已平安上岸；沒處理完就讀檔會清掉，下一場颱風再出現）。不設 `inc.sd`，所以不影響災害結算；案類的 `noLim` 欄位讓案件不倒數、不逾時，時間顯示「不限時」。成就「颱風天就是要泛舟啊，不然要幹嘛」看 `S.sday.raft === 2`。
- **警察、海巡自主輕搜救**：`js/sim/partner-search.js` 的 `psMode` 依默契決定配合程度（55 以上開口才幫、75 以上到場自己分區找、警方 90 以上多一組），適用案類在 `KIND_SET.partnerSearch` 與案類的 `cga` 欄位；要破壞、起火、有毒的現場不可以加進去。行動在 `js/tac/scenarios/tac-partner-search.js`（狀態 `B.ps`），人物俯視圖 `tacPsMan` 在 `tac-partner-draw.js`，巡防艇直接用 `cgaBoat`。員警與岸巡只走 `tacPsWalk` 允許的地形；消防派工與接續搜索先問 `tacPsAt`，才不會兩邊擠同一格。快速戰術「警消海巡聯合搜救」用 `sync` 指定默契，可以直接試。
- **入室人員的低姿勢與爬行**：`js/tac/draw/tac-draw-low.js`，只管畫面，不動模擬。`tacLowLv` 依所在房間決定姿勢：煙層下緣約 1.8 公尺以下（或房間有火）蹲低，約 1.2 公尺以下或濃煙看不到路爬行；露天與屋頂照常站著，樓梯間、拖救與破門等要用力的作業最低只到跪姿（爬行也能做的動作列在 `TAC_CRAWL_ACT`）。移動變慢是 `tacLowPost`，門檻另計。`tacMan` 的 `low`（0–2，可為中間值）適用消防、救助、救護與 A／B／C 級防護衣；新增服裝時把軀幹包在 `tacPLowBody`、頭包在 `tacPLowHead`。軍警（`tacRtfOfficer`）與民眾（`tacCivFig`）也吃同一個 `low`：軍警搜索與前進時可以爬行，其餘最低到跪姿；被帶著走的民眾最多彎腰摀口鼻，自己逃的濃煙裡會爬行；坐輪椅、用輔具的不壓低。不在 `TAC.vis` 裡的人用 `tacFreeLow` 取姿勢，記在 `TAC_LOW_VIS`，不寫回模擬。防災士遇煙就撤出，不套用。
- **裝備升級的人員外觀**：全市配發的裝備（帽、衣、鞋、救命器、肺力閥、背心）由 `tacManBody` 讀 `hqGearStats()`；車上配備的氣瓶、化災防護衣材質、近火防護衣由 `js/data/veh-stats.js` 算成 `lookCyl`／`lookHaz`／`lookProx`（只給畫面用），再經 `js/tac/draw/tac-draw-gear.js` 的 `tacKitOf(q)` 傳給 `tacMan`。氣瓶顏色看車上的 SCBA，不看肺力閥。在戰術圖畫有小組的人時，記得展開 `...tacKitOf(q)`。
- **人物俯視圖的細節**：共用細節在 `js/tac/draw/tac-draw-form.js`。`tacPWho(id)` 由固定編號決定身形、性別、無線電掛哪邊與腰間裝備，畫人時傳 `id`（小組用 `tacPId(q, i)`），不傳就是標準身形；`tacPForm` 在畫頭之前補明暗（`tacPLowHead` 會呼叫）。小配件只在 `tacPFine` 為真（螢幕上半徑 9 像素以上）時畫。軍警的步槍、盾牌、勤務腰帶、反光背心（`viz`）與背負裝備（`pk`，一組用 `tacPolKd(i)` 分配）在 `js/tac/scenarios/tac-pol-kit.js`。擔架在 `js/tac/draw/tac-draw-litter.js`：徒手抬的 `tacLitterFrame`、有輪子的 `tacCotFrame`。站點裡的人用 `tacStnMan`（`tac-draw-stn-man.js`），依衣服與帽子顏色對應到同一套人形，再用 `civStamp` 存成小圖貼上。測試 470、471。
- **民眾帶的東西與姿勢**：`js/tac/draw/tac-draw-civ-carry.js`。`carry` 是帶著的東西（背包、購物袋、飲料、安全帽、雨傘、雨衣、毛毯、貓籠、小狗等），沒指定時 `civCarryOf` 依編號決定，空字串是空手；便帽與口罩由 `civCapOf`、`civMaskOn` 決定。樓下的人由 `tacByHold` 依個人、天氣與是否從屋裡出來決定帶什麼、擺什麼姿勢，不用亂數。新增會隨狀況改變的外觀時，要加進 `tacByMan` 的小圖代號。樓下民眾的位置 `tacBySpot` 會讓出救護組備妥擔架的那一段（`tacEmsReadyLats`）；高危現場站在對街，警車停在中間。屋外待命的小組由 `tacOutApart` 沿牆面排開，同組隊員由 `tacWaitLine`（`tac-draw-squad-crew.js`）並排站好，`tacOffVeh` 讓人不會站在停著的車頂（在 `tac-draw-squads.js`，只影響畫面）。測試 550～553。
- **水域與山域的穿著**：`js/tac/draw/tac-draw-field.js`。`tacFieldWear(B)` 決定滅火、救助編組在水域穿防寒衣與救生衣、在山搜穿救助服背大背包，兩者都不背氣瓶；化災服與防彈衣優先。要讓新的案類用這種穿著，改 `tacFieldWear`。
- **民眾與病人的俯視圖**：不戴頭盔的人一律用 `js/tac/draw/tac-draw-civ.js` 的 `tacCivFig`／`civAt`（站、坐、走），躺著的用 `js/tac/draw/tac-draw-lying.js` 的 `civLie`；外觀由編號決定（`civLook`），不用亂數。軍醫院在 `HOSP_STYLE` 標 `mil`，由 `hospPtLook` 依醫院比例決定誰是官兵（哪個軍種）、榮民或長者；醫護外觀在 `hospStaffLook`，分隊隊員的髮型與衣著在 `js/ui/stn-wear.js`。睡衣、汗衫、工作服等場合服裝（`CIV_WEAR`）與助行器、拐杖、嬰兒、嬰兒床在 `js/tac/draw/tac-draw-civ-wear.js`。
- **現場時段**：遊戲一天從 06:00 開始（`S.t = 0`），要問現在幾點一律用 `gameMinOfDay()` 或戰術層的 `tacHour()`，不要自己拿 `S.t % DAY_LEN` 換算（會少 6 小時）。測試 383。
- **現場民眾是誰**：`js/tac/people/tac-who.js` 依場所、時段決定年齡、衣著、輔具與有沒有抱嬰兒，只影響畫面與文字。每個人用「一開始的位置代號」（`[樓層, 空間, 第幾位, 走不了的原因, 是否臥床]`）認人：房間裡用 `tacVicKey`，要把人帶走時**先呼叫 `tacVicTake` 再扣 `x.vic`**，結果記在小組的 `q.pk` 或民眾的 `cv.pk`；半路放下用 `tacVicPut`。這樣從房間、擔架到集合點都是同一位。抱著嬰兒的人仍算一名受困者。
- **防災士的樣子**：`js/tac/draw/tac-draw-tcert.js` 的 `tcertWho(案件編號, 第幾位)` 決定。人形用民眾那一套，多數戴安全帽、最多帶一樣東西（手電筒、棉手套、背包、腰包），約兩成的人只穿反光背心；第一位一定戴安全帽、拿手電筒。只影響畫面。
- **不經過 119 的急診病人**：`js/sim/hosp-visits.js` 的 `hospVisits` 由時刻與雜湊推算（自行就醫、民間轉院；軍醫院偶爾有部隊救護車），不存狀態、不用亂數；躺上床的由 `hospVisitBeds` 併入 `emocSnapshot`，只加減與平均的差，平均占床率不變。`hospPtGone` 決定 119 送來的病人療程結束後的去向；進出動畫在 `js/ui/hosp-comings.js`。特搜醫療組只找 `medPartner` 為真的醫院（軍醫院與精神專科除外）。
- **急診對話的變化**：`js/ui/hosp-talk-topic.js` 放每日話題（各院每天兩個）、各醫院自己的話題（`HOSP_OWN_LINES`，新增醫院要補）、時段與雨天；`hospLocalLines` 依醫院挑，有危急個案時不聊玩笑話題。
- **迫降與高鐵**：報案說「即將／準備迫降」的航空器案件（`js/sim/air-landing.js`）先記在 `inc.ldg`，車可以先派、到跑道外側待命；飛機停妥前 `ldgWait(inc)` 為真，不揭露災情、不計時、不能進戰術。飛機位置由 `S.t` 換算，畫在 `js/render/map-landing.js`；歷史性案件「大型客機迫降事故」一律從天上開始。高鐵列車（`js/render/map-thsr-train.js`）只是背景，班次用 `S.t` 與 `hsh` 決定，不動模擬。
- **分組分區的位置**：建物與場區平面圖上的站點、傷患集結處與交管點由 `js/tac/draw/tac-stn-spots.js` 的 `tacStnPlan` 統一決定，只影響畫面、不抽亂數。全部放在路邊，避開車輛、出入口、樓下民眾與消防栓；已經擺好的位置沒被壓到就不動。指揮站與氣瓶充填區跟著自己的車，照護區在充填區旁；檢傷、醫療往救護車離開的那一頭排；集結區在車輛進來的那一頭；有煙或化學品時避開下風處。交管與封鎖線在車輛與站點的最外圈，聯訪區在封鎖線外。道路現場另見 `tacRsSpots`
- **機場災點**：圍牆內沒有設施的格（`airGrass`：草坪、跑道邊）不出一般案件；抽到時由 `airSnap`（`js/sim/spawn.js`）改到航廈、機坪、塔台、貨運站、棚廠或油庫，各處的案類在 `AIRPORT_SUB`。機場裡的案件名稱在案類的 `nmAp` 欄位、報案內容用案類的 `dlgAp`；指定的案類不屬於機場時（住宅火警等）改到機場外最近的災點。迫降的飛機由 `air-landing.js` 自己選跑道旁的草地。
- **機場案件**：案類資料在 `js/data/kinds-airport.js`。起落架過熱（`B.gear`）與燃油外洩（`B.spill`）在 `tac-air-ramp.js`，共用機坪場地 `yard: 'ramp'` 與旅客下機的 `airPax*`；機艙冒煙返航（`B.cabin`）在 `tac-air-cabin.js`，用等待落地的流程但停在跑道上，說法由 `ldgSoft` 分開；航廈火警（`B.term`）在 `tac-terminal.js`，格局 `lay: 'term'` 也給機場裡的警報、濃煙、電梯受困用（`tacTermVar`）。四種的按鈕都走 `tacAirDo`（`data-tair`）。燃油外洩的引燃只由 `tacSpillStep` 算，不走一般油池的機率。入境旅客疑似傳染病（`case-fever-flight.js`，`inc.pm.fv`）是一般案件：整班留置要等衛生局，只送發燒的可能之後在市區再出現病例。
- **客機遭劫持（Squawk 7500）**：案類 `hijack`（`js/data/kinds-airport.js`，`freq` 0.005，是一般進線裡最低的一級），流程在 `js/tac/scenarios/tac-hijack.js`，畫面在 `tac-hijack-draw.js`。用等待落地的流程、正常停在跑道上，說法由 `ldgSay`、`ldgNm` 分開。狀態 `B.hj`：`ph` 為談判、攻堅、已控制；`prep` 是消防局的四件準備（`HJ_PREP`，按鈕走 `tacAirDo`），沒做各有後果。分工是規則，不要改：員警只守外圍，攻堅只由維安特勤隊（前門）與陸戰隊特勤隊（後門）執行、兩隊到齊才會開始，霹靂小組在機身旁接應。控制以前 `refuse` 擋下所有進場的命令。沒開現場圖時由 `inc.clr` 擋住第二階段，飛機還沒落地不會倒數。測試 670～672。
- **機場案件的俯視圖**：有飛機的戰術場地（`airYard(B)`：`yard` 為 `ramp` 或 `apron`）不逐格畫，由 `js/tac/scenarios/tac-air-draw.js` 的 `airSceneDraw` 整張畫：鋪面與標線、剖開的機身（`airLiner`／`airProp`／斷裂的 `airCrash`）、起落架、加油車、鄰機、空橋、滑梯、梯車與接駁車。長度以機身長 L 為單位，L 取自版面 `nose` 到 `tail`；要改飛機大小就改版面格數（`KIND_SET.jetSite` 一格約 6.5 公尺），不要在畫法裡另外放大，飛機才會和消防車同一個比例。旅客小人在 `tac-air-pax.js`（`airMan` 一個人、`airFile` 人流、`airGroup` 集合點），候機室座位與疏散動線在 `tac-terminal.js`；動作由 `S.t` 與 `hsh` 算，不用模擬亂數。跑道與機坪沒有圍籬，四面都能進。現場面板與戰略地圖的飛機長度用 `ldgLen`。快速戰術的「機場事故」八種都會抽到，`spawn` 帶 `down: 1` 讓飛機一開始就停在跑道旁。測試 451、452。
- **機場與港區的其他勤務**：港區案類在 `js/data/kinds-port.js`，地點一律靠海（`KIND_SET.quay`、`quayCands`／`quayOK`，方位與船型由 `quaySpawn` 寫進 `inc.pm.seaSd`／`inc.pm.ves`，地圖上有沒有畫船看 `quayShipOn`）。新增這類案件分兩種：
  - 一般案件、到場後二選一（亂流受傷、戒備降落、爆裂物恐嚇、船員急病、港區油污）：資料在 `js/sim/case-choice.js` 的 `CHOICE`。首車回報線索（`pm.ch.cue`），線索不同時比較好的做法也不同；`CH_WAIT` 秒沒決定就照 `best` 做。按鈕是 `data-chm`。
  - 戰術案件（機坪碰撞、車輛落海、貨艙缺氧、危險品貨櫃、橋式機、渡輪）：版面 `yard: 'quay'` 與開場在 `tac-port.js`，碼頭道路固定在北、水面在南；畫面在 `tac-port-draw.js`。要先請別人做的事寫在 `tac-port-act.js` 的 `TAC_PACT`（按鈕 `data-tpact`、狀態 `B.pact`），`lock` 是做完以前不能下的指令，`opt` 表示不做也能結案；沒有人指揮時由 SOP 自己做。落海的車是 `B.qcar`（`B.car` 是電梯車廂）。貨艙沿用侷限空間，字面由 `tacHoldWords` 換成船上的說法。測試 453～457。
- **車輛跌落農田、魚塭**：案類 `fieldcar`、`pondcar`（`KIND_SET.farmCar`）的資料在 `js/data/kinds-farm-car.js`，地點由 `js/sim/farm-car.js` 限定在緊鄰道路的田或魚塭。車上一律是司機加乘客共三到五人，而且**永遠沒有人受傷**：報案、現場、輿情都要這樣寫，`tacFarmStep` 讓狀態不會惡化，`tacPatient` 一律免送醫。成就「出事了阿伯!」（`farmcar`）靠這一點成立，不要在這兩種案件加傷患。
  - 戰術版面 `yard: 'farm'` 在 `js/tac/scenarios/tac-farm.js`（產業道路固定在北），畫面在 `tac-farm-draw.js`，狀態是 `B.fcar`。要先做的事同樣寫在 `TAC_PACT`；項目加 `need` 表示要等另一項做完才能按。魚塭放水（選做）以後 `B.fcar.low` 為真，人可以直接走下去。魚塭的流速是 0，水面不畫流向。
  - 快速戰術的卡片是 `farmcar`，兩種輪流出現。測試 620～623。
- **案件現場的道路**：筆法在 `js/render/road-art.js`（`rda*`，單位是公尺乘上比例 `M`；`rdaAx` 給沿路、橫向兩個座標，直的和橫的路用同一份程式），尺寸依《道路交通標誌標線號誌設置規則》：雙向之間畫黃線、同向車道畫白線，另有機慢車停等區、待轉區、枕木紋、紅黃線、網狀線與綠色標線型人行道。
  - 建物四周的道路在 `js/tac/building/tac-road-paint.js`，`tacRoadLook` 依路名分成市區道路、巷弄、鄉道、國道、碼頭與場區道路；新的路名如果不該有人行道或市區標線，就改這裡的判斷。
  - 車禍、火燒車、坍陷、國道、隧道等街道現場在 `tac-street-paint.js`：`tacStreet(B)` 從版面節點算出車道、停車列與人行道的界線，整條街一次畫完，車輛等節點再疊上去。停在路上的新節點種類要加進 `TAC_ONROAD`，否則會鋪一塊深色底。
  - 越往鄉間越舊：`tac-road-rural.js` 的 `tacRural(B)` 看案發地點周圍的農田、魚塭與山林，回傳 0（市區）到 1（鄉間），決定補丁、裂縫、不平的人行道（筆法在 `js/render/road-wear.js`）和違停的機率。違停的規則見下一點。
  - 違停：規則在 `js/tac/building/tac-illegal.js`，側欄卡片與畫法在 `js/tac/ui/tac-illegal-ui.js`。開場由 `tacIllInit` 依地點雜湊決定（不用 `rng()`），記在 `B.ill`。
    - 影響：佔掉停車模型的車位（`tacIllHit`）；雲梯車在該側放不下支撐腳（`tacIllLad`，由 `tacCanSide` 回報）；堵在巷口時一般消防車只能停巷口外、多接水帶，16、41、43、救護車與警車進得去（`tacIllOut`）。
    - 排除：廣播找車主（不一定來）、請警方拖吊（警察到場才開始）、派幫浦組或救助組推開（小貨車推不動）。時間與機率在 `TAC_ILL_T`。SOP 與 AI 指揮先廣播，喊不到人再請警方。
    - 沒有火也沒有化學品的案件只當街景；國道、隧道、場區、碼頭與走道路畫布的現場（`tacRsOn`）不放。
    - 支援的「幫浦車」只派 11 與機車，「小型幫浦車」派 16（`TAC_REQ`）。
  - 車禍的道路配置畫面是 `tac-road-surface.js` 的 `tacRoadPave`；歷史性案件是 `tac-hist-street.js` 與 `tac-hist-stn-surroundings.js`。道路不會動，由 `tacStill` 存成一張圖，只在大小或版面改變時重畫。
- **不動的畫面存成圖**（`js/tac/draw/tac-still.js`）：`tacStill` 存整張圖層（四周房屋、道路、路燈），`tacSprite` 存一小塊（房間地板、車身、鄰棟屋頂）。鏡頭和內容連續兩格沒變才存，之後每格只貼圖。移動鏡頭時也沿用：比例不變時鏡頭對齊整數像素（`tacInCam`、`vz.snap`），圖塊挪位置貼上，整層四周多存一圈（`TAC_STILL_PAD`），移出那一圈才重存；縮放途中照常逐筆畫。
  - 放進去的東西不能隨時間動（閃燈、風扇、水面、火光要留在外面逐格畫），不能超出 `box`，也不能在裡面推 `TAC.hits` 或改其他狀態，因為存好以後不會再執行。
  - 畫的時候用到什麼資料，就要寫進識別字串；漏掉的話，資料變了畫面不會跟著變。
  - 存圖不一定划算：小而多的東西（站著的隊員、警示燈光暈）量過沒有變快，所以照常逐筆畫。要新增存圖，先用同一場景量改前改後。
- **第一次才算的大東西要分散**：醫院的路線圖由主迴圈的 `hospWarm` 每幾格算一家，不要等第一次後送才一口氣算十幾張，畫面會頓一下。
- **每格的時間分配**（`js/render/frame-pace.js`、`js/ui/frame-fit.js`）：一格有 16 毫秒，新案件進線、烤底圖、更新面板不要擠在同一格。烤底圖用 `frameLeft` 問這一格還剩多少時間；這一格已經忙時，面板更新最多晚兩格。剛換到另一頁時也拆開：量寬高、畫底圖、畫人車各一格，畫整頁的那一格地圖沿用上一格的畫面。
  - 更新面板後要讀寬高（`offsetWidth`、`scrollHeight`）的，放進 `frameFit`，不要在 `ui()` 裡直接讀：剛改完頁面就讀，瀏覽器得當場重新排版。
  - `zoneOf`、`seaCell`、`vehTotalValue` 會沿用算過的結果；地圖重建時由 `spawnCands` 清掉前兩個。
  - 大地圖只畫畫面附近的車（`mapUnitsDraw` 的 `pad`）；要加畫得更遠的光或字時一併放大 `pad`。
  - 督察室把卡頓分成遊戲運算（`F.by` 依畫面、`F.part` 再分模擬、畫面繪製、面板更新）和其他原因（`F.etc`：點按後的處理、瀏覽器排版或整理記憶體、瀏覽器或電腦忙碌）。主迴圈以外的長時間工作用 `inspNote` 記下來，才說得出原因。
- **看不到的面板不更新頁面**：手機收起來的抽屜、戰術畫面蓋住的案件列表與詳情欄，都等看得到時才更新（`tacUI`、`ui(under)`）。組面板內容的函式仍然要呼叫：除污站位置、火場策略與供水計畫是在裡面第一次決定的，少呼叫會改變模擬結果。新寫的面板請不要在組內容時改狀態。
- **道路現場單一畫布**：道路本身就是現場的案件（國道、山區、市區車禍，國道火燒車，街道上的汽機車、公車、垃圾車與槽車火警，邊坡崩塌、路面坍陷、街道氣爆、變電箱起火、電線掉落、路樹與招牌倒塌，街道上的酒醉、精神危機、鬥毆，路中人孔、吊臂倒向道路、隧道火警，`tacRsRd(rd)`）把救援和交通畫在同一張道路畫布上，沒有「現場」與「道路配置」的切換；平面停車場、夜市、廣場與廠區工地不在道路上，沒有道路模型、只有現場。做法在 `js/tac/road/tac-road-scene*.js`。
  - `tacGeo(B)` 對這類案件回傳 `tacRsGeo(B)`：形狀和一般版面相同，座標改由 `tacRoadGeo` 換算（1 格＝`TAC_RD_M` 公尺），多帶 `G.rs`（道路幾何）與 `G.xy(gx, gy)`。新的現場畫法只用 `G.ctr`、`G.r`、`G.xy` 取位置就兩種畫面都對；只適合建物四周的東西用 `G.rs` 跳過。
  - 車輛位置只有 `rd.pos` 一份。小組從自己車子停的那一頭進出（`tacRsSides`），水帶、屋外小組也從車的實際位置畫起。傷患集結處與各站點由 `tacRsSpots` 排在下游的路肩或封閉車道，只影響畫面。
  - 遠近由倍率決定：每公尺 `TAC_RS_NEAR` 像素以上畫人員與細節，以下只畫小組編號牌（`tacRsFar`）；按鈕切換用 `tacRsLook`。國道火燒車的受阻車輛是 `tacRsStuck`，不算事故車。
  - 街道類案件在 `js/tac/road/tac-road-street.js`（`rd.st`：1 市區、2 工業區、3 巷弄）。`tacRsStBands` 把一排排的格子對到停車格、本向車道、對向車道、人行道與店面；起火的那一側固定在上方，版面相反時整張上下翻面（`rd.fl`）。同一條界線在上下兩排可能隔著對向車道，所以取位置要用 `G.r` 或 `G.ctr`，不要自己拿 `gy` 換算。車輛用格子原本的畫法（`tacYardCell`），不畫 `tacRdWreckLayer`。
  - 街道火燒車預設雙向封閉（`rd.oc`）。自動停車 `tacRsStAuto`：第一台幫浦車最靠近火場，停好的車不因後到的車重排；幫浦車停在自己進出的那一頭，玩家拖到消防栓那一頭就是佔水。沒有 `rd.st` 的舊存檔照舊是兩個畫面。
  - 邊坡崩塌（`rd.st` 4）與路面坍陷、街道氣爆（5）在 `js/tac/road/tac-road-slide.js`：五排格子對到路外、路肩、本向車道、對向車道、路外，邊坡固定在上方。土石與坑洞是跨格子的一整塊，跟路面存成同一張圖（`tacRsSlGround`），被埋的車與民宅在格子裡畫（`tacRsSlCell`）。整條路切斷，只能雙向封閉，也沒有拖吊與開放車道。倒樹與垂落的電線由 `tacRsStOver` 跨車道畫，車輛不能停在上面（`tacRsStObst`）。二次崩塌的時間記在 `B.slA`，只給畫面用。
  - 以人為中心的街道案件（`rd.ps`，`js/tac/road/tac-road-people.js`）：車道那一排一路畫到對向，店面裡的人畫在騎樓；警車由 `tacRsPolSlots` 排在對向車道，我方車輛只停本向，封鎖線拉在作業區兩頭。現場人員的位置一律用 `tacGxy(G, gx, gy)` 換算，兩種畫面都對。
  - 路中人孔（`rd.st` 6，管道畫成路面下方的剖面）、吊臂倒向公共道路（7，工地接在路旁）、隧道（8，山體剖開、我方車輛停在洞口外）在 `js/tac/road/tac-road-yard.js`；種類由 `tacRsStN(B)` 判斷，各排的高度在 `tacRsYdBands`。
- **園區俯視圖**：佔好幾格的地標由 `js/render/site-kit.js` 的 `sitePass` 整張畫一次（座標以格為單位、左上角為原點，直向的地用 `siteTurn` 旋轉）；兵工廠、海軍、空軍、陸軍官校（含旁邊的鳳岡山）、學校、警察單位、機場各在 `site-bases`、`site-navy`、`site-airbase`、`site-army`、`site-schools`、`site-police`、`site-airport`，燈光在 `site-lights`（新地標的燈加在 `siteLampsOf`），會動的人車在 `site-live`。滑行道在模擬裡是道路（車可以開），畫面上由 `site-taxiway` 整條另外畫，不套路底、路緣線、「栓」字等一般道路的畫法；國際機場與空軍基地共用，邊燈與場內消防栓也用同一組幾何（`twyGeo`）。現成的車輛與人員素材用 `artAt` 縮放擺放。
- **工業區／園區廠房**：`js/render/site-parks.js` 把相連的工業用地切成大小不一的廠區，每種園區（工業區、加工出口區、科學園區）各有自己的廠房組合。
- **道路末端**：`js/render/road-ends.js` 的 `endKind` 看路的盡頭是海、山、田還是市區，各畫不同的收尾。
- **底圖快取**：`js/render/map-cache.js` 分塊、分幀烤底圖，新圖備好才換上；縮放與拖曳時用舊圖墊底，不會閃黑。
- **動物報案**：案類標 `refer: 1`（捕蛇、蜂窩、動物受困）的，沒有人受傷時派遣員在受理 35 秒後自動轉報農業局（`js/sim/animal-refer.js`）；按「留下由本局出勤」或先派車就不轉。`pm.special` 表示有人受傷，一定由本局派救護與救助。這時現場一定有傷患（`pm.cc`），走一般救護流程；農業局同時到場主辦捕蜂捉蛇（`inc.agr`、`agriStep()`），救助人員只負責警戒與配合。增聘派遣員與 AI 代理都不會對等待轉報的案件派車（`referDue()`），不分派遣員士氣。`sp` 只放有人受傷的對話，`dlg` 只放沒人受傷的。
- **自動派遣**：增聘派遣員（`stepCC`）與戰術畫面開著時的戰略 AI（`stratAI`）共用 `js/sim/auto-dispatch.js`：能不能派（`autoWait`、`autoNoSend`、`autoTriage`）、通報誰（`autoNotify`）、初派什麼車（`autoFirst`，玩家自訂過編組就依編組）。兩邊只差在反應快慢、同時能派幾件與火警初派級別，新規則寫在共用檔，不要只加在其中一邊。
- **扣款**：經費可以是負的。「不夠就有多少扣多少」一律用 `payUpTo(科目, 金額)`（`economy.js`），不要自己寫 `Math.min(S.money, …)`，赤字時會變成加錢。
- **出錯不擴散**：`stepCore` 裡每個系統、每件案件、每項換日結算都用 `simTry` 執行，出錯只略過它自己；`step` 整步跑完才把第一個錯誤丟出來，所以測試照樣會失敗。主迴圈的模擬、畫面、面板各包一層 `loopTry`，錯誤記進督察室。新增每步或每日的系統時也用 `simTry` 呼叫。
- **日常案類**：街頭、地方常見的案件放 `js/data/kinds-daily.js`（主訴在 `med-daily.js`，對話第三欄直接寫印象診斷）。`z: 'rural'` 的案類只在鄉間出現，要另外加進 `kinds-pool.js` 的鄉間清單。垃圾車火警（`tac-garb.js`，`B.garb`）車斗關著時火有下限，要卸料或灌水才滅得掉；掩埋場（`tac-landfill.js`，`B.fill`）的挖土機依 `mode` 自己找下一堆，玩家只選做法。
- **頂樓加蓋火警**（`rooffire`，`js/tac/building/tac-layout-rooftop.js`）：出租套房版只有頂樓隔成小間，下面樓層用 `tacFloorOpen` 打通成一般公寓；神明廳版是透天，頂樓大間放供桌與金紙。說明文字放在 `B.intro`，頂樓名稱在 `B.radd.nm`。
- **KTV 與宮廟火警**：`js/tac/venues/tac-ktv.js` 的 `B.ktv.on` 為 1 時，包廂裡的人（`why: 'song'`）不會自己走，關掉音響才醒；`js/tac/venues/tac-temple.js` 的 `B.idol` 記錄正殿神尊，沒人管超過 45 秒會有信徒衝進去。案類資料在 `js/data/kinds-town.js`。
- **旅館與店鋪住宅火警**：`js/tac/venues/tac-hotel.js` 的 `B.hotel.st`（no／wait／got）管客房門鎖與房客名冊；`js/tac/venues/tac-shophouse.js` 固定從一樓店面起火、開場樓梯就有煙，受困者都在樓上。這類「到場先按一次」的動作都接在 `tacStructHTML` 的按鈕與 `tacHowFire` 的下一步。
- **三合院火警**（`oldhouse`，`js/tac/venues/tac-oldhouse.js`）：只在鄉間。節點 0 是稻埕（`n.sky`：露天、不燃、煙會散掉、沒有大門），版面用 `T.qfd` 轉向，讓開口朝著停車的路。`B.ridge.st`（no／wait／cut）管屋頂木樑：沒斷開之前，火會直接加熱隔壁間，跟門和牆無關。
- **公車火警**（`busfire`，`js/tac/scenarios/tac-busfire.js`，案類在 `js/data/kinds-street.js`）：版面沿用市區道路，車廂是 `busc`。`B.busf.st`（shut／valve／glass／open）管車門，`n` 是還在車上、走得動的人；門沒開時約每 17 秒有一人嗆倒，變成車廂裡走不動的傷患（`why: 'hurt'`）。
- **辦公大樓機房火警**（`officefire`，`js/tac/venues/tac-office.js`）：樓上某一層的一間單獨隔間是 `srvroom`，從那裡起火。`B.gasx.st`（ready／count／done）管氣體滅火：火勢 0.62 以下會悶熄，超過只壓得小；裡面有人就會倒下並扣評鑑，所以要等資訊主管回報後（`said`）按鈕才能按。
- **補習班火警**（`cramfire`，`js/tac/venues/tac-cram.js`）：二樓起一到三層是補習班，從影印室起火，受困者都換成補習班樓層的學生。`B.roll.st`（wait／count／done／end）管點名：按「請老師點名」9 秒後，還沒找到的學生所在房間都標成有人通報（`rep`）；三成機率老師多算一位，22 秒後家長來電更正。人數沒點清不能結案。
- **汽車保養廠火警**（`garagefire`，`js/tac/venues/tac-garage.js`）：一樓是維修區、油品間、辦公室與零件間，樓上是老闆的家。`B.hoist.st`（up／wait／down／fell）是舉升機：維修區的火烤 14 秒開始晃、26 秒整台掉下來，同一間的小組會受傷並扣評鑑；按「把車降下來」6 秒就安全。油品間的火勢到 0.25 會變成油火（`fuel`），要用泡沫。
- **騎樓機車連環火警**（`arcadefire`，`js/tac/venues/tac-arcade.js`）：一樓最大間是騎樓，`B.mrow` 記一排機車（`n` 台、燒了 `hot` 台）。火勢 0.2 以上時每 5 秒多燒一台並加大火勢；按「拉開旁邊的機車」7 秒後就不再增加；燒到第六台會捲進旁邊的店面。受困者都在樓上，煙一開始就在樓梯間。
- **冷凍倉庫火警**（`coldstore`，`js/tac/scenarios/tac-coldstore.js`）：`B.sand` 管夾層牆板裡的火路。燒著的房間隔壁會被選成下一間（`c`），46 秒後從牆板燒出來；按「熱顯像掃牆板」7 秒找出是哪一間（`known`），派一組到那間 8 秒切開就斷。火全滅之後還要再掃一次（`clear`）才能結案。
- **快速戰術「特殊場所火警」**（`mixfire`，`js/ui/quick-tac.js`）：`ks` 列出可以抽的案類，由種子決定是哪一種；新增有自己機制的火警時加進這裡，玩家不用等進線就能試玩。
- **畜舍火警**（`barnfire`，`js/tac/scenarios/tac-barn.js`）：只在鄉間，從飼料間或畜欄起火。`B.barn.at` 記每一欄還有幾頭豬；按「打開畜欄」6 秒後每 0.7 秒跑出一頭，煙熱太大的欄每 3.5 秒倒一頭。保住八成以上評鑑加 1。
- **電影院火警**（`cinemafire`，`js/tac/scenarios/tac-cinema.js`）：樓上某一層是影城，販賣部起火，影廳坐著 26 到 45 位觀眾。`B.cine.st`（sit／door／lobby／open／done）：走大廳馬上能走，但走廊有煙時約每 13 人嗆傷 1 人；開太平門要先有小組到影廳，6 秒後打開，不會有人受傷。觀眾還在裡面不能結案。
- **金紙香燭店火警**（`jossshop`，`js/tac/venues/tac-jossshop.js`）：一樓店面堆著 12 到 18 箱鞭炮，樓上是住家。`B.pop.st`（run 沒管／hold 守在門外／done 爆完）、`n` 是剩下幾箱。每 3.2 秒爆一箱，守在門外射水時一次少兩箱；沒守就進店面的小組會受傷。標準作業開著時指揮官會自己下令。
- **季節案類**：案類的 `sea` 欄位指定只在某些季節常見的案類，季節用 `opSeasonKey()`（每 7 天一季）。寒流長者不適只在冬天出現。
- **指定案類專用的主訴**：`MED` 的 `w: 0` 不會被一般緊急救護抽到，只給 `dlgm` 用；第三欄可以寫主訴名稱（`n`）或印象診斷（`imp`），名稱優先（`medIdxBy`）。同一種診斷但受傷經過不同時，要另外寫一則，現場發現才跟報案內容對得上。
- **餐廳油煙管火警**（`ductfire`，`js/tac/scenarios/tac-duct.js`）：一樓廚房起火，`B.duct.lv` 是火在管道裡爬到第幾層；每爬一層，那層靠管道的房間約六成機率起火。`st`（on／wait／off／out）：關機後爬得慢，要有小組到頂樓同一間才會灌水；`out` 之前不能結案。
- **大地圖上的火焰與濃煙**：`KIND.fire` 只有一般建築火警有（還會決定燃燒面積），畫面要不要畫火一律問 `scBurns(inc)`，大小用 `scFireSev(inc)`；新增會看到火的案類要登記到 `KIND_SET.visFire`，火小的再加 `smallFire`。
- **新增案類**：頻率、時段、季節、處置倍率、起火原因、警方任務、支援單位、電話與無線電用語都寫在該案類的 `KIND` 項目（欄位說明在 `js/data/kinds-fire.js` 檔頭），不要另外開對照表；同一個檔再補階段 `PHX` 與器材 `KITEM`。還要另外登記的：案件池的地點清單（`kinds-pool.js`，順序會影響抽選）、戰術場景 `TACK`、宣導活動 `FI_ACT` 的適用案類。漏寫 `freq` 或欄位打錯由 `tests/interact/12-kind-refs.js` 擋下。
- **案類判斷**：「這幾種案類」一律寫成 `src/data/kind-groups.ts` 的 `KIND_SET`（逐一列完整代號），用 `KIND_SET.xxx.has(inc.k)`；不要用正規式比對 `inc.k`。`tests/interact/12-kind-refs.js` 會擋掉不存在的案類、類別與車輛狀態。
- **外部支援狀態**：`inc.pol`／`inc.epa`／`inc.cga`／`inc.dc`／`inc.msu` 存的是數字，比較與設定一律用 `src/data/support-states.ts` 的 `POL_ST`／`EPA_ST`／`CGA_ST`／`DOC_ST`。各單位階段不同：警方到場是 2，毒化隊到場是 3。
- **局本部頁面排法**：每一科都是辦公室俯視圖、主管立繪與建議、業務分類按鈕、內容，由 `js/ui/hq-overview.js` 的 `hqHTML` 統一組合；分類按鈕一律用 `hqSegHTML`（`js/ui/hq-sec-mgmt.js`），各科頁面函式只回傳內容。連結寫成 `data-hqtab="科室:分類"` 或 `hqFocus('mgmt:lg')` 就能直接開到。業務分類有自己的負責人時，內容第一塊放 `hqSubHeadHTML(角色)`。
- **矚目火警的全市效應**：`js/sim/prev-fire-news.js`。幅度 `FI_NEWS`（罹難 30%、重大（`lv` 3）25%、大型場所（`lv` 2）與地標 15%，由 `fiNewsRank` 判斷）、每日留存 `FI_NEWS_KEEP`、淡忘門檻 `FI_NEWS_MIN`。影響案類是有寫 `fi` 的火警；上新聞的案件查明原因後辦的宣導，對應案類也會擴及全市。火場周邊的宣導（`fiFx`）不淡忘，兩者取較高的一項。
- **主管說的話**：科室主管在 `js/ui/hq-chief-lines.js`，業務負責人在 `js/ui/hq-chief-sub-lines.js`，分隊幹部在 `js/ui/stn-chief.js`。每句寫出現條件 `on`、內容 `t`、相關頁面 `go`，`u: 1` 表示該先處理。挑選在 `js/ui/hq-chief.js`，依日期與時段輪替，不用模擬亂數、不寫入存檔。
- **人物立繪**：全部由 `js/ui/portrait-kit.js` 依規格組成（膚色、髮型、服裝、道具），局本部人物的規格在 `js/ui/portraits-cast.js`、名稱與配色在 `js/ui/portraits-hq.js`，各分隊幹部在 `js/ui/portraits-station.js`（長相由分隊名稱決定），案件到場單位（T-CERT、警察與特勤、防爆、毒化災、CIT）在 `js/ui/portraits-scene.js`，國軍在 `js/ui/portraits-army.js`（步兵與後備各一套：救災、面具、警戒哨、演練對抗）。加新人物只加規格，不要另外手畫一套臉。分隊頁面的值班幹部依序是分隊長或小隊長、資深隊員、役男、從缺（`stnLeadNow`）。
- **裝備捐贈**：種類、用途說明、各車種用到的機會寫在 `js/sim/donate-gear.js` 的 `DON_GEAR`；選車清單依 `donGearRank`（出勤次數與轄區案件）排序，畫面在 `js/ui/hq-donate-gear.js`。
- **依編號查找**：案件用 `findInc(id)`、車輛用 `findUnit(id)`（`js/world/world-units.js`）。
- **評鑑**：只能用 `js/sim/rating.js` 的 `repGain(base, why, inc)`（加分，邊際遞減）、`repLose(n, why, inc)`、`repAdd(d, why, inc)` 增減，不要直接改 `S.rep`。原因會彙整進局長日報；跟案件有關的要帶 `inc`，訓練案才不會計入（戰術現場的 `hazRel` 也一樣）。`tests/interact/13-rep.js` 會檢查。
- **戰術鏡頭**：`js/tac/ui/tac-cam.js`。地圖尺寸在開啟案件時固定，拉動看板只改變看得到的範圍，不重算平面圖。
- **戶外走路與離場**：`js/tac/people/tac-outwalk.js`。露天現場從離自己車最近的一側出來（`tacOutExit`），屋外換邊沿現場外圍走（`tacPerim`），畫面位置由 `tacSquadGlide` 限制速度，不會滑過現場。醫院推床的進度用 `js/ui/hosp-ward.js` 的 `hospPace` 逐格累加，不可以用「經過時間 ÷ 目前倍率」回推，倍率一抖人就會來回跳。
- **現場車輛面板**：`js/tac/ui/tac-fleet-ui.js`（畫面與入口按鈕）、`js/tac/ui/tac-reinf-ui.js`（途中車輛與呼叫支援）、`js/tac/vehicles/tac-fleet.js`（提前離場）。離場命令是小組的 `q.lv`：先撤出、走回車旁，`tacFleetStep` 再讓車開走；`tacFleetNo` 是不能離場的原因，`tacFleetWarn` 是要再按一次確認的後果。
- **戰術畫面的按鈕**：同一個功能在同一個畫面只放一顆。常用入口（現場車輛、水源、道路）在 `tacQuickHTML`／`tacQuickDock`，設定類在上方列（手機在「工具」）。按鈕沒有作用時不要顯示或寫明原因；按下去的結果寫進 `msg`，由 `tacMsgShow` 顯示在平面圖上，快速戰術只顯示玩家操作帶出來的訊息。
- **側欄的「下一步」與「待救的人」**：結案條件每一項在 `tacCloseItems` 帶一句 `how`，側欄顯示第一個沒完成的；待救名單在 `js/tac/command/tac-focus.js`，只列玩家已經知道的（窗邊呼救、已搜到、民眾指稱），還沒找到的不可以列。`how` 的文字集中在 `js/tac/command/tac-next-step.js` 與 `tac-next-scene.js`，規則有四條：已經有人在做就說誰在做，不再叫玩家派；車已在路上就說在路上；現場沒有人做得到就說原因或該叫哪種車；提到的「指令名」一定要和指令列的按鈕同名，而且當下按得到。新增案類後把 SOP 關掉，只照「下一步」打一次，走不下去就是少了一句。等車時用 `tacCarEta` 寫出還要多久到；有人閒著、還有房間沒人看時由 `tacHowMore` 說出可以再派誰去哪裡。懸在外牆的人只派雲梯或繩索。派不出人時按鈕改成「看原因」。「下一步」裡用「」寫到的指令名稱，指令列會標成下一步並排進手機的常用（`tacCmdHTML` 的 `named`），所以名稱要跟按鈕一致；現場換了說法的指令由 `tacAltN` 給名稱。文字要跟現場一致：手機用 `tacNextMob` 改寫位置說明，因為名單在點開後的面板裡。
- **還沒接好的消防栓**：`tacFlowShare` 只有在水源真的送得出水時才算「接消防栓」，否則照樣用車上水箱，不會變成零水壓。
- **指令分類**：`js/tac/squad/tac-order-list.js` 的 `TAC_GRP` 固定十類（水線、進入、搜索、救助、醫療、水域、排煙、雲梯、戰術、調度）；只有某些現場才有的指令登記在 `TAC_ORD_ONLY`，其餘是否顯示由 `tacCmdRel` 判斷。
- **搬運傷者與搜索**：「搬運傷者」（`fetch`）只用在已經看得到的人（`tacFetchOn`：搜到的、窗邊呼救的），到了直接帶走、不搜索；初期搜索、次級搜索用來找還沒看到的人。小組的任務仍是 `search`，只多一個 `q.fch`，所以各場景對 `search` 的限制、換瓶後接手、AI 不重複派都照舊；AI 自己仍然下 `search`。民眾只說「裡面有人」時不列搬運，免得洩漏人在不在。沒有煙也沒有氣體的現場，右鍵選單不列排煙（`TAC_MENU_VENT` 加 `tacCmdRel`）。測試 176。
- **救護待命**：`js/tac/squad/tac-ems-ready.js`，任務代號 `emsby`。救護組帶擔架與裝備在入口外等，備妥後處置較快、等車的傷患惡化較慢，也不佔用他們（`tacEmsBusy` 為否，救護車來了照樣可以裝載）；SOP 在救護組沒事做時會自動下這道指令。
- **讓車離場後不補派**：`js/sim/unit-release.js`。玩家讓走的車型記在 `inc.rel`，自動派遣、AI 與增援請求都先問 `relBlock`；玩家自己再叫同型車就解除。唯一例外是還有傷患等送醫、現場又沒有救護車（`relAmbNeed`）。
- **歷史性案件**：進場是一般戰術板，`js/tac/command/tac-sec-find.js` 管「發現第二處現場」（`inc.secFound`）；玩家宣告後 `tacHistDeclare` 才建立 `inc.hist` 與總覽，所以 `inc.hist` 存在就代表已宣告。周邊商家在 `tac-hist-shops.js`，加一種店就加一筆。
- **時間尺度**：戰術時間倍率由 `js/tac/tac-pace.js` 統一管理（`TAC.spd` 0.2＝1:2、0.3＝1:3、1＝1:10）。平時一律 1:3，車禍恢復交通時 1:5、只是在等拖吊時 1:10；擺放站點、拉水線、畫動線、開著水源部署圖或街道類案件的道路配置圖、在道路現場拖曳車輛這類「想的時候」暫時降到 1:2，結束後換回去；要新增一種「正在擺放」的狀態就在 `tacPaceHold` 加一條判斷，不要各自改 `TAC.spd`。
- **車禍的移車與車道**：道路模型在 `js/tac/road/tac-road.js`（`B.traf.rd`），移走事故車、確認路肩、開放車道與「交通恢復」階段在 `js/tac/road/tac-road-rec.js` 與 `tac-road-reopen.js`，畫面在 `tac-road-rec-ui.js`。每台事故車的狀態在 `rd.wx`（`tacRdWx`，舊存檔會當場補建），`rd.wk` 只留還有事故車的車道，**可能是空的**。能不能移、能不能開一律問 `tacRrWhy`、`tacRrLaneWhy`（空字串才可以），不要另外判斷，畫面上顯示的原因也用同一句。救援完成後由 `tacRecWait` 擋住結案：快速戰術直接進入恢復階段，生涯模式先問（預設交給警方），沒有人親自指揮時照舊結案。車流方向固定用 `TAC_RD_UP`（靠右行駛），車道名稱用 `tacRdLaneN`。指揮車輛換位置與拖吊車就位都要時間：`js/tac/road/tac-road-move.js` 的 `tacRdMoveT` 是唯一的算法，依距離、倒車、跨車道、角度、大型車與路上擋著的車計算，並回傳原因，拖曳預估與實際執行都用它。約四分之一的車禍拖吊車會比消防車先到（`rd.early`），這是正常現象，不要當成錯誤修掉。
- **哪些案件用得到水**：一律問 `incWet(inc)`（`js/sim/unit-water.js`），不要直接看 `KIND[inc.k].w`；車禍之類原本不用水的案件一旦起火，`tacWetStep` 會設 `inc.wet` 並開始接水源。水線明細在水源部署圖右側，側欄只有不能開圖的案件才有「水線」分頁。
- **瞄子有沒有水**：射水的效果（降溫、滅火、冷卻、殘火灌水）一律先問 `tacWetOn(B, q)`（`js/tac/squad/tac-water-lines.js`），不要只看 `q.line && q.pf > 0`：供水中斷時水線還接著、水壓也還在，但沒有水出來。爆管後實際出水的線數問 `flowLines(inc)`。回歸測試在 `tests/regress/fire.js`。
- **缺水與現場水庫車**：`stepWater` 把拿得到的水占需要的比例記在 `inc.wr`，滅火效果照比例算；不到 `WAT_MIN` 才當作斷水。`inc.dry` 只代表水箱見底，要判斷「完全沒水」用 `inc.dry && !inc.wr`。接消防栓的現場，水庫車的水由 `tankerGive` 從自己的水箱扣，用完由 `tankerRefill` 派去補水再回來；編在供水線上的水庫車不離開。
- **滅火劑與用水量**：`js/sim/water-agent.js`。用水量一律問 `wagUse(inc, 線數)`（含分水器與 CAFS 省水），不要自己乘 `LPS`；燒的是不是油料問 `wagLiquid`、是不是鋰電池問 `wagLi`。本案的泡沫策略放在水源部署圖右側（`js/tac/ui/tac-foam-panel.js`），作戰規則只留全域預設。瞄子開多大問 `wagOpen(q, B)`，整場實際開著的比例存在 `inc.duty`（`wagUse` 已經乘進去）；新增一種平常關著瞄子的任務時加進 `WAG_OPEN`。
- **後勤專款與耗材**：`js/sim/logistics.js` 管專款、庫存與每日補貨，`logistics-use.js` 管哪裡用掉，`foam-stock.js` 管泡沫原液，畫面在 `js/ui/hq-logistics.js`。用掉耗材一律呼叫 `lgTake(種類, 萬元)`，不要直接改 `S.lg.st`，也不要再扣局庫；`lgTake` 會在庫存用完時臨時採購並記帳。現在打的是哪一類泡沫問 `foamKindOf`（小組）或 `foamOfUnit`（戰略地圖上的車），B 類還剩多少問 `foamLeft`。訓練、外縣市與義消的車不算我們的帳。
- **泡沫痕跡**：每個空間的 `fmA`（CAFS）、`fmB`（B 類泡沫毯）由 `js/tac/fire/tac-foam-mark.js` 每步更新、會存檔；`js/tac/draw/tac-draw-foam.js` 只負責畫（`fmAg`、`fmBg` 記各是怎麼發泡的：0 一般 CAFS、1 高倍率 CAFS、2 一般瞄子，見 `tacFoamGen`）。清水射流在 `js/tac/draw/tac-draw-water.js`，周界防護（鄰棟）的站位與落點在 `js/tac/draw/tac-draw-cover.js`，11／16／57／61 的車頂在 `js/tac/vehicles/tac-veh-deck-water.js`；其他車種的車頂依類別放在 `tac-veh-deck-aerial／rescue／ems／command.js`，對照表是 `TAC_VEH_DECK`。同車種的外觀差分由 `tacVehLook`（警車 `tacPolLook`）從編號算出，不存檔、不用 `rng()`。戰略地圖上的泡沫顏色在 `js/render/scene-water.js` 的 `WCOL`。
- **大型場所的火**：廠房、倉庫、堆置場一格比住宅房間大，壓制與殘火處理時間依 `tacSpan(B)` 拉長（`js/tac/squad/tac-squad-in-fire.js`）。污染區的火先問 `tacGearOK`，穿消防衣進不去的就由砲塔或過渡射水在屋外打到熄；真的射不到又設了除污站，才強攻後除污。油火由帶 B 類原液的車先打（`tacAiOil`、`tacOilFirst`），壓下來才去搜索。貨櫃、倉庫高架與回收物是 `x.deep`（深層悶燒），殘火處理要久、瞄子全開。氣瓶時間在 `TAC_AIR`，門控脈衝最多幾輪在 `TAC_DP.max`，都以現場時間換算（1 秒＝現場 10 秒）。出水口不夠時的先後在 `tacLines`：`tacStandby`（暫停射水的過渡射水）排最後，砲塔要兩線水量、不夠就等。上一層守線是 `tacAiAbove`。已知污染區（`tacHzKnown`）時，`q.pc` 不為 1（不是玩家下令）的小組不會踏進去；沒有除污站時走 `tacGrossDecon`。受理時不是火警、後來才起火的案件由 `tacWetStep` 補挑水源，要傳 `inc.bigOK`，不然大車進不去的山路會一直等水庫車。
- **國道案件**：車道上的車禍、火燒車由 `hwSpot` 放在國道格，車也只停國道格（`parkArms`），畫面用 `hwOff` 對齊平滑過的路面。`incNoHyd` 為真時沒有消防栓可接，也不能吸水，一律水庫車循環送水；隧道與加油站不算。
- **消防栓分布**：`reset()` 先用 `rng()` 撒市區、工業區與聚落的栓，再由 `js/world/hydrant-fill.js` 補郊區過渡帶（沿路約 280 公尺）與鄉間（約 420 公尺）的幹道與一般道路。補的位置只看地圖，不呼叫 `rng()`，消防栓也不寫進存檔，所以改密度（`HYD_GAP_*`）後舊存檔讀進來就會套用。田間小路、山區與農地工廠旁刻意不補。
- **改裝中心的變更**：`js/ui/garage-changes.js` 比對草稿與車上配備（`garageChanges`）；沒套用就離開、批次換成較低配備都要再按一次，只換器材位置不收費也不進廠。
- **水源部署圖**：`js/sim/water-map.js` 是資料與規則（車、水帶、護橋三種積木，`wmp*` 前綴），`js/ui/water-map*.js` 只負責畫與點。圖上每一條接得通的線就是一條供水鏈（`wsp.chains`，數量不限，`js/sim/water-multi.js`），匯進同一台車的線共用後半段；沒動到的線執行時不會斷水。沒有人配置過時，圖上顯示的是自動接好的線（`wmpMirror`，只是照抄；玩家親自看著的案件，這些水帶一樣會擋車，見 `wmpLiveOf`）。供水狀態、改接、加開、自來水公司與水線明細都在圖的右側（`js/ui/water-map-side.js`），側欄只留 `wspBriefHTML` 的摘要與開圖按鈕；訓練案不能開圖，側欄仍放整張卡。地形從案件當下的真實現場切出來，不做固定題型；水帶跨車道要鋪護橋（11 車 1 組、61 車 2 組，一組護一個車道），硬管／移動式幫浦可在河川取水，但返隊要洗消水箱、對車況不利。消防栓的狀況（故障、壓力不足、被車擋住要等警察移車、地下式埋住）與進水方式（一般水帶自然進水、硬管加壓抽水）在 `js/sim/water-hydrant.js`；護橋在 `js/sim/water-ramp.js`，`wmpCrossings` 算出水帶在哪裡橫越車道、哪些車會經過，護橋只能蓋在那些地方。圖示與圖上標示在 `js/ui/water-map-mark.js`；走線資料照格子記，畫的時候由 `js/ui/water-map-bend.js` 順著道路曲線（`turnAt`）換算，圖上的位置一律用 `wmAt`／`wmBend`，不要直接用 `wmpAt`；供水線有沒有接到攻擊車在 `js/ui/water-map-atk.js`（`wmAtkState`）。車放到水帶上由 `wmpSplice` 切成兩段接成中繼；`wmpUndo` 只取消圖上的改動，不動現場；護橋跟著現場的水帶，執行後才由 `wmpRampKeep` 收回。會拆掉指揮官配置的按鈕先經 `wmAsk` 說明斷水再確定。執行前的水量與斷水預估由 `js/sim/water-preview.js` 的 `wmpPreview` 在複本上跑一次 `wmpApply` 得出，算完全部還原。圖上這條線算多長用 `wmpFit`（跟自動接水的行車距離對齊，接得一樣水量就一樣）；供水車離開現場由 `wmpLose`（指揮官的配置）與 `wmpTaken`（自動，借調時）斷線並重新接水，不在線上的車離場由 `wmpGone` 收掉。能當中繼的車數用 `wspPumpN`（不含水庫車），不要用 `pumpsOn`。畫面上的送水量一律用 `inflowOf`。圖上只放現在幫得上忙的按鈕，水夠用時其他做法收在「更多做法」。大轉小是攻擊水線那一端的事，不在圖上：規則在 `js/sim/water-wye.js`（接好後多一條水線，每台幫浦車 2 條之外再 +1；分出來的兩條合計用 1.2 條的水、水壓各八成），按鈕在戰術側欄的概況與案件面板的水情；用水量一律用 `wyeLoad(inc, 線數) * LPS`。這裡一律不呼叫 `rng()`（用 `wspRnd`／`wspNext`）。換位置的時間由 `js/sim/water-drive.js` 的 `wmpMoveT` 計算，車輛在 `u.wd` 期間真的在路上走，戰略地圖畫的是同一個位置，停好才接得上水；中繼車沿著自己的水帶移動用 `wmpSlide` 重新分段，水帶不斷開。教學在 `js/ui/water-map-guide.js`（`WMG_STEP` 一筆一步），用 `S.side = 'water'` 的練習場，`W.wait` 讓練習場不自動接水。
- **借調與人情債**：跨縣市借車走 `js/sim/mutual*.js` 與 `js/sim/borrow.js`，自家的車後果是「空、累」（某區空了、某些人累了），不扣錢。鄰縣用人情換（`js/sim/mutual-favor.js`，`S.maCredit`）：支援外縣市一次 +1，開口一次 -1，沒有人情才扣評鑑；同一案向同一縣市只算一次（`inc.maAsk`），不記欠了哪一種車幾台。
- **外縣市來請求支援**：類型、平常的權重、要的車與支援期間的回報都在 `js/data/mutual-types.js` 的 `MR_TYPE`，加一種就加一筆；要的車先確認開局車隊有（越野警備車只有 1 台）。抽選在 `js/sim/mutual-pick.js`：`aft` 是本市剛經歷過某種災害後（一般 2 天、重大 4 天）的權重倍數，颱風、豪雨、地震結算後約一分鐘就會來一件；本市受災期間暫停。核電廠警戒固定佔 1%（`MR_NUKE_P`），虛構情境，**永遠沒有外洩、沒有傷亡**，進度記在 `S.mrNk`，沒做完就讀檔會重新收到；平安返隊才解鎖「不好也不壞」。測試 173。
- **救護編組**：所有戰術案件的 91／95 都下車編組（`js/tac/squad/tac-ems.js` 的 `tacEmsKind`），新增戰術案類不必登記。兩人拆開在 `js/tac/squad/tac-ems-mate.js`（`q.mate`；精神急症另有 `tac-psych-mate.js`）；要加一種「另一個人能做的事」就在 `tacEmsMateJobs` 與 `tacEmsMateWork` 各加一段。算現場還有幾人用 `tacSqCarry(q)`，才會包含另一個人帶著的；判斷消防人力用 `tacCombatN(B)`，不含救護組。
- **會變化的病人**：病因表在 `js/sim/patient-cause.js`（病因→身體狀態→生命徵象），模型在 `js/sim/patient-model.js`：`ptmTick` 每幀推進、`ptmMeasure` 產生當下的生命徵象、惡化到心跳停止時接上既有 OHCA 模型。個體差異用 `hsh(id, 53)`，這兩個檔都不呼叫 `rng()`。
- **歷史性案件的重量**：宣告門檻在 `js/tac/command/tac-sec-find.js`（`HIST_MIN_VIC`，規模不夠的小案不給宣告）；結案等級由 `js/tac/command/tac-grade.js` 的 `tacGrade` 計算，罹難比例會壓等級；總指揮調度分（`sc.hist`）不送底分，智慧配置代勞的動線記 `H.routes.auto`，只給穩妥解的分數。
- **室內小組任務**：`js/tac/squad/tac-squad-in.js` 的 `TAC_IN_TASK` 依任務代號對應處理函式，實作分在 `-fire`、`-vent`、`-door`、`-search`；新增任務加一個函式並登記到表裡。
- **對話泡泡的記憶**：分隊跑過的案件記在 `js/ui/talk-recent.js`（只在記憶體，不進存檔），台詞在 `talk-lines-recent.js`；`talkNow` 的 `hot` 是剛發生的話題，講過的話共用 5 分鐘冷卻（`TALK_COOL`）。現場的事件記憶、戶外過濾與一問一答在 `js/tac/squad/tac-say-reply.js`。貓狗此刻在做什麼在 `js/ui/stn-pet-acts.js`。這些都不能用 `rng()` 或改 `S`。
- **分隊內部的底圖**：地板、牆、門窗、樓梯、車庫地坪與不會動的傢俱由 `js/ui/stn-shell.js` 的 `stnBase` 存成一張圖，影響擺設的狀態（時段、士氣、裝備等）放在它的鍵裡，沒變就不重畫。各房間擺什麼登記在 `STN_STILL`：一樓 `stn-fit.js`、二三樓與床 `stn-fit-upper.js`、四樓 `stn-fit-top.js`（代號由 `stnTopKey` 決定，地板在 `STN_TOP_FLOOR`）；傢俱用 `StnKit`，`put` 直接沿用戰術圖的 `FN_ART`。會動的部分（螢幕、爐火、跑帶、人）留在 `stn-rooms*.js`、`stn-top-floor.js`、`stn-facilities-draw.js`。改座位（`stn-layout.js`）時要一起改傢俱位置。各分隊的地板、牆、沙發與寢具顏色由分隊編號決定，不用亂數。測試 560。
- **救護器材對症**：器材對處置速度、評核與戰術惡化的影響全部寫在 `js/sim/ems-gear.js` 的 `EMS_GEAR_RULES`（器材格 × 病情標籤 → 加減），改裝說明與案件面板由同一張表產生；不要在器材資料另外寫速度倍率，也不要用案件代號猜病情。
- **醫囑節點與單項用藥分開**：節點（`EMS_PROTO_TREE`）是核定與收費單位；一個節點可用 `parts` 包含多項用藥，適應症、禁忌與失誤風險一律以單項代號登記。查單項用 `emsProtoIdx().list`，`emsProtoHas(id)` 兩種代號都收。改節點代號時在 `EMS_PROTO_OLD_ID` 補舊代號，舊存檔才對得到。
- **能重算的不存檔**：車輛性能 `vstats` 由 `cfg` 推導，存檔時略過（`SAVE_U_SKIP`），讀檔時重算。
- **此刻說得通才說**：報案內容、對話泡泡、新聞與貼文都經過 `src/core/say-when.ts` 的時段與天氣規則；新文字若提到「現在」的線索（午餐、放學、下雨），在規則表補一條即可，不必在各處寫判斷。
- **分頭作業**：畫面與可派的工作都在 `js/tac/squad/tac-duo.js`（`tacDuoJobs` 列工作、`tacDuoWhy` 說明為什麼不能、按鈕屬性 `data-tduo`）；側欄卡片、已選欄、右鍵選單、手機警示列與平面圖標籤共用同一份清單，新增工作只改這裡。
- **水霧與水柱**：`js/tac/squad/tac-nozzle.js`。沒指定時依現場自動選，帶電目標只能用水霧。
- **水損與泡沫覆蓋的深淺**：`js/tac/fire/tac-water-loss.js` 依射水、出泡累積的秒數分級（`TAC_WL_T`、`TAC_FL_T`），`tac-draw-water-loss.js` 用和炭化相同的方式畫。只影響外觀與結案說明，不影響滅火。
- **先救看得到的人**：窗邊呼救（`tacWinCall`）排在搜空房間前面；沒有空的小組時 `tacAiCallFirst` 會抽一組過去，玩家親自指揮的不動。
- **人和水帶走門口**：畫面位置與水帶、路線一律經過 `tacDoorway`／`tacDoorLine`（`tac-draw-char.js`），不要直接連兩個房間的中心。
- **人力支援派什麼車**：只缺搬運人手時先派幫浦車、警備車，指揮車與搜救車最後才派（`dispatch-send.js` 的 `HAND_LAST`）。
- **通報斷電**：一律呼叫 `js/sim/power-cut.js` 的 `powCall(inc, 句首)`；找電力公司、捷運行控中心、鐵路調度中心或廠方由 `powWho` 決定，等待時間寫在 `POW_WHO`。
- **化災車先派**：同分隊的幫浦車先出動，化災車就沒有人開，所以 `auto` 與火警編組（`sendHaz`）都先派化災車。危害 3 級又還有人在裡面時，SOP 會讓一組先換 B 級做快速救援（`tacSnDress`）。
- **隧道**：`world/tunnels.js` 在設施定位後，把山區幹道的幾段標成隧道（`TUNNELS`、`MTNS`），不改道路、不用亂數，所以舊存檔重建的地圖也有。`tunnel` 案類一律走 `tunSpawn`：災點是洞口內第一格，車停洞口外（`parkArms` 不停進隧道），`tunShut` 讓救災車不能穿過火場到另一頭。`nbRoad` 與 `SPAWNC` 不認山區隧道格，其他案件不會從隧道裡進場。地面層要略過看不到的路面時用 `inTunnel(k)`。
- **地圖收尾**：建城後由 `world-tidy.js` 整理道路（消掉實心路塊、短截斷頭），`map-relief.js` 算山體陰影、`map-houses.js` 畫各倍率的房屋。改動地形或道路時跑 `tests/interact/45-map-shape.js`。
- **存檔遷移**：`SAVE_VER` 每次變更結構時遞增，`saveMigrate()` 把舊存檔轉成新格式（例：v2 插入港務分隊時，舊存檔的分隊索引、人事與訓練管線自動位移）。
- **同時開兩個分頁**：`js/sim/save-tabs.js` 記得每格存檔最後由這個分頁碰過的樣子，自動存檔前發現被別的分頁存過，就改存到空格，四格都滿則暫停並提醒。`js/ui/tab-sync.js` 收別的分頁的消息。成就、訓練過關、快速戰術成績這類寫進 localStorage 的累計紀錄，要在這裡合併，否則後寫的會蓋掉先寫的。
- **存檔內容檢查**：存檔可能是別人給的檔案，`saveCheck` 先用 `js/sim/save-guard.js` 整理再遷移：文字裡的 HTML 符號換成全形、檢查必要欄位的型別。所以寫進 `S` 的文字不要含 HTML，新增必要欄位時在 `saveShapeOk` 補檢查；套用途中出錯會回到讀取前的進度。
- **內容安全政策（CSP）**：寫在 `index.html` 的 meta，只執行遊戲自己的程式。畫面的 HTML 不能用 `onclick=` 之類的行內事件（用 `data-*`），要連新的外部網站得先加進政策；改了 `index.html` 的內嵌腳本，`npm run bundle` 會停下來並印出要換上的 sha256。

### 指令

```bash
npm run bundle              # 打包（開發版）
npm run bundle:prod         # 打包（壓縮版）
npm run build:web           # 網頁發布包：build/web/（GitHub Pages）與 build/hcfb-web.zip（itch.io）
npm run build               # 打包＋語法＋manifest／rng 檢查＋ESLint＋型別＋Prettier
npm run format              # Prettier 格式化

npm run test:interact       # 核心互動與整合測試（各檔同時執行；只跑部分：node tests/interact.js 34 35；分片：SHARD=1/3）
npm run test:fast           # 快速回歸（load / web / det / map / dispatch / rules / school / sday / haz / save …）
npm run test:tac            # 73 種戰術情境 AI 通關
npm run test:soak           # 長時間多種子壓力測試
npm run test:play           # 試玩檢查：全部案類自動跑到結案
npm run test:phone          # 手機實際點一遍；BROWSER=webkit node tests/regress.js phone 改用 Safari 的核心（CI 會跑）
npm run test:chaos          # 試玩檢查：戰術案類隨機亂下令、亂按，之後仍要能結案
npm run test:click          # 試玩檢查：管理頁面亂點
npm test                    # build + interact + fast + tac
```

試玩檢查（`tests/regress/play.js`）抓試玩才會發現的問題：程式錯誤、無法結案、結案後車輛沒歸隊、同一句話洗版、文字出現 `undefined` 或 `NaN`、數值變成 `NaN`。失敗時會印出重現指令，例如 `SEED=1 KINDS=fact node tests/regress.js chaos`。平常改完只要跑相關案類（`KINDS=mfire,chem`）；要找新問題就換種子（`SEED=3`），全部跑可以分份（`SHARD=1/4`）。會一再發生的事，回報要用 `tacSayGap` 隔一段時間才說。

> 改動會影響模擬結果的邏輯時，用 `UPDATE_GOLDEN=1 node tests/regress.js det` 更新 `tests/golden.json`。

## 每日收支怎麼調

一個施政年度是 15 天，直轄市消防局一年歲出約 30 億，開局 16 個分隊約占全市的三分之一。扣掉市府直接支付的本薪後（估約七成，未查證實際比例），換算每天約 2,000 萬出頭，撥款以這個大小為準。

- **撥款**＝經常門＋政策預算。經常門（`ECON.recur`、`recurSt`、`recurYr`）固定撥付；政策預算乘上評鑑、議會、民力與年度考核的倍率。`recurSt` 只補新分隊的業務費；調到 60 時只蓋分隊的玩法會滾雪球（60 天多 11 隊），量數值時要跑一次這種玩法。
- **每天必付**：分隊業務費（`opsSt`、`opsVeh`、`opsStaff`）、超勤費（`HR_OT_DAYS`）、例行保養、廳舍、人事負擔、本俸調高、健康措施。`econFree()` 算出撥款扣掉這些還剩多少，會計室列在最上面。
- **大修**另列科目；車況 45 的車修一次約為車價的一成（`FLEET_OVH_BASE`、`FLEET_OVH_PER`）。
- **調整時的標準**：認真玩 60 天，每天可自由運用約 400～1,000 萬，60 天大約蓋 2～4 個分隊、買 6～9 輛車與 4～7 項裝備；評鑑很低或花錢很兇也不會破產，但會常常要等錢。

量平衡時要用會花錢的玩法（受訓、買車、受贈車補貼、升級、增聘、蓋分隊、親自指揮），至少跑 60 天、三張地圖。完全不花錢的玩法會看不出後期的大修與人事負擔。

## 演唱會怎麼調

- 資料在 `js/data/shows.js`：`SHOW_LV` 三個等級（觀眾數、公告天數、案件數、推擠與維安事件機率、協力金、回堵程度）、`SHOW_PREP` 事前準備、`SHOW_CASES` 各時段案件、`SHOW_SEC` 維安事件。演出者都是虛構的。
- 排程與結算在 `js/sim/show.js`，狀態存在 `S.show`（下一場 `next`、最近結果 `log`；當天多一個 `live`）。場次、案件與時刻都用雜湊決定，不取用模擬亂數，同一種子結果相同。
- 一天的流程：14:00 進場、17:00 煙火駐點的公務、19:00 演出、22:00 散場、24:00 結束，所有案件處理完才結算。遇到颱風等災害延後兩天，演出途中發生災害就提前散場。
- 場館周邊的回堵由 `showJams()` 提供，路況引擎每次重算時取用（回堵種類 `event`）。
- 「演唱會觀眾不適」與煙火駐點只會跟著場次出現，不會隨機進線。
- 操作畫面在 `js/ui/show-view.js`（災害管理科「大型活動」與場館面板共用），地圖畫面在 `js/render/map-show.js`。

## 勤休、隊員健康與本俸怎麼調

輪休與勤中作息合成一份四選一（`js/sim/hr-plan.js` 的 `HR_PLAN`），舊存檔的 `rot`、`rest` 在 `hrPlanEnsure()` 轉換。這幾個模組都不呼叫 `rng()`。

| 方案 | 每週勤務 | 健康（平常） | 超勤 | 議會觀感 | 門檻（現員 ÷ 座位需求編制） |
| --- | --- | --- | --- | --- | --- |
| 勤一休一 20/4 | 70 | 60 | 100% | 0 | 無 |
| 勤一休一 16/8 | 56 | 75 | 53% | +5.6 | 無 |
| 合併輪休減班 | 61 | 70 | 100% | +3.7 | 95% |
| 勤一休二 | 47 | 85 | 22% | +9.3 | 150% |

- **健康**（`hr-health.js`）：100 扣掉工時、搶救負荷、缺員、停休，加上健康措施，每天往目標移動 15%。搶救負荷在結案時累積（`hrLoadOnClose`），`HR_LOAD_NORM` 是平常每位在隊人員的負荷量；改案件量時要重新量一次，60 天平均的扣分約 6～8。
- **收入**（`hrPayMor`）：時數減少先是資淺隊員（四成）不滿，每週少 15 小時以上資深隊員也不滿；上了班沒領到是全體不滿。本俸每 1% 抵 1 小時。
- **門檻**依車輛座位計算（`hrSeatNeed`），不看玩家調低的目標編制。`H.wide` 是全局增員提案，仍走議會審議。
- **搬運設備普及度**（`hr-lift.js` 的 `HR_LIFT`）：電動擔架、舉升器、爬梯機依全市救護車的配備比例線性加健康，全部裝齊 +4；搬運腰傷看出勤那輛車的配備。
- **健康措施**（`hr-measures.js` 的 `HR_CARE`）：每日付費的寫 `day`，會自動扣款與停辦；效果寫在對應的函式。
- **輿情**先看原因再選台詞：`js/sim/hr-voice.js` 的 `hrVoice()` 說明現況，貼文與新聞在 `src/opinion/duty.ts`，信件用條件 `on: (x) => x.hr…`。
