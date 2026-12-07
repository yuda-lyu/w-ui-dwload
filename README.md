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
| WUiDwload | vo, [opt], [opt.keyFunDownloadFileById], [opt.keyFunUpdateLoading], [opt.keyFunAlert], [opt.useDownloadStream], [opt.useDownloadBrowserView], [opt.browserViewTypes], [opt.textErrorDownloadImage], [opt.textErrorDownloadLtdt], [opt.textInvalidElePic], [opt.textInvalidEleName], [opt.textInvalidLtdt], [opt.textInvalidFileId], [opt.textInvalidKeyFilename], [opt.textInvalidFilename], [opt.textInvalidFileU8a], [opt.textInvalidFileType], [opt.textDownloadingFile], [opt.textDownloadFileSuccessfully], [opt.textDownloadFileFailed] | 前端UI下載套件 |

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

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-ui-dwload/w-ui-dwload.html).
