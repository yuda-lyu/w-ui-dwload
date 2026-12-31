# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

R1–R12 於 2026-12-29 建立(晚於 1.0.101).測試以案號起首命名(例如 `R6-5 截圖失敗…`),案號之前半即本檔條號.

**盤點之讀法**:各條之樣式為正則,對 `src/WUiDwload.mjs` 逐行搜尋,**不計註解行**(JSDoc 之 `*` 起首行與 `//` 起首行);所記數目為命中之行數.其中 R2、R3、R6 之站點數另由 `test/unit-source.test.mjs` 釘住,改動站點時須同時改本檔與該測試.

## 軸

| 軸 | 成員 | 來源 |
|---|---|---|
| 對外函數 | `downloadPic`、`downloadLtdt`、`downloadFile` | `src/WUiDwload.mjs` 回傳物件 |
| 使用端函數 | `updateLoading`、`alert`、`downloadFileById`(掛於 `vo`);`setProg`(由呼叫端傳入) | 同上 |
| 失敗點 | 輸入檢查、取檔函數拋錯或拒絕、截圖失敗、轉表失敗、寫檔器回報失敗、開分頁被攔 | 各函數之 `core` |
| 下載方式 | stream(取檔函數自行觸發下載)/ 由本套件存檔 / 存檔後另開分頁 | `useDownloadStream`、`useDownloadBrowserView` |
| 使用方式 | 瀏覽器 `<script>` 載 UMD(全域 `window['w-ui-dwload']`)/ 打包工具引用套件名或 `src` | README、`package.json` |

## 單一擁有者

| 事項 | 擁有者 |
|---|---|
| 執行流程(loading、延遲、失敗提示、結束進度) | `runCore`(R1、R5) |
| 選項讀取 | wsemi `getOptReader`(R2) |
| 自 `vo` 取得函數與決定 `this` | `getVoFun`(R3) |
| 呼叫 `updateLoading`、`alert`、`setProg` | `genCallers`(R4) |
| 元素行內樣式之改寫與還原 | `pinBackground`、`releaseBackground`(R6) |
| 圖名與表名 | `getName`(R7) |
| 顯示錯誤訊息 | `showLog`(顯示本身失敗亦不影響流程) |

## R1 三個下載函數不會 reject

- **規則**:回傳之 Promise 於執行結束時 resolve,任何輸入、任何使用端函數之拋錯或拒絕,皆不得使其 reject,亦不得成為未處理之拒絕.會失敗之步驟一律寫於 `core` 內,由 `runCore` 接住,顯示訊息並提示失敗.
- **盤點**:`runCore\(` 4(定義 1、三個下載函數各 1);`Promise\.reject\(` 14,皆在三個 `core` 內;`await delay\(` 1.
- **`core` 之外只准**:讀選項、`readAtCall`(讀取拋錯者記下,由 `core` 視為失敗)、`callers.*`、`readKey`(讀取拋錯視為沒有該欄位)、不會拋錯之判斷.
- **測試**:`unit-callbacks` R1-1～R1-3.

## R2 設定物件於入口一次讀畢

- **規則**:四個入口(建立實例與三個下載函數)各以 `getOptReader` 讀取,列出該入口宣告之全部鍵;其後不得再讀設定物件.無效值改用預設,`opt.debug` 為 `true` 時提示無效值與未宣告之鍵.
- **判準**:
  - `browserViewTypes`:陣列即採其內容之副本;空陣列代表全部不開分頁;非字串或空字串之項只略過該項並提示;非陣列用預設清單.
  - `scale`:大於 0 之有限數(收數字字串),否則 3.
  - `timeDelay`:0 至 2147483647 之整數(收數字字串),否則 500;三個下載函數相同.
  - `useUpdateLoading`:`downloadPic`、`downloadLtdt` 預設 `true`,`downloadFile` 預設 `false`(進度由 `setProg` 呈現).
  - 布林選項只認布林值,字串選項只認非空字串.
- **盤點**:`getOptReader\(` 4;`rdStr\(` 18(文字與鍵值選項各 1);`\bget\(opt\b` 0.
- **新增選項時**:同時加入 `keysMain`／`keysPic`／`keysLtdt`／`keysFile`、該函數之 JSDoc(R11-1 比對兩者)與 `unit-options` 之案.
- **測試**:`unit-options` R2-1～R2-15;`unit-source` R2-16.

## R3 使用端函數於使用當下取得,以持有者為 `this`

- **規則**:不於建立實例時快取函數,故建立後才掛載或換新者有效.直接掛於 `vo` 者 `this` 為 `vo`(含繼承之方法、名稱含點號者);鍵為路徑(例如 `$ui.updateLoading`)者 `this` 為其上一層物件.
- **盤點**:`getVoFun\(` 4(定義、`updateLoading`、`alert`、取檔函數);`\bget\(vo,` 2(皆在 `getVoFun` 內).
- **測試**:`unit-callbacks` R3-1～R3-3、R3-5;`unit-source` R3-4.

## R4 使用端函數各自隔離

- **規則**:`updateLoading`、`alert`、`setProg` 之同步拋錯與非同步拒絕,只以 `console.log` 顯示,同一次下載每種只顯示一次,互不遮蔽,也不影響下載;成功提示失敗時不得變成下載失敗之提示.三者一律經 `callers` 呼叫.
- **刻意不套**:`downloadFileById` 之失敗即下載失敗,走 R1.
- **盤點**:`callers\.\w+\(` 8;`\b(updateLoading|alert|setProg)\(` 8,與前者為同一批行.
- **測試**:`unit-callbacks` R4-1～R4-5.

## R5 loading 以實例計數,`setProg(0)` 於入口即發

- **規則**:同一實例並行之下載,第一個開始才呼叫 `updateLoading(true)`,最後一個結束才呼叫 `updateLoading(false)`;未使用 loading 之下載不計入,不同實例各自計數.`setProg` 屬各次呼叫,不合併.
- **次序**(`downloadFile`):`setProg(0)` → 開始提示 → loading 與延遲 → 取檔 → 存檔 → 開分頁 → 結果提示 → `setProg(null)` → loading 結束.
- **理由**:取檔有時間差,`setProg(0)` 晚發則使用者可重複點擊.
- **盤點**:`nLoading` 5(宣告 1,`runCore` 內增、減、判斷各處 4).
- **測試**:`unit-callbacks` R5-1～R5-3.

## R6 `downloadPic` 之背景

- **規則**:
  1. 只有元素自身沒有背景(計算後之背景色全透明,且無背景圖)才補白;有背景色、漸層、背景圖或半透明者依畫面輸出.
  2. 有背景者於截圖期間固定為計算後之背景:截圖用之複本不在原位置,只靠祖先選取而來之樣式會失效.
  3. 不論成敗皆還原(`try…finally`),連同優先度與 `var()` 簡寫;原本沒有 `style` 屬性者還原為沒有,原本為空者保留.
  4. 同一元素並行截圖(含不同實例)以元素為鍵計數,只記一次原值,由最後一個還原.
  5. 截圖期間行內樣式另被改寫者,保留其改寫;背景屬性亦被改寫者以新值為準.
- **盤點**:`\.(setProperty|removeProperty|removeAttribute)\(|\.cssText = |\.style\.\w+ = ` 5(`pinBackground` 1、`releaseBackground` 4);`\bdomConvertToPic\(` 1;`convertPic\(` 2(定義與使用).
- **測試**:`unit-downloadPic` R6-1～R6-9;`unit-source` R6-10;真瀏覽器取像素 `e2e-download` R6-11、R6-12.
- **已知限制**:截圖期間元素之行內背景會短暫改變(無背景者畫面上可見白底).依祖先選取之其他樣式(非背景)於截圖仍會失效,屬截圖函數之限制.`scale` 小於 1 者以 1 倍輸出.

## R7 圖名與表名

- **規則**:字串照用;元素取其文字;`undefined`、`null`、空字串與只有空白者用 `opt.defName`;非元素亦非字串者提示失敗.檔名內不可用之字元由瀏覽器於存檔時替換,本套件不處理.
- **讀取時機**:兩者皆於呼叫當下讀取(`readAtCall`),`timeDelay` 期間改動元素文字不影響檔名;讀取拋錯者不下載並提示失敗.圖片內容不在此限,於延遲之後截取.
- **盤點**:`getName\(` 3(定義、`downloadPic`、`downloadLtdt`);`readAtCall\(` 3(同左,兩個使用處皆在 `core` 之外).
- **測試**:`unit-downloadLtdt` R7-1、R7-2、R7-6;`unit-downloadPic` R7-3、R7-4、R7-7;`e2e-download` R7-5.

## R8 `downloadLtdt` 之資料

- **規則**:
  1. 任一列非物件,或全部列皆沒有欄位時,不下載並提示失敗,不得下載空白檔案.
  2. 空陣列下載只有空工作表之檔案.
  3. 列之自有欄位值為 `null` 者輸出空白;只換淺複本,不改輸入資料;巢狀之 `null` 不變.
  4. 其他型別之輸出不改,載於 README〈行為說明〉與 JSDoc.
  5. 各列(淺複本)與表名於呼叫當下讀取,`timeDelay` 期間改動不影響下載內容;讀取拋錯者視為下載失敗.
  6. 儲存格之值為物件者(`Date`、一般物件、陣列等)以 wsemi `cloneData` 複製,原始值不經複製;複製拋錯者依第 5 點視為下載失敗.
  7. 類別實例不複製(`keepInstance: true`):有私有欄位者之複本於轉為文字時拋錯,儲存格會無聲變成空白.此類值(含 `Date` 之子類別)呼叫後改動仍會影響下載內容,載於 README 與 JSDoc.
- **盤點**:`cleanNull\(` 2(定義,`downloadLtdt` 之入口);`cloneData\(` 1(在 `cleanNull` 內);`ltdtkeysheads2mat\(` 1(須取狀態,預設於失敗時回空陣列而無從分辨);`downloadExcelFileFromData\(` 1(失敗時 resolve 帶 `error` 之物件,須檢查).
- **測試**:`unit-downloadLtdt` R8-1～R8-8、R8-10～R8-12;`e2e-download` R8-9.

## R9 `downloadFile` 之檢查與提示

- **規則**:
  1. `file` 之各欄位於入口各讀一次,其後改寫不影響本次下載.
  2. 開始、成功與失敗之提示使用同一名稱:依序取 `opt.keyFileName` 所指欄位、`name`、`id` 之第一個有效者(非空字串或有限數字);皆無效者只顯示提示文字.
  3. `id` 收非空字串與有限數字(含 0),原樣交給取檔函數.
  4. 檢查次序:`id` → 取檔函數 → 取檔 →(stream 者至此結束)→ 檔名欄位 → 檔名 → 內容 → 類型(只於 `useDownloadBrowserView` 時)→ 存檔.**檢查全部先於存檔**,不得已存檔而提示失敗.
- **盤點**:`readKey\(` 4(定義 1、`file` 之欄位 1、進度訊息 2);`downloadFileFrom(B64|U8Arr)\(` 2,其後不得再有 `Promise.reject`.
- **測試**:`unit-downloadFile` R9-1～R9-10.

## R10 開分頁失敗不等於下載失敗

- **規則**:存檔後才開分頁;被瀏覽器攔截或開啟拋錯時,仍提示下載成功,另以 `textErrorBrowserView`(預設[無法開啟分頁])提示,`type` 為 `warning`.
- **盤點**:`\bbrowserView\(` 1(在 `try` 內).
- **測試**:`unit-downloadFile` R10-1～R10-3;`e2e-download` R10-4.

## R11 文件與範例

- **規則**:JSDoc 所列選項與預設值同程式宣告;可省略之參數以 `[ ]` 標示;JSDoc 之 `@example` 與 README 之 js 範例照抄即可執行並下載(須有之頁面元素寫於範例首行註解);行為改變寫入 README〈Breaking changes〉並以版號界定.
- **測試**:`unit-source` R11-1～R11-3;`e2e-download` R11-4、R11-5(由文件取出範例實跑).

## R12 瀏覽器用途與測試環境

- **規則**:
  1. 本套件於瀏覽器執行,`src` 不得引入 Node 內建模組;匯入只用 `lodash-es` 與 `wsemi/src/` 之單一函數檔.
  2. 測試之瀏覽器只經 `w-playwright`(橋接檔 `test/tools/e2eLib.mjs`),只用無頭;埠以 `reserveE2ePorts` 保留(基準埠 8380),服務只聽 `127.0.0.1`.
  3. e2e 測試所載為以現行 `src` 建置之 UMD(`test/tools/buildUmd.mjs`,於副本執行建置腳本),不是 `dist/`,故改 `src` 後不必先建置.
  4. 單元測試以替身(`test/tools/fakeBrowser.mjs`)執行;替身少了真實繪圖、存檔與彈出視窗攔截,該三項由 `e2e-download` 以真瀏覽器驗.
- **測試**:`unit-source` R12-1、R12-2.

## 破壞性變更

逐條與改寫方式見 README〈Breaking changes〉.
