import path from 'path'
import { pathToFileURL } from 'url'


/**
 * 取得測試所用之src目錄絕對路徑
 *
 * 預設為./src；驗證修前為紅時，以環境變數WUD_FDSRC指向修前副本之src目錄
 *
 * @returns {String} 回傳絕對路徑字串
 */
function fdSrcAbs() {
    let fd = process.env.WUD_FDSRC
    if (typeof fd !== 'string' || fd === '') {
        fd = './src'
    }
    return path.resolve(fd)
}


/**
 * 載入src之WUiDwload.mjs
 *
 * @returns {Promise} 回傳Promise，resolve為WUiDwload函數
 */
async function loadSrc() {
    let m = await import(pathToFileURL(path.join(fdSrcAbs(), 'WUiDwload.mjs')).href)
    return m.default
}


export {
    fdSrcAbs,
    loadSrc
}
