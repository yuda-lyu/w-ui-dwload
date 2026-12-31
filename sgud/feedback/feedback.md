# 回饋

本檔記任務中發現之自有套件、全域技能、全域設定之調整與抽提提案(只增不改;處置結果另記一列,寫明承接哪一列).回饋是紀錄與提案,實際修改走通報管道.內容以 `#N` 起首,N 遞增.

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-12-29 | 自有套件 | wsemi `domConvertToPic` | #1 提案增加背景選項(例如 `opt.background`:只在元素自身沒有背景時以該色為底),由該函數設在截圖用之複本上.現在使用端要補白只能改寫原元素之行內樣式再還原,須自行處理並行計數、優先度、`var()` 簡寫與截圖期間他人之改寫;有此選項後,本套件之 `pinBackground`、`releaseBackground` 與計數可整段移除 | 本套件 `src/WUiDwload.mjs` 之 `pinBackground`、`releaseBackground`(約 80 行)與 `unit-downloadPic` R6-1～R6-9 |
| 2026-12-29 | 自有套件 | wsemi `domConvertToPic` | #2 複本插到 `body` 最前,依祖先選取而來之樣式(例如 `.card .title { color: … }`)於截圖內失效,畫面與圖不同.本套件只就背景固定為計算後之值,文字色、邊框等仍受影響.建議評估把複本插在原元素之旁,或於說明載明此限制 | 真瀏覽器取像素:類別經祖先選取之背景色,未固定時截圖為透明,固定後與畫面相同(`e2e-download` R6-11) |
| 2026-12-29 | 自有套件 | wsemi `ltdtkeysheads2mat` | #3 預設於失敗時回空陣列,與空輸入無從分辨,使用端會據以產出空白檔案.建議於說明以顯著文字提示須給 `returnWithStateAndMsg`,並盤點其他只取回傳陣列之使用端 | 本套件 `src/WUiDwload.mjs` 之 `downloadLtdt`;修正前無效列會下載空白 `.xlsx` 而無提示 |
| 2026-12-31 | 自有套件 | wsemi `cloneData` | #4 給 `keepInstance: true` 時,`Date` 每值約 8.6 微秒,未給時約 0.6 微秒:`isBuiltin` 以逐一呼叫各種類之方法、由拋錯分辨種類,`Date` 須先經過多次拋錯.建議先以 `Object.prototype.toString` 或內部標記判出最常見之 `Date`,再走其餘種類.表格類資料每列一欄日期即受影響 | 本套件 `src/WUiDwload.mjs` 之 `cleanNull`;1 萬個 `Date` 逐值複製:給選項 86.4 毫秒,未給 6.1 毫秒(wsemi 1.9.132) |
| 2026-12-31 | 處置 | 承接 #1 | 採納,列入 wsemi 之待辦:`domConvertToPic` 增加背景選項;完成後本套件改用而移除自寫之背景處理 | 主控核對原始碼 |
| 2026-12-31 | 處置 | 承接 #2 | 採納其中之說明:列入 wsemi 之待辦,於 JSDoc 載明依祖先選取之樣式不帶入截圖;不改插入位置 | 主控核對原始碼 |
| 2026-12-31 | 處置 | 承接 #3 | 已落地:wsemi 之 `ltdtkeysheads2mat` 於 JSDoc 載明預設模式不可由回傳值判斷成敗,須辨識失敗時給 `returnWithStateAndMsg` | wsemi 1.9.132 之 JSDoc |
| 2026-12-31 | 處置 | 承接 #4 | 採納,列入 wsemi 之待辦:先以 `Object.prototype.toString` 之標籤決定最先核對之種類,再核對內部槽;結果不變,只省去多次拋錯 | 主控實測:`Date` 每值約 5 微秒,給 `keepInstance: true` 時約 11 微秒 |
