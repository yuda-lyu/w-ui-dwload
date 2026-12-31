import get from 'lodash-es/get.js'
import isEqual from 'lodash-es/isEqual.js'
import toPath from 'lodash-es/toPath.js'
import delay from 'wsemi/src/delay.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isstr from 'wsemi/src/isstr.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import isobj from 'wsemi/src/isobj.mjs'
import isu8arr from 'wsemi/src/isu8arr.mjs'
import isEle from 'wsemi/src/isEle.mjs'
import cloneData from 'wsemi/src/cloneData.mjs'
import haskey from 'wsemi/src/haskey.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import browserView from 'wsemi/src/browserView.mjs'
import domConvertToPic from 'wsemi/src/domConvertToPic.mjs'
import ltdtkeysheads2mat from 'wsemi/src/ltdtkeysheads2mat.mjs'
import downloadFileFromB64 from 'wsemi/src/downloadFileFromB64.mjs'
import downloadExcelFileFromData from 'wsemi/src/downloadExcelFileFromData.mjs'
import downloadFileFromU8Arr from 'wsemi/src/downloadFileFromU8Arr.mjs'


//keysMain, keysPic, keysLtdt, keysFile, 各函數宣告之選項, opt.debug為true時提示未宣告者; 各選項皆於入口讀畢, 其後不再讀設定物件
let keysMain = ['keyFunDownloadFileById', 'keyFunUpdateLoading', 'keyFunAlert', 'useDownloadStream', 'useDownloadBrowserView', 'browserViewTypes', 'textErrorDownloadImage', 'textErrorDownloadLtdt', 'textErrorBrowserView', 'textInvalidElePic', 'textInvalidEleName', 'textInvalidLtdt', 'textInvalidFunDownloadFileById', 'textInvalidFileId', 'textInvalidKeyFilename', 'textInvalidFilename', 'textInvalidFileU8a', 'textInvalidFileType', 'textDownloadingFile', 'textDownloadFileSuccessfully', 'textDownloadFileFailed']
let keysPic = ['scale', 'timeDelay', 'defName', 'useAlert', 'useUpdateLoading']
let keysLtdt = ['nameSheet', 'timeDelay', 'defName', 'useAlert', 'useUpdateLoading']
let keysFile = ['keyFileName', 'timeDelay', 'useAlert', 'useUpdateLoading']


//typesBrowserView, 預設可自動於分頁開啟之檔案類型
let typesBrowserView = ['text/plain', 'application/rtf', 'application/json', 'text/csv', 'text/html', 'text/xml', 'application/xml', 'application/pdf', 'image/png', 'image/jpg', 'image/jpeg', 'image/gif', 'image/bmp', 'image/svg+xml', 'image/webp', 'audio/mpeg', 'video/mpeg', 'video/mp4', 'video/webm']


//keysBackground, 截圖期間會改寫與還原之背景屬性
let keysBackground = ['background-color', 'background-image', 'background-position', 'background-size', 'background-repeat', 'background-origin', 'background-clip', 'background-attachment', 'background-blend-mode']


//kpPinned, 截圖期間背景被改寫之元素與其原值, 以元素為鍵並計數, 使同一元素並行截圖(含來自不同實例者)時只記一次原值
let kpPinned = new WeakMap()


//showLog, 顯示訊息, 顯示本身失敗亦不影響下載流程
function showLog(...msgs) {
    try {
        console.log(...msgs)
    }
    catch (err) {}
}


//readKey, 讀取物件之欄位, 讀取拋錯視為沒有該欄位
function readKey(obj, key) {
    let v
    try {
        v = get(obj, key)
    }
    catch (err) {}
    return v
}


//getName, 由元素之文字或字串取得檔名(不含副檔名), 未給、空字串或只有空白者取defName, 非元素亦非字串者回傳null
function getName(eleName, defName) {
    let name = eleName
    if (isEle(eleName)) {
        name = get(eleName, 'innerText')
        if (!isstr(name)) { //例如svg元素沒有innerText
            name = ''
        }
    }
    if (name === undefined || name === null) {
        name = ''
    }
    if (!isstr(name)) {
        return null
    }
    if (name.trim() === '') {
        return defName
    }
    return name
}


//readAtCall, 於呼叫當下讀取輸入, 使延遲期間改動資料或元素文字不影響下載內容; 讀取拋錯者不拋出而記下, 由core視為下載失敗
function readAtCall(fun) {
    try {
        return { ok: true, data: fun() }
    }
    catch (err) {
        return { ok: false, err }
    }
}


//cleanNull, 各列自有欄位值為null者換成空字串(空白儲存格), 值為物件者(Date、一般物件、陣列等)換成其複本, 只換該列之淺複本而不改輸入資料; 非物件之列原樣交由後續檢查
//  類別實例不複製而為原物件: 其複本沒有私有欄位, 轉為文字時會得到空白
function cleanNull(ltdt) {
    return Array.from(ltdt, (row) => {
        if (!isobj(row)) {
            return row
        }
        let r = { ...row }
        for (let k of Object.keys(r)) {
            if (r[k] === null) {
                r[k] = ''
            }
            else if (typeof r[k] === 'object') {
                r[k] = cloneData(r[k], { keepInstance: true })
            }
        }
        return r
    })
}


//hasBackground, 由樣式判斷有無背景: 背景色非全透明, 或有背景圖(含漸層)
function hasBackground(style) {
    let color = style.getPropertyValue('background-color')
    let image = style.getPropertyValue('background-image')
    let noColor = color === '' || color === 'transparent' || /^rgba\(.+,\s*0\)$/.test(color) || /\/\s*0\)$/.test(color)
    let noImage = image === '' || /^none(,\s*none)*$/.test(image)
    return !noColor || !noImage
}


//readBackground, 讀取行內樣式之背景各屬性, 含簡寫(值為var()時各屬性為空而只存於簡寫)與優先度
function readBackground(style) {
    return ['background', ...keysBackground].map((k) => {
        return { k, v: style.getPropertyValue(k), p: style.getPropertyPriority(k) }
    })
}


//pinBackground, 截圖前以行內樣式固定背景: 沒有背景者補白(否則png為透明), 有背景者固定為計算後之值(截圖用之複本不在原位置, 依祖先選取之樣式會失效)
function pinBackground(ele) {

    //同一元素已在截圖中者只加計數
    let r = kpPinned.get(ele)
    if (r) {
        r.count += 1
        return
    }

    //src, 未接入文件之元素沒有計算後之樣式, 改取行內樣式
    let style = ele.style
    let src = window.getComputedStyle(ele)
    if (src.getPropertyValue('background-color') === '') {
        src = style
    }

    //bgs
    let bgs = [{ k: 'background', v: '#fff' }]
    if (hasBackground(src)) {
        bgs = keysBackground.map((k) => {
            return { k, v: src.getPropertyValue(k) }
        })
    }

    r = {
        count: 1,
        hasAttr: ele.hasAttribute('style'),
        cssOri: style.cssText,
        bgsOri: readBackground(style),
    }
    for (let { k, v } of bgs) {
        style.setProperty(k, v, 'important')
    }
    r.cssPin = style.cssText
    r.bgsPin = readBackground(style)
    kpPinned.set(ele, r)

}


//releaseBackground, 截圖後還原背景, 同一元素並行截圖者由最後一個還原
function releaseBackground(ele) {

    let r = kpPinned.get(ele)
    r.count -= 1
    if (r.count > 0) {
        return
    }
    kpPinned.delete(ele)

    let style = ele.style
    if (style.cssText === r.cssPin) {
        style.cssText = r.cssOri
    }
    else {
        //截圖期間行內樣式另被改寫者, 只還原仍為固定值之背景屬性, 已被改寫者以新值為準
        let bgsNow = readBackground(style)
        let bgs = r.bgsOri.filter((bg, i) => isEqual(bgsNow[i], r.bgsPin[i]))
        for (let { k } of bgs) {
            style.removeProperty(k)
        }
        for (let { k, v, p } of bgs) {
            if (v !== '') { //給空字串等同移除, 會連帶清掉值為var()之簡寫
                style.setProperty(k, v, p)
            }
        }
    }

    //原本沒有style屬性者還原為沒有
    if (!r.hasAttr && style.length === 0) {
        ele.removeAttribute('style')
    }

}


//convertPic, 元素轉png之base64, 不論成敗皆還原背景
async function convertPic(ele, scale) {
    pinBackground(ele)
    try {
        //html2picDyn(ele, { scale }) //無法支援大圖
        return await domConvertToPic(ele, { scale }) //不支援IE11與Safari
    }
    finally {
        releaseBackground(ele)
    }
}


/**
 * 前端UI下載套件
 *
 * 各函數之設定物件只讀一般物件之自有欄位，於呼叫當下讀畢，無效值改用預設；opt.debug為true時提示無效值與未宣告之鍵
 *
 * vo內之函數於每次使用時取得，並以持有該函數之物件為this呼叫：直接掛載於vo者為vo，鍵值為路徑(例如'$ui.updateLoading')者為vo.$ui；updateLoading與alert可不提供，其拋錯或非同步拒絕只以console.log顯示，不影響下載
 *
 * @class w-ui-dwload
 * @param {Object} vo 輸入前端共用操作物件，也就是掛載共用函數之處，例如Vue.prototype
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {String} [opt.keyFunDownloadFileById='downloadFileById'] 輸入於vo內掛載下載檔案函數(downloadFileById)之鍵值字串，預設'downloadFileById'
 * @param {String} [opt.keyFunUpdateLoading='updateLoading'] 輸入於vo內掛載顯示loading函數(updateLoading)之鍵值字串，預設'updateLoading'；同一實例有多個下載並行時，第一個開始才呼叫updateLoading(true)，最後一個結束才呼叫updateLoading(false)
 * @param {String} [opt.keyFunAlert='alert'] 輸入於vo內掛載提案彈窗函數(alert)之鍵值字串，預設'alert'
 * @param {Boolean} [opt.useDownloadStream=true] 輸入當使用下載檔案函數(downloadFileById)時，是否使用stream下載布林值，預設true；true時由downloadFileById自行觸發下載，本套件不儲存其回傳內容，false時才由本套件將回傳內容存檔
 * @param {Boolean} [opt.useDownloadBrowserView=false] 輸入當使用下載檔案函數(downloadFileById)時，且非stream下載(useDownloadStream=false)，是否於下載後自動於瀏覽器分頁開啟布林值，預設false；分頁被瀏覽器攔截或無法開啟時，下載仍算成功，另以textErrorBrowserView提示
 * @param {Array} [opt.browserViewTypes=['text/plain', 'application/rtf', 'application/json', 'text/csv', 'text/html', 'text/xml', 'application/xml', 'application/pdf', 'image/png', 'image/jpg', 'image/jpeg', 'image/gif', 'image/bmp', 'image/svg+xml', 'image/webp', 'audio/mpeg', 'video/mpeg', 'video/mp4', 'video/webm']] 輸入當使用下載檔案函數(downloadFileById)時，識別可自動開啟之檔案類型清單陣列，給予空陣列代表全部不開啟，陣列內非字串或空字串者略過，非陣列則使用預設，預設['text/plain', 'application/rtf', 'application/json', 'text/csv', 'text/html', 'text/xml', 'application/xml', 'application/pdf', 'image/png', 'image/jpg', 'image/jpeg', 'image/gif', 'image/bmp', 'image/svg+xml', 'image/webp', 'audio/mpeg', 'video/mpeg', 'video/mp4', 'video/webm']；注意：開啟係以 wsemi 之 browserView 建立與本系統同源之 Blob 網址，'text/html'、'image/svg+xml'、'text/xml'、'application/xml'(及 'application/xhtml+xml')等可夾帶腳本之類型，其內含腳本會以本系統之來源執行(可讀本系統之 localStorage、帶 cookie 發請求)；若下載之檔案可能為使用者上傳而未經檢查，應自本清單移除上述類型(改為下載而不開啟)，此由使用端決定
 * @param {String} [opt.textErrorDownloadImage='無法下載圖片'] 輸入提示無法下載圖片字串，預設'無法下載圖片'
 * @param {String} [opt.textErrorDownloadLtdt='無法下載數據'] 輸入提示無法下載數據字串，預設'無法下載數據'
 * @param {String} [opt.textErrorBrowserView='無法開啟分頁'] 輸入提示檔案已下載但無法於瀏覽器分頁開啟字串，預設'無法開啟分頁'
 * @param {String} [opt.textInvalidElePic='elePic非元素'] 輸入提示elePic非元素字串，預設'elePic非元素'
 * @param {String} [opt.textInvalidEleName='eleName非元素或字串'] 輸入提示eleName非元素或字串字串，預設'eleName非元素或字串'
 * @param {String} [opt.textInvalidLtdt='ltdt非陣列'] 輸入提示ltdt非陣列字串，預設'ltdt非陣列'
 * @param {String} [opt.textInvalidFunDownloadFileById='無下載檔案函數'] 輸入提示vo內沒有下載檔案函數(downloadFileById)字串，預設'無下載檔案函數'
 * @param {String} [opt.textInvalidFileId='無檔案主鍵'] 輸入提示無檔案主鍵字串，預設'無檔案主鍵'
 * @param {String} [opt.textInvalidKeyFilename='無檔案名稱主鍵'] 輸入提示無檔案名稱主鍵字串，預設'無檔案名稱主鍵'
 * @param {String} [opt.textInvalidFilename='無檔案名稱'] 輸入提示無檔案名稱字串，預設'無檔案名稱'
 * @param {String} [opt.textInvalidFileU8a='無檔案內容'] 輸入提示無檔案內容字串，預設'無檔案內容'
 * @param {String} [opt.textInvalidFileType='無檔案類型'] 輸入提示無檔案類型字串，預設'無檔案類型'
 * @param {String} [opt.textDownloadingFile='開始下載檔案'] 輸入提示開始下載檔案字串，預設'開始下載檔案'
 * @param {String} [opt.textDownloadFileSuccessfully='下載檔案成功'] 輸入提示下載檔案成功字串，預設'下載檔案成功'
 * @param {String} [opt.textDownloadFileFailed='下載檔案失敗'] 輸入提示下載檔案失敗字串，預設'下載檔案失敗'
 * @param {Boolean} [opt.debug=false] 輸入是否提示無效選項與未宣告之鍵布林值，須恰為true才提示，預設false
 * @param {Function} [opt.funLog=console.warn] 輸入接收上述提示之函數，以(msg, info)呼叫，只於opt.debug為true時使用，預設console.warn
 * @returns {Object} 回傳各下載函數物件，包括'downloadPic','downloadLtdt','downloadFile'
 * @example
 *
 * let WUiDwload = window['w-ui-dwload']
 * // console.log(WUiDwload)
 *
 * //wuidw
 * let vo = {
 *     updateLoading: (v)=>{
 *         console.log('updateLoading', v)
 *     },
 *     alert: (v, t)=>{
 *         console.log('alert', v, t)
 *     },
 *     downloadFileById: ()=>{
 *     },
 * }
 * let wuidw = WUiDwload(vo, {
 *     keyFunDownloadFileById: 'downloadFileById',
 *     keyFunUpdateLoading: 'updateLoading',
 *     keyFunAlert: 'alert',
 * })
 * console.log(wuidw)
 *
 */
function WUiDwload(vo, opt = {}) {

    //rd
    let rd = getOptReader('w-ui-dwload', opt, { known: keysMain })

    //rdStr, 讀取非空字串之選項
    let rdStr = (key, def) => {
        return rd(key, def, isestr, 'a non-empty string', `'${def}'`)
    }

    //keyFunDownloadFileById
    let keyFunDownloadFileById = rdStr('keyFunDownloadFileById', 'downloadFileById')

    //keyFunUpdateLoading
    let keyFunUpdateLoading = rdStr('keyFunUpdateLoading', 'updateLoading')

    //keyFunAlert
    let keyFunAlert = rdStr('keyFunAlert', 'alert')

    //useDownloadStream
    let useDownloadStream = rd('useDownloadStream', true, isbol, 'a boolean', 'true')

    //useDownloadBrowserView
    let useDownloadBrowserView = rd('useDownloadBrowserView', false, isbol, 'a boolean', 'false')

    //browserViewTypes, 陣列(含空陣列)即採用其內容之副本, 非字串或空字串之項只略過該項
    let types = rd.arr('browserViewTypes', typesBrowserView, {}, 'an array', 'built-in types')
    let browserViewTypes = types.filter((type) => isestr(type))
    if (browserViewTypes.length < types.length) {
        rd.warn('browserViewTypes[]', 'a non-empty string')
    }

    //textErrorDownloadImage
    let textErrorDownloadImage = rdStr('textErrorDownloadImage', '無法下載圖片') // 'can not download image'

    //textErrorDownloadLtdt
    let textErrorDownloadLtdt = rdStr('textErrorDownloadLtdt', '無法下載數據') // 'can not download data'

    //textErrorBrowserView
    let textErrorBrowserView = rdStr('textErrorBrowserView', '無法開啟分頁') // 'can not open browser tab'

    //textInvalidElePic
    let textInvalidElePic = rdStr('textInvalidElePic', 'elePic非元素') // 'invalid elePic'

    //textInvalidEleName
    let textInvalidEleName = rdStr('textInvalidEleName', 'eleName非元素或字串') // 'invalid eleName'

    //textInvalidLtdt
    let textInvalidLtdt = rdStr('textInvalidLtdt', 'ltdt非陣列') // 'ltdt is not an array'

    //textInvalidFunDownloadFileById
    let textInvalidFunDownloadFileById = rdStr('textInvalidFunDownloadFileById', '無下載檔案函數') // 'invalid downloadFileById'

    //textInvalidFileId
    let textInvalidFileId = rdStr('textInvalidFileId', '無檔案主鍵') // 'invalid file ID'

    //textInvalidKeyFilename
    let textInvalidKeyFilename = rdStr('textInvalidKeyFilename', '無檔案名稱主鍵') // 'invalid keyFilename'

    //textInvalidFilename
    let textInvalidFilename = rdStr('textInvalidFilename', '無檔案名稱') // 'invalid filename'

    //textInvalidFileU8a
    let textInvalidFileU8a = rdStr('textInvalidFileU8a', '無檔案內容') // 'invalid u8a'

    //textInvalidFileType
    let textInvalidFileType = rdStr('textInvalidFileType', '無檔案類型') // 'invalid type'

    //textDownloadingFile
    let textDownloadingFile = rdStr('textDownloadingFile', '開始下載檔案') // 'downloading file'

    //textDownloadFileSuccessfully
    let textDownloadFileSuccessfully = rdStr('textDownloadFileSuccessfully', '下載檔案成功') // 'download file successfully'

    //textDownloadFileFailed
    let textDownloadFileFailed = rdStr('textDownloadFileFailed', '下載檔案失敗') // 'download file failed'

    //nLoading, 本實例使用loading而未結束之下載數
    let nLoading = 0

    //getVoFun, 於呼叫當下自vo取得函數, 並以持有該函數之物件為this: 直接掛載於vo者為vo, 鍵為路徑者為其上一層物件; 非函數回傳null
    function getVoFun(key) {
        let fun = get(vo, key)
        if (!isfun(fun)) {
            return null
        }
        let ps = toPath(key)
        let self = vo
        if (ps.length > 1 && !(key in Object(vo))) {
            self = get(vo, ps.slice(0, -1))
        }
        return (...args) => fun.apply(self, args)
    }

    //genCallers, 產生單次下載所用之使用端函數呼叫器: 使用端函數之拋錯與非同步拒絕皆只以console.log顯示, 同一函數於同次下載只顯示一次, 不影響下載流程
    function genCallers(setProg) {
        let shown = []

        //call
        let call = (name, getFun, args) => {
            let show = (err) => {
                if (!shown.includes(name)) {
                    shown.push(name)
                    showLog(`${name}執行失敗`, err)
                }
            }
            try {
                let fun = getFun()
                if (!isfun(fun)) {
                    return
                }
                Promise.resolve(fun(...args)).catch(show)
            }
            catch (err) {
                show(err)
            }
        }

        return {
            updateLoading: (v) => call('updateLoading', () => getVoFun(keyFunUpdateLoading), [v]),
            alert: (...args) => call('alert', () => getVoFun(keyFunAlert), args),
            setProg: (v) => call('setProg', () => setProg, [v]),
        }
    }

    //runCore, 三個下載函數共用之執行流程: 顯示loading並延遲、執行core、失敗時提示、結束進度、隱藏loading; 不會reject
    async function runCore(callers, { useUpdateLoading, timeDelay }, core, whenFailed) {

        //useUpdateLoading
        if (useUpdateLoading) {

            //show loading, 並行時由第一個開始者顯示
            nLoading += 1
            if (nLoading === 1) {
                callers.updateLoading(true)
            }

            //delay
            await delay(timeDelay)

        }

        //core
        try {
            await core()
        }
        catch (err) {
            showLog(err)
            whenFailed()
        }

        //unlock, 未給setProg者不動作
        callers.setProg(null)

        //useUpdateLoading
        if (useUpdateLoading) {

            //hide loading, 並行時由最後一個結束者隱藏
            nLoading -= 1
            if (nLoading === 0) {
                callers.updateLoading(false)
            }

        }

    }

    /**
     * 前端將dom下載成為圖片
     *
     * 元素本身沒有背景(背景色為全透明且無背景圖)時以白色為底，有背景色、漸層或背景圖時依畫面輸出，半透明之背景輸出為半透明；截圖期間會暫時改寫元素之行內背景樣式，完成或失敗後還原
     *
     * 圖名於呼叫當下讀取，其後改動元素文字不影響檔名；圖片內容則於opt.timeDelay之後截取
     *
     * @memberOf w-ui-dwload
     * @param {HTMLElement} elePic 輸入圖片所在元素
     * @param {HTMLElement|String} [eleName] 輸入圖名所在元素或圖名字串，不含副檔名，未給、空字串或只有空白時使用opt.defName，圖名內不可用於檔名之字元由瀏覽器於存檔時替換
     * @param {Object} [opt={}] 輸入設定物件，預設{}
     * @param {Number} [opt.scale=3] 輸入放大比率數字，須為大於0之有限數字或數字字串，代表反鋸齒(anti-aliasing)，小於1者以1輸出，預設3
     * @param {Number} [opt.timeDelay=500] 輸入當使用updateLoading時，因畫面要渲染loading可能需延遲顯示才能看見動畫，故需給予延遲時間，須為0至2147483647之整數，單位ms，預設500
     * @param {String} [opt.defName='pic'] 輸入若無有效圖名時預設名稱字串，預設'pic'
     * @param {Boolean} [opt.useAlert=true] 輸入是否使用alert布林值，預設true
     * @param {Boolean} [opt.useUpdateLoading=true] 輸入是否使用updateLoading布林值，預設true
     * @param {Boolean} [opt.debug=false] 輸入是否提示無效選項與未宣告之鍵布林值，須恰為true才提示，預設false
     * @param {Function} [opt.funLog=console.warn] 輸入接收上述提示之函數，以(msg, info)呼叫，只於opt.debug為true時使用，預設console.warn
     * @returns {Promise} 回傳Promise，resolve代表執行結束，不會有reject，將由console.log或alert(若有)顯示發生之錯誤訊息
     * @example
     *
     * //頁面須有: <div id="name">pic-name</div><div id="container">content</div>
     *
     * let WUiDwload = window['w-ui-dwload']
     * // console.log(WUiDwload)
     *
     * //wuidw
     * let vo = {
     *     updateLoading: (v)=>{
     *         console.log('updateLoading', v)
     *     },
     *     alert: (v, t)=>{
     *         console.log('alert', v, t)
     *     },
     *     downloadFileById: ()=>{
     *     },
     * }
     * let wuidw = WUiDwload(vo, {
     *     keyFunDownloadFileById: 'downloadFileById',
     *     keyFunUpdateLoading: 'updateLoading',
     *     keyFunAlert: 'alert',
     * })
     * console.log(wuidw)
     *
     * function dw(){
     *     let eleTar = document.querySelector('#container')
     *     let eleName = document.querySelector('#name')
     *     wuidw.downloadPic(eleTar, eleName)
     * }
     *
     * //通常由按鈕之點擊事件呼叫
     * dw()
     *
     */
    async function downloadPic(elePic, eleName, opt = {}) {

        //rd
        let rd = getOptReader('w-ui-dwload downloadPic', opt, { known: keysPic })

        //scale
        let scale = rd.num('scale', 3, { gt: 0 }, 'a number greater than 0')

        //timeDelay
        let timeDelay = rd.int('timeDelay', 500, { use: 'timer', min: 0 }, 'an integer from 0 to 2147483647')

        //defName
        let defName = rd('defName', 'pic', isestr, 'a non-empty string', `'pic'`)

        //useAlert
        let useAlert = rd('useAlert', true, isbol, 'a boolean', 'true')

        //useUpdateLoading
        let useUpdateLoading = rd('useUpdateLoading', true, isbol, 'a boolean', 'true')

        //callers
        let callers = genCallers()

        //r, 圖名於呼叫當下讀取
        let r = readAtCall(() => getName(eleName, defName))

        async function core() {

            //check
            if (!isEle(elePic)) {
                return Promise.reject(textInvalidElePic)
            }

            //check
            if (!r.ok) {
                return Promise.reject(r.err)
            }

            //name
            let name = r.data

            //check
            if (name === null) {
                return Promise.reject(textInvalidEleName)
            }

            //b64
            let b64 = await convertPic(elePic, scale)

            //downloadFileFromB64
            downloadFileFromB64(`${name}.png`, b64)

        }

        await runCore(callers, { useUpdateLoading, timeDelay }, core, () => {

            //useAlert
            if (useAlert) {
                callers.alert(textErrorDownloadImage, { type: 'error' })
            }

        })

    }

    /**
     * 前端將ltdt數據下載成為Excel檔(*.xlsx)
     *
     * 儲存格之輸出：字串與有限數字為原值；null、undefined與缺少之欄位為空白；布林值為文字'true'、'false'；Date為ISO文字(UTC時間，例如'2026-01-01T00:00:00.000Z')，要顯示本地日期者須先自行轉為字串；物件與陣列為JSON文字；NaN與正負Infinity為同名文字；無效之Date與函數為文字'null'
     *
     * 各列與表名於呼叫當下讀取，儲存格為Date、物件或陣列者取其複本，其後改動資料或元素文字不影響下載內容；例外為類別實例(Date之子類別亦是)，不複製而於opt.timeDelay之後才轉為文字；儲存格之內容無法複製(例如內有讀取即拋錯之欄位)時，不下載並提示失敗；ltdt為空陣列時下載只有空工作表之檔案；任一列非物件，或全部列皆沒有欄位時，不下載並提示失敗
     *
     * @memberOf w-ui-dwload
     * @param {Array} ltdt 輸入數據陣列，各元素須為物件
     * @param {HTMLElement|String} [eleName] 輸入表名所在元素或表名字串，不含副檔名，未給、空字串或只有空白時使用opt.defName，表名內不可用於檔名之字元由瀏覽器於存檔時替換
     * @param {Object} [opt={}] 輸入設定物件，預設{}
     * @param {String} [opt.nameSheet='data'] 輸入sheet名稱字串，預設'data'
     * @param {Number} [opt.timeDelay=500] 輸入當使用updateLoading時，因畫面要渲染loading可能需延遲顯示才能看見動畫，故需給予延遲時間，須為0至2147483647之整數，單位ms，預設500
     * @param {String} [opt.defName='table'] 輸入若無有效表名時預設名稱字串，預設'table'
     * @param {Boolean} [opt.useAlert=true] 輸入是否使用alert布林值，預設true
     * @param {Boolean} [opt.useUpdateLoading=true] 輸入是否使用updateLoading布林值，預設true
     * @param {Boolean} [opt.debug=false] 輸入是否提示無效選項與未宣告之鍵布林值，須恰為true才提示，預設false
     * @param {Function} [opt.funLog=console.warn] 輸入接收上述提示之函數，以(msg, info)呼叫，只於opt.debug為true時使用，預設console.warn
     * @returns {Promise} 回傳Promise，resolve代表執行結束，不會有reject，將由console.log或alert(若有)顯示發生之錯誤訊息
     * @example
     *
     * //頁面須有: <div id="name">ltdt-name</div>
     *
     * let WUiDwload = window['w-ui-dwload']
     * // console.log(WUiDwload)
     *
     * let ltdt = [
     *     {
     *         "firstName": "John",
     *         "lastName": "Smith",
     *         "sex": "male",
     *         "age(年齡)": 25,
     *     },
     *     {
     *         "firstName": "Worthly",
     *         "lastName": "Bill",
     *         "sex": "female",
     *         "age(年齡)": 22,
     *     },
     *     {
     *         "firstName": "Sandola",
     *         "lastName": "Dell",
     *         "sex": "male",
     *         "age(年齡)": 31,
     *     },
     * ]
     *
     * //wuidw
     * let vo = {
     *     updateLoading: (v)=>{
     *         console.log('updateLoading', v)
     *     },
     *     alert: (v, t)=>{
     *         console.log('alert', v, t)
     *     },
     *     downloadFileById: ()=>{
     *     },
     * }
     * let wuidw = WUiDwload(vo, {
     *     keyFunDownloadFileById: 'downloadFileById',
     *     keyFunUpdateLoading: 'updateLoading',
     *     keyFunAlert: 'alert',
     * })
     * console.log(wuidw)
     *
     * function dw(){
     *     let eleName = document.querySelector('#name')
     *     wuidw.downloadLtdt(ltdt, eleName)
     *     // let name = 'ltdt-name'
     *     // wuidw.downloadLtdt(ltdt, name)
     * }
     *
     * //通常由按鈕之點擊事件呼叫
     * dw()
     *
     */
    async function downloadLtdt(ltdt, eleName, opt = {}) {

        //rd
        let rd = getOptReader('w-ui-dwload downloadLtdt', opt, { known: keysLtdt })

        //nameSheet
        let nameSheet = rd('nameSheet', 'data', isestr, 'a non-empty string', `'data'`)

        //timeDelay
        let timeDelay = rd.int('timeDelay', 500, { use: 'timer', min: 0 }, 'an integer from 0 to 2147483647')

        //defName
        let defName = rd('defName', 'table', isestr, 'a non-empty string', `'table'`)

        //useAlert
        let useAlert = rd('useAlert', true, isbol, 'a boolean', 'true')

        //useUpdateLoading
        let useUpdateLoading = rd('useUpdateLoading', true, isbol, 'a boolean', 'true')

        //callers
        let callers = genCallers()

        //rin, 各列與表名於呼叫當下讀取
        let rin = readAtCall(() => {
            let rows = isarr(ltdt) ? cleanNull(ltdt) : null
            return { rows, name: getName(eleName, defName) }
        })

        async function core() {

            //check
            if (!rin.ok) {
                return Promise.reject(rin.err)
            }

            //rows, name
            let { rows, name } = rin.data

            //check
            if (rows === null) {
                return Promise.reject(textInvalidLtdt)
            }

            //check
            if (name === null) {
                return Promise.reject(textInvalidEleName)
            }

            //ltdtkeysheads2mat, 預設於失敗時回傳空陣列而無從分辨, 故取狀態, 失敗時不下載
            let m = ltdtkeysheads2mat(rows, [], {}, { returnWithStateAndMsg: true })
            if (m.state === 'error') {
                return Promise.reject(m.msg)
            }

            //downloadExcelFileFromData, 失敗時resolve回傳{error}物件, 轉為reject使外層catch照常提示
            let r = await downloadExcelFileFromData(`${name}.xlsx`, nameSheet, m.msg)
            if (get(r, 'error', '') !== '') {
                return Promise.reject(r.error)
            }

        }

        await runCore(callers, { useUpdateLoading, timeDelay }, core, () => {

            //useAlert
            if (useAlert) {
                callers.alert(textErrorDownloadLtdt, { type: 'error' })
            }

        })

    }

    /**
     * 前端呼叫函數(前後端)下載檔案
     *
     * 以file.id呼叫vo內之downloadFileById(id, funProg)：opt.useDownloadStream(建立時給予，預設true)為true時由該函數自行觸發下載，為false時須回傳(或以Promise回傳)檔案物件，例如{ fileName, u8a, type }，由本函數檢查檔名、內容與類型(類型僅於useDownloadBrowserView為true時需要)後存檔，任一項無效即不下載並提示失敗
     *
     * 開始、成功與失敗之提示皆使用同一名稱，於呼叫當下依序取file內opt.keyFileName所指欄位、file.name、file.id之第一個有效者
     *
     * @memberOf w-ui-dwload
     * @param {Object} file 輸入檔案資料物件，至少需有id欄位，id須為非空字串或有限數字(含0)，原樣交給downloadFileById；可另給fileName欄位供提示使用
     * @param {Function} [setProg=null] 輸入下載階段調用提供進度函數，由按鈕或進度視窗提供，可省略；呼叫當下即以setProg(0)通知開始，下載中為進度數字，結束時為setProg(null)，其拋錯或非同步拒絕只以console.log顯示，不影響下載
     * @param {Object} [opt={}] 輸入設定物件，預設{}
     * @param {String} [opt.keyFileName='fileName'] 輸入檔案名稱之欄位名稱字串，用於downloadFileById回傳之檔案物件(存檔之檔名)與file(提示之名稱)，預設'fileName'
     * @param {Number} [opt.timeDelay=500] 輸入當使用updateLoading時，因畫面要渲染loading可能需延遲顯示才能看見動畫，故需給予延遲時間，須為0至2147483647之整數，單位ms，預設500
     * @param {Boolean} [opt.useAlert=true] 輸入是否使用alert布林值，預設true
     * @param {Boolean} [opt.useUpdateLoading=false] 輸入是否使用updateLoading布林值，因下載進度由setProg呈現，預設false
     * @param {Boolean} [opt.debug=false] 輸入是否提示無效選項與未宣告之鍵布林值，須恰為true才提示，預設false
     * @param {Function} [opt.funLog=console.warn] 輸入接收上述提示之函數，以(msg, info)呼叫，只於opt.debug為true時使用，預設console.warn
     * @returns {Promise} 回傳Promise，resolve代表執行結束，不會有reject，將由console.log或alert(若有)顯示發生之錯誤訊息
     * @example
     *
     * let WUiDwload = window['w-ui-dwload']
     * // console.log(WUiDwload)
     *
     * let file = {
     *     'id': 'id-for-file',
     *     'fileName': 'name-for-file.txt',
     * }
     *
     * //wuidw
     * let vo = {
     *     updateLoading: (v)=>{
     *         console.log('updateLoading', v)
     *     },
     *     alert: (v, t)=>{
     *         console.log('alert', v, t)
     *     },
     *     downloadFileById: (fileId)=>{
     *         //記得添加BOM
     *         let u8a = new TextEncoder().encode(`\ufeff中文測試
     * Plain text, unformatted text
     * Text file, a type of computer file opened by most text software
     * Text string, a sequence of characters manipulated by software
     * Text message, a short electronic message designed for communication between mobile phone users
     * Text (Chrome app), a text editor for the Google Chrome web browser`)
     *         return {
     *             fileName:'name-for-file.txt',
     *             u8a,
     *             type:'text/plain',
     *         }
     *     },
     * }
     * let wuidw = WUiDwload(vo, {
     *     keyFunDownloadFileById: 'downloadFileById',
     *     keyFunUpdateLoading: 'updateLoading',
     *     keyFunAlert: 'alert',
     *     useDownloadStream: false, //由本套件將downloadFileById回傳之內容存檔
     * })
     * console.log(wuidw)
     *
     * function dw(){
     *     wuidw.downloadFile(file)
     * }
     *
     * //通常由按鈕之點擊事件呼叫
     * dw()
     *
     */
    async function downloadFile(file, setProg = null, opt = {}) {
        //file內至少需要id, 回傳至少需要fileName,u8a,type, setProg為下載進度通知函數可不給

        //rd
        let rd = getOptReader('w-ui-dwload downloadFile', opt, { known: keysFile })

        //keyFileName
        let keyFileName = rd('keyFileName', 'fileName', isestr, 'a non-empty string', `'fileName'`)

        //timeDelay
        let timeDelay = rd.int('timeDelay', 500, { use: 'timer', min: 0 }, 'an integer from 0 to 2147483647')

        //useAlert
        let useAlert = rd('useAlert', true, isbol, 'a boolean', 'true')

        //useUpdateLoading, 可使用呼叫處的顯示下載機制, 例如按鈕的setProg, 故預設false
        let useUpdateLoading = rd('useUpdateLoading', false, isbol, 'a boolean', 'false')

        //callers
        let callers = genCallers(setProg)

        //lock, 因呼叫api有時間差會給使用者重複點擊的機會, 得先設定prog為0使按鈕自動上鎖
        callers.setProg(0)

        //fileId, nameShow, file各欄位於入口各讀一次, nameShow為開始、成功與失敗提示共用之名稱
        let isId = (v) => isestr(v) || Number.isFinite(v)
        let ks = [...new Set([keyFileName, 'name', 'id'])]
        let vs = ks.map((k) => readKey(file, k))
        let fileId = vs[ks.indexOf('id')]
        let nameShow = vs.find(isId)

        //show
        let show = (text, ...args) => {
            if (useAlert) {
                callers.alert(nameShow === undefined ? text : `${text}: ${nameShow}`, ...args)
            }
        }

        async function core() {

            //check
            if (!isId(fileId)) {
                showLog(textInvalidFileId, file)
                return Promise.reject(textInvalidFileId)
            }

            //downloadFileById
            let downloadFileById = getVoFun(keyFunDownloadFileById)

            //check
            if (downloadFileById === null) {
                return Promise.reject(textInvalidFunDownloadFileById)
            }

            //r, 取檔函數可直接回傳, 或回傳Promise等可等待之物件
            let r = await downloadFileById(fileId, (msg) => {
                //console.log('downloadFileById', msg)
                if (readKey(msg, 'm') === 'download') {
                    callers.setProg(readKey(msg, 'prog'))
                }
            })

            //check, 使用stream下載, 須由downloadFileById處理與執行, 後端須提供GET+stream且前端(browser)須通過a.href+a.click()下載, 此時檔案下載直接由瀏覽器之下載進度管理器顯示與儲存
            if (useDownloadStream) {
                return
            }

            //check
            if (!haskey(r, keyFileName)) {
                showLog(textInvalidKeyFilename, r)
                return Promise.reject(textInvalidKeyFilename)
            }

            //fileName
            let fileName = get(r, keyFileName, '')

            //check
            if (!isestr(fileName)) {
                showLog(textInvalidFilename, r)
                return Promise.reject(textInvalidFilename)
            }

            //u8a
            let u8a = get(r, 'u8a')

            //check
            if (!isu8arr(u8a)) {
                showLog(textInvalidFileU8a, r)
                return Promise.reject(textInvalidFileU8a)
            }

            //type, 須先於下載檢查, 免檔案已下載卻提示失敗
            let type = ''
            if (useDownloadBrowserView) {
                //chrome無法瀏覽: 'image/tiff', [avi]'video/x-msvideo', 'video/ogg', 'video/avi', [ts]'video/mp2t', [3gp]'video/3gpp', [3g2]'video/3gpp2'

                type = get(r, 'type')

                //check type
                if (!isestr(type)) {
                    showLog(textInvalidFileType, r)
                    return Promise.reject(textInvalidFileType)
                }

            }

            //downloadFileFromU8Arr
            downloadFileFromU8Arr(fileName, u8a)

            //browserView, 檔案已下載, 無法開啟分頁(例如被瀏覽器攔截)時另行提示而不視為下載失敗
            let errView = false
            if (useDownloadBrowserView && browserViewTypes.includes(type)) {
                try {
                    browserView(u8a, type)
                }
                catch (err) {
                    showLog(err)
                    errView = true
                }
            }

            //show, 有使用alert且下載非stream時才提示成功
            show(textDownloadFileSuccessfully)
            if (errView) {
                show(textErrorBrowserView, { type: 'warning' })
            }

        }

        //show
        show(textDownloadingFile, { type: 'infor' })

        await runCore(callers, { useUpdateLoading, timeDelay }, core, () => {
            show(textDownloadFileFailed, { type: 'error' })
        })

    }

    return {
        downloadPic,
        downloadLtdt,
        downloadFile,
    }
}


export default WUiDwload
