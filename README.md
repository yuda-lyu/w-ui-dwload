# w-ui-dwload
A tool of download in browser.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-ui-dwload.svg?style=flat)](https://npmjs.org/package/w-ui-dwload) 
[![license](https://img.shields.io/npm/l/w-ui-dwload.svg?style=flat)](https://npmjs.org/package/w-ui-dwload) 
[![npm download](https://img.shields.io/npm/dt/w-ui-dwload.svg)](https://npmjs.org/package/w-ui-dwload) 
[![npm download](https://img.shields.io/npm/dm/w-ui-dwload.svg)](https://npmjs.org/package/w-ui-dwload) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-ui-dwload.svg)](https://www.jsdelivr.com/package/npm/w-ui-dwload)

## 定位

於瀏覽器下載DOM圖片、Excel資料與檔案之函數

## 何時用 / 不適用

- 適用:網頁上把一段 DOM 存成圖片(`downloadPic`),或把物件陣列存成 `.xlsx`(`downloadLtdt`)
- 適用:以使用端提供的取檔函數依檔案主鍵下載檔案(`downloadFile`);預設(`useDownloadStream`)由取檔函數自行觸發下載,設為 `false` 才由本套件把回傳之內容存檔
- 不適用:Node 端下載網路檔案請用 w-dwload-file
- 不適用:Node 端把網頁或 HTML 轉 PNG 請用 w-html2png

## API 一覽

<!-- wpt:api:start -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| WUiDwload | vo, [opt], [opt.keyFunDownloadFileById], [opt.keyFunUpdateLoading], [opt.keyFunAlert], [opt.useDownloadStream], [opt.useDownloadBrowserView], [opt.browserViewTypes], [opt.textErrorDownloadImage], [opt.textErrorDownloadLtdt], [opt.textErrorBrowserView], [opt.textInvalidElePic], [opt.textInvalidEleName], [opt.textInvalidLtdt], [opt.textInvalidFunDownloadFileById], [opt.textInvalidFileId], [opt.textInvalidKeyFilename], [opt.textInvalidFilename], [opt.textInvalidFileU8a], [opt.textInvalidFileType], [opt.textDownloadingFile], [opt.textDownloadFileSuccessfully], [opt.textDownloadFileFailed], [opt.debug], [opt.funLog] | 前端UI下載套件 |

<!-- wpt:api:end -->

## Example
To view some examples for more understanding, visit examples:

> **downloadPic:** [ex-downloadPic.html](https://yuda-lyu.github.io/w-ui-dwload/examples/ex-downloadPic.html) [[source code](https://github.com/yuda-lyu/w-ui-dwload/blob/master/docs/examples/ex-downloadPic.html)]

> **downloadLtdt:** [ex-downloadLtdt.html](https://yuda-lyu.github.io/w-ui-dwload/examples/ex-downloadLtdt.html) [[source code](https://github.com/yuda-lyu/w-ui-dwload/blob/master/docs/examples/ex-downloadLtdt.html)]

> **downloadFile:** [ex-downloadFile.html](https://yuda-lyu.github.io/w-ui-dwload/examples/ex-downloadFile.html) [[source code](https://github.com/yuda-lyu/w-ui-dwload/blob/master/docs/examples/ex-downloadFile.html)]

## Installation

### Using npm(ES6 module):
```alias
npm i w-ui-dwload
```

### In a browser(UMD module):

Add script for w-ui-dwload.
```alias
<script src="https://yuda-lyu.github.io/w-ui-dwload/dist/w-ui-dwload.umd.js"></script>
```

## 用法

把物件陣列下載為 Excel(取自 `docs/examples/ex-downloadLtdt.html`,改為匯入寫法;須在瀏覽器執行):

```js
import WUiDwload from 'w-ui-dwload'

let vo = {
    updateLoading: (v) => {
        console.log('updateLoading', v)
    },
    alert: (v, t) => {
        console.log('alert', v, t)
    },
}
let wuidw = WUiDwload(vo)

let ltdt = [
    { firstName: 'John', lastName: 'Smith', sex: 'male', 'age(年齡)': 25 },
    { firstName: 'Worthly', lastName: 'Bill', sex: 'female', 'age(年齡)': 22 },
]

wuidw.downloadLtdt(ltdt, 'ltdt-name')
```

以取檔函數下載檔案,由本套件存檔(`useDownloadStream: false`):

```js
let vo = {
    downloadFileById: async (id, funProg) => {
        funProg({ prog: 100, m: 'download' }) //進度, 轉交 setProg
        return { fileName: 'a.txt', u8a: new TextEncoder().encode('abc'), type: 'text/plain' }
    },
}
let wuidw = WUiDwload(vo, { useDownloadStream: false })
wuidw.downloadFile({ id: 'id-for-file' }, (prog) => {
    console.log('prog', prog) //開始為 0, 結束為 null
})
```

## 行為說明

### 共通

- 三個下載函數回傳之 Promise 在執行結束時 resolve,不會 reject;錯誤由 `console.log` 與 `vo.alert`(有提供時)顯示。
- `vo` 內之函數於每次使用時取得,以持有該函數之物件為 `this` 呼叫;`updateLoading`、`alert`、`setProg` 可不提供,其拋錯或非同步拒絕只以 `console.log` 顯示,不影響下載。
- 同一實例有多個下載並行時,第一個開始才呼叫 `updateLoading(true)`,最後一個結束才呼叫 `updateLoading(false)`。
- 設定物件只讀一般物件之自有欄位,無效值改用預設;給 `opt.debug` 為 `true` 可提示無效值與未宣告之鍵。
- 圖名或表名於呼叫當下讀取,`timeDelay` 期間改動元素文字不影響檔名;未給、為空字串或只有空白時使用 `opt.defName`;檔名內不可用之字元(例如 `/`、`:`)由瀏覽器於存檔時替換。

### downloadPic

- 元素本身沒有背景(背景色為全透明且無背景圖)時以白色為底;有背景色、漸層或背景圖時依畫面輸出,半透明之背景輸出為半透明。
- 截圖期間會暫時改寫元素之行內背景樣式,完成或失敗後還原。

### downloadLtdt

各型別之儲存格輸出:

| 值 | 輸出 |
| --- | --- |
| 字串、有限數字 | 原值 |
| `null`、`undefined`、該列沒有此欄位 | 空白 |
| 布林值 | 文字 `true`、`false` |
| `Date` | ISO 文字(同 `toISOString()`,為 UTC 時間);要顯示本地日期者,請先自行轉為字串 |
| 物件、陣列 | JSON 文字 |
| `NaN`、`Infinity`、`-Infinity` | 同名文字 |
| 無效之 `Date`、函數 | 文字 `null` |

空陣列會下載只有空工作表之檔案;任一列非物件,或全部列皆沒有欄位時,不下載並提示失敗。

各列於呼叫當下讀取,儲存格為 `Date`、物件或陣列者取其複本,`timeDelay` 期間改動不影響下載內容。例外為類別實例(含 `Date` 之子類別):不複製,於 `timeDelay` 之後才轉為文字。

### downloadFile

- `file.id` 須為非空字串或有限數字(含 `0`),原樣交給取檔函數。
- 開始、成功與失敗之提示使用同一名稱:依序取 `file` 內 `opt.keyFileName`(預設 `fileName`)所指欄位、`file.name`、`file.id` 之第一個有效者。
- 由本套件存檔時(`useDownloadStream: false`),檔名、內容,以及 `useDownloadBrowserView: true` 時之類型,皆於存檔前檢查;任一項無效即不下載並提示失敗。
- `useDownloadBrowserView: true` 時,類型在 `browserViewTypes` 內者存檔後另於分頁開啟,`browserViewTypes: []` 代表全部不開啟;分頁被瀏覽器攔截或無法開啟時,下載仍算成功,另提示「無法開啟分頁」(`textErrorBrowserView`)。

## Breaking changes

晚於 1.0.102 之版本:

- **`downloadLtdt` 之儲存格為 `Date`、物件或陣列者,於呼叫當下取其複本**:呼叫後改動其內容,不影響下載內容。類別實例(含 `Date` 之子類別)不複製,呼叫後不可改動。儲存格之內容無法複製(例如內有讀取即拋錯之欄位)時,不下載並提示失敗;請先移除該欄位或改為文字。
- **`downloadPic` 於呼叫當下讀取圖名**:呼叫後改動元素文字,不影響檔名。需要改動後之文字者,請先改好再呼叫。

晚於 1.0.101 之版本:

- **`downloadPic` 不再把元素之背景改為白色**:原一律以白底輸出;改為只有元素本身沒有背景時補白,有背景色、漸層或背景圖者依畫面輸出。需要白底者,請先把元素之背景設為白色。
- **`downloadLtdt` 遇無效資料時不再下載空白檔案**:任一列非物件,或全部列皆沒有欄位時,原下載空白之 `.xlsx`;改為不下載並提示失敗。請先移除無效之列。
- **`downloadLtdt` 於呼叫當下讀取資料**:原於 `timeDelay` 之後才讀取各列與表名;改為呼叫當下即取各列之淺複本與表名,其後改動不影響下載內容。
- **`downloadLtdt` 之 `null` 輸出為空白**:原輸出文字 `null`。需要該文字者,請先把值改為字串 `'null'`。
- **`browserViewTypes` 給空陣列代表全部不開分頁**:原改用預設清單。要使用預設清單者,請不要給此選項。另改為採用建立當下之內容,其後改寫原陣列不再有作用,須重新建立實例。
- **`downloadFile` 於存檔前檢查類型**:`useDownloadBrowserView: true` 而取檔函數未回傳 `type` 時,原已存檔卻提示失敗;改為不存檔並提示失敗。取檔函數須回傳 `type`。
- **分頁無法開啟不再視為下載失敗**:原提示下載失敗;改為提示下載成功,並另以 `textErrorBrowserView` 提示,`vo.alert` 之第二個參數為 `{ type: 'warning' }`。`vo.alert` 有依 `type` 分別處理者,須能處理 `warning`。
- **沒有取檔函數時提示失敗**:`keyFunDownloadFileById` 所指者不是函數時,`downloadFile` 於預設之 `useDownloadStream: true` 下原不提示失敗即結束;改為提示下載失敗。
- **`downloadFile` 之提示改用同一名稱**:原開始時顯示 `file.fileName`,成功與失敗時顯示 `file.name`;改為三者皆依序取 `opt.keyFileName` 所指欄位、`file.name`、`file.id`。同時給兩個不同名稱者,成功與失敗之提示會由 `file.name` 變為 `file.fileName`。
- **`vo` 之函數改以持有該函數之物件為 `this`**:原 `this` 為 `undefined`。依賴 `this` 為 `undefined` 者須改寫。
- **`vo.updateLoading` 於並行下載時只在頭尾各呼叫一次**:原每次下載各呼叫一次 `true` 與 `false`。自行計數者須移除計數。
- **`setProg(0)` 於呼叫 `downloadFile` 當下即發**,早於開始提示與 `updateLoading(true)`:原在 `timeDelay` 之後。
- **使用端函數之錯誤不再使下載函數 reject**:`updateLoading`、`alert`、`setProg` 拋錯時,原可能使 Promise reject 或把成功誤報為失敗;改為只以 `console.log` 顯示。以 `catch` 處理者須改於該函數內處理。
- **圖名或表名為空字串、只有空白或未給時使用 `opt.defName`**:空字串與未給者原提示失敗,只有空白者原以空白為檔名。
- **`scale`、`timeDelay` 之無效值改用預設**:`scale` 須大於 0,`timeDelay` 須為 0 至 2147483647 之整數,兩者皆收數字字串;`NaN`、`Infinity`、負數等原另以 1 倍或 10 毫秒執行,改為預設之 3 與 500;數字字串原改用預設,改為採用其值。
- **設定物件只讀一般物件之自有欄位**:原亦讀類別實例與繼承之欄位;此類物件須先展開,例如 `{ ...opt }`。

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-ui-dwload/w-ui-dwload.html).
