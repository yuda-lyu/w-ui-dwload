# 狀態(現況)

本檔記當前已開發功能之最新狀態:各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本;只記現況,不寫過程(過程見 `sgud/exp/experience.md`).藍圖見 `sgud/rule/rulebook.md`.

## 最近一次驗證

- 2026-12-31 fd1939(資料列與圖名、表名於呼叫當下取得,R3、R7、R8;晚於 1.0.102):全套 101 案通過(含 `e2e-download`,無頭);新增之案對改前之 `src` 有 3 案轉紅;逐項改回 6 項皆轉紅;機械變異 33 項殺 32 項,1 項判為等價.
- 2026-12-29 ud1825(外部審查之逐條修正,R1–R12;1.0.102):全套 `npm test` 96 案全數通過;新增之案對改前之 `src` 有 64 案轉紅;有效輸入 509 案新舊對拍 0 處不同(先植入一處差異確認驗得出來);改動行之機械變異 572 項,被殺 557,其餘 15 項證為等價.

## 功能

| 功能 | 狀態 | 規則 | 測試 |
|---|---|---|---|
| 三個下載函數不會 reject | 完成 | R1 | `unit-callbacks` |
| 選項於入口一次讀畢,`opt.debug` 提示無效值與未宣告之鍵 | 完成 | R2 | `unit-options`、`unit-source` |
| 使用端函數:取得時機、`this`、隔離 | 完成 | R3、R4 | `unit-callbacks`、`unit-source` |
| loading 計數與 `setProg` 時機 | 完成 | R5 | `unit-callbacks` |
| `downloadPic`:背景依畫面輸出、補白與還原 | 完成 | R6 | `unit-downloadPic`、`e2e-download` |
| 圖名與表名(元素之文字於呼叫當下讀取) | 完成 | R7 | `unit-downloadPic`、`unit-downloadLtdt`、`e2e-download` |
| `downloadLtdt`:資料於呼叫當下取副本、無效列之處置、`null` 輸出空白 | 完成 | R8 | `unit-downloadLtdt`、`e2e-download` |
| `downloadFile`:檢查先於存檔、提示名稱 | 完成 | R9 | `unit-downloadFile`、`e2e-download` |
| 存檔後於分頁開啟 | 完成 | R10 | `unit-downloadFile`、`e2e-download` |
| 文件所載之範例可直接執行 | 完成 | R11 | `unit-source`、`e2e-download` |

## 已知限制

- 截圖期間元素之行內背景會短暫改變;截圖函數有背景選項後可免(回饋 #1).
- `downloadLtdt` 之儲存格為類別實例者(含 `Date` 之子類別)不取副本,呼叫後改動該實例仍影響輸出.
- 只靠祖先選取而來之非背景樣式(文字色、邊框等)於截圖內會失效(回饋 #2).
- 檔名內不可用之字元由瀏覽器替換,各瀏覽器之替換字元可能不同;本套件只於 Chromium 驗過.

## 待辦

- 無.
