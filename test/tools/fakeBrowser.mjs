import { snapdom } from '@zumer/snapdom'


//ksShort, background簡寫所含之各屬性及其初始值
let ksShort = {
    'background-image': 'none',
    'background-position': '0% 0%',
    'background-size': 'auto',
    'background-repeat': 'repeat',
    'background-attachment': 'scroll',
    'background-origin': 'padding-box',
    'background-clip': 'border-box',
    'background-color': 'rgba(0, 0, 0, 0)',
}


//expand, 展開background簡寫, 只認測試用到之形式: 單一顏色或單一圖(漸層、url)
let expand = (v) => {
    let r = { ...ksShort }
    if (/gradient\(|url\(/.test(v)) {
        r['background-image'] = v
    }
    else {
        r['background-color'] = v === 'transparent' ? 'rgba(0, 0, 0, 0)' : v
    }
    return r
}


/**
 * 行內樣式之替身，模擬CSSStyleDeclaration之background簡寫與各屬性之關係(含優先度、值為var()時各屬性為空而只存於簡寫)
 *
 * 比真實環境少者：不檢查值是否合法、不正規化顏色、簡寫只認單一顏色或單一圖；真實行為由e2e驗證
 */
class FakeStyle {

    constructor(ele) {
        this.ele = ele
        this.kp = new Map() //屬性名 => { v, p, sh }, sh為值含var()之簡寫原文
    }

    get length() {
        return this.kp.size
    }

    touch() {
        this.ele.attrs.set('style', '')
    }

    //short, 取簡寫之值與優先度, 各屬性不齊、優先度不同或來源不同者無法以簡寫表示
    short() {
        let es = Object.keys(ksShort).map((k) => this.kp.get(k))
        let [e0] = es
        if (es.some((e) => !e || e.p !== e0.p || e.sh !== e0.sh)) {
            return { v: '', p: '' }
        }
        if (e0.sh) {
            return { v: e0.sh, p: e0.p }
        }
        let vs = Object.keys(ksShort).filter((k) => this.kp.get(k).v !== ksShort[k]).map((k) => this.kp.get(k).v)
        return { v: vs.length > 0 ? vs.join(' ') : 'transparent', p: e0.p }
    }

    getPropertyValue(k) {
        if (k === 'background') {
            return this.short().v
        }
        let e = this.kp.get(k)
        return e && !e.sh ? e.v : ''
    }

    getPropertyPriority(k) {
        if (k === 'background') {
            return this.short().p
        }
        let e = this.kp.get(k)
        return e ? e.p : ''
    }

    setProperty(k, v, p = '') {
        if (v === '') {
            this.removeProperty(k)
            return
        }
        this.touch()
        if (k === 'background') {
            let sh = /var\(/.test(v) ? v : null
            for (let [kk, vv] of Object.entries(expand(v))) {
                this.kp.set(kk, { v: vv, p, sh })
            }
            return
        }
        this.kp.set(k, { v, p, sh: null })
    }

    removeProperty(k) {
        for (let kk of k === 'background' ? Object.keys(ksShort) : [k]) {
            this.kp.delete(kk)
        }
    }

    get cssText() {
        let item = (k, v, p) => `${k}: ${v}${p === '' ? '' : ' !important'};`
        let s = this.short()
        let rs = []
        for (let [k, e] of this.kp) {
            if (s.v !== '' && k in ksShort) {
                if (k === 'background-image') {
                    rs.push(item('background', s.v, s.p))
                }
                continue
            }
            rs.push(e.sh ? `${k}: ;` : item(k, e.v, e.p))
        }
        return rs.join(' ')
    }

    set cssText(css) {
        this.touch()
        this.kp = new Map()
        for (let s of css.split(';').filter((v) => v.trim() !== '')) {
            let i = s.indexOf(':')
            let v = s.slice(i + 1).trim()
            let p = / !important$/.test(v) ? 'important' : ''
            this.setProperty(s.slice(0, i).trim(), v.replace(/ !important$/, ''), p)
        }
    }

    //background, 直接指派屬性之寫法
    get background() {
        return this.getPropertyValue('background')
    }

    set background(v) {
        this.setProperty('background', v)
        this.touch()
    }

}


/**
 * 元素之替身，只提供src與其所用wsemi函數會用到者
 */
class FakeEle {

    constructor(tag) {
        this.nodeType = 1
        this.tagName = tag.toUpperCase()
        this.attrs = new Map()
        this.children = []
        this.parentNode = null
        this.sheet = {} //樣式表給予之背景屬性
        this.style = new FakeStyle(this)
    }

    get firstChild() {
        return this.children[0] || null
    }

    hasAttribute(k) {
        return this.attrs.has(k)
    }

    removeAttribute(k) {
        this.attrs.delete(k)
        if (k === 'style') {
            this.style.kp = new Map()
        }
    }

    insertBefore(ele, ref) {
        let i = ref ? this.children.indexOf(ref) : this.children.length
        this.children.splice(i, 0, ele)
        ele.parentNode = this
    }

    appendChild(ele) {
        this.insertBefore(ele, null)
    }

    removeChild(ele) {
        this.children.splice(this.children.indexOf(ele), 1)
        ele.parentNode = null
    }

    querySelectorAll() {
        return []
    }

    cloneNode() {
        let e = new FakeEle(this.tagName)
        e.attrs = new Map(this.attrs)
        e.style.kp = new Map(this.style.kp)
        return e
    }

}


/**
 * 於Node以替身提供src所需之瀏覽器環境，供單元測試驗證流程、次序與還原；不起瀏覽器、不寫檔
 *
 * 事件依發生次序記於evs：['download', 檔名]、['open']、['shot']，測試可自行加入回呼之事件；console.log與console.warn於期間改記於logs與warns；
 * 未處理之拒絕記於rejections；setTimeout一律以0毫秒執行，要求之毫秒數記於delays；使用後須呼叫restore還原全域
 *
 * @returns {Object} 回傳環境物件{evs,downloads,shots,logs,warns,rejections,delays,document,body,ele,setOpen,setShot,tick,restore}；ele(css,opt)建立並接入body之元素，css為null代表沒有style屬性，opt.sheet為樣式表之背景屬性，opt.detached為true代表不接入文件；setOpen(fun)設定window.open之行為；setShot(fun)設定截圖之行為，fun(複本,設定)之回傳即為圖之網址；tick()等一個巨任務
 */
function fakeBrowser() {
    let evs = []
    let downloads = []
    let shots = []
    let logs = []
    let warns = []
    let rejections = []
    let urls = new Map()
    let funOpen = () => ({})
    let funShot = () => 'data:image/png;base64,QUJD'

    let body = new FakeEle('body')
    let document = {
        body,
        querySelector: (s) => (s === 'body' ? document.body : null),
        createElement: (tag) => {
            let e = new FakeEle(tag)
            e.click = () => {
                evs.push(['download', e.download])
                downloads.push({ name: e.download, href: e.href, blob: urls.get(e.href) })
            }
            return e
        },
    }
    let window = {
        document,
        navigator: { userAgent: 'fake' },
        URL: {
            createObjectURL: (blob) => {
                let url = `blob:${urls.size + 1}`
                urls.set(url, blob)
                return url
            },
            revokeObjectURL: () => {},
        },
        open: (url) => {
            evs.push(['open'])
            return funOpen(url, urls.get(url))
        },
        getComputedStyle: (ele) => {
            return {
                getPropertyValue: (k) => {
                    if (ele.parentNode === null) {
                        return ''
                    }
                    return ele.style.getPropertyValue(k) || ele.sheet[k] || ksShort[k] || (k === 'background-blend-mode' ? 'normal' : '')
                },
            }
        },
    }

    //置換全域, 保留原描述子供還原
    let g = globalThis
    let olds = ['window', 'document'].map((k) => [k, Object.getOwnPropertyDescriptor(g, k)])
    g.window = window
    g.document = document
    let log = console.log
    let warn = console.warn
    console.log = (...args) => logs.push(args)
    console.warn = (...args) => warns.push(args)
    let onRejection = (err) => rejections.push(err)
    process.on('unhandledRejection', onRejection)

    //setTimeout, 記下要求之毫秒數而一律以0毫秒執行, 使測試不等待預設之延遲
    let delays = []
    let setTimeoutReal = globalThis.setTimeout
    globalThis.setTimeout = (f, ms, ...args) => {
        delays.push(ms)
        return setTimeoutReal(f, 0, ...args)
    }

    //截圖之替身, 記下複本當下之行內樣式與設定
    let toPng = snapdom.toPng
    snapdom.toPng = async (eleIn, opt) => {
        evs.push(['shot'])
        let copy = eleIn.children[0]
        shots.push({ css: copy.style.cssText, scale: opt.scale })
        return { src: await funShot(copy, opt) }
    }

    return {
        evs,
        downloads,
        shots,
        logs,
        warns,
        rejections,
        delays,
        document,
        body,
        ele: (css = null, opt = {}) => {
            let e = new FakeEle('div')
            if (css !== null) {
                e.style.cssText = css
            }
            Object.assign(e.sheet, opt.sheet)
            if (!opt.detached) {
                body.appendChild(e)
            }
            return e
        },
        setOpen: (fun) => {
            funOpen = fun
        },
        setShot: (fun) => {
            funShot = fun
        },
        tick: () => new Promise((resolve) => setTimeout(resolve, 0)),
        restore: () => {
            for (let [k, d] of olds) {
                if (d) {
                    Object.defineProperty(g, k, d)
                }
                else {
                    delete g[k]
                }
            }
            console.log = log
            console.warn = warn
            snapdom.toPng = toPng
            globalThis.setTimeout = setTimeoutReal
            process.removeListener('unhandledRejection', onRejection)
        },
    }
}


export default fakeBrowser
