import assert from 'assert/strict'
import fs from 'fs'
import http from 'http'
import path from 'path'
import buildUmd from './buildUmd.mjs'
import { PW_INSTALL_BUDGET_MS, ensureE2eBrowser, launchChromium, registerCleanupHooks, reserveE2ePorts } from './e2eLib.mjs'


//portBase, 測試頁服務之基準埠, 實際埠由reserveE2ePorts解析(被占用時整組位移)
let portBase = 8380


//genHtml, 測試頁: 載入建置後之UMD, body為該案之內容, script為該案之程式, 操作由使用者點擊按鈕觸發
let genHtml = ({ body, script, css }) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><link rel="icon" href="data:,"><style>${css}</style></head>
<body>${body}
<script src="/w-ui-dwload.umd.js"></script>
<script>
window.evs = []
window.addEventListener('unhandledrejection', (e) => window.evs.push(['unhandled', String(e.reason)]))
window.vo = {
    updateLoading: (v) => window.evs.push(['loading', v]),
    alert: (m, t) => window.evs.push(['alert', m, t ? t.type : '']),
}
${script}
</script></body></html>`


/**
 * 建立e2e檔之共用環境：取得受管瀏覽器、以現行src建置UMD、保留埠並起只聽127.0.0.1之服務；每案例一個全新瀏覽器
 *
 * @param {String} name 輸入案名，為test/_tmp下之資料夾名
 * @returns {Object} 回傳環境物件，open({ body, script, css })開啟該案之測試頁並回傳page
 */
function setupE2e(name) {
    let fdTmp = path.resolve('./test/_tmp', name)
    let reservation = null
    let srv = null
    let port = null
    let browser = null
    let html = ''

    let rmTmp = () => {
        fs.rmSync(fdTmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
    }
    let release = () => {
        if (reservation !== null) {
            reservation.release()
            reservation = null
        }
    }

    before(async function ensureBrowser() {
        this.timeout(PW_INSTALL_BUDGET_MS + 60000)
        await ensureE2eBrowser()
    })

    before(async function buildAndServe() {
        this.timeout(180000)
        let { code, fp, log } = await buildUmd(path.join(fdTmp, 'build'))
        assert.equal(code, 0, log)
        assert.ok(fs.existsSync(fp), log)
        reservation = reserveE2ePorts([portBase])
        port = reservation.portOf(portBase)
        srv = http.createServer((req, res) => {
            if (req.url === '/w-ui-dwload.umd.js') {
                res.setHeader('content-type', 'text/javascript; charset=utf-8')
                res.end(fs.readFileSync(fp))
                return
            }
            res.setHeader('content-type', 'text/html; charset=utf-8')
            res.end(html)
        })
        await new Promise((resolve, reject) => {
            srv.on('error', reject)
            srv.listen(port, '127.0.0.1', resolve)
        })
        console.log(`[${name}] 測試頁服務之實際埠 ${port}`)
    })

    after(async function() {
        if (srv !== null) {
            await new Promise((resolve) => srv.close(resolve))
        }
        release()
        rmTmp()
    })

    //中斷時之備援收尾
    registerCleanupHooks(() => {
        release()
        rmTmp()
    })

    beforeEach(async function() {
        browser = await launchChromium()
    })

    afterEach(async function() {
        await browser.close()
    })

    return {
        open: async ({ body = '', script = '', css = '' }) => {
            html = genHtml({ body, script, css })
            let ctx = await browser.newContext({ acceptDownloads: true })
            let page = await ctx.newPage()
            await page.goto(`http://127.0.0.1:${port}/`)
            return page
        },
    }
}


/**
 * 執行一次操作並取得其觸發之下載檔
 *
 * @param {Object} page 輸入Playwright頁面
 * @param {Function} act 輸入操作函數，例如點擊按鈕
 * @param {Number} [n=1] 輸入應觸發之下載數
 * @returns {Promise} 回傳Promise，resolve為依觸發次序之陣列，各元素為{ name, u8a }
 */
async function downloadsOf(page, act, n = 1) {
    let ds = []
    let pm = new Promise((resolve) => {
        let on = (d) => {
            ds.push(d)
            if (ds.length === n) {
                page.off('download', on)
                resolve()
            }
        }
        page.on('download', on)
    })
    await act()
    await pm
    let rs = []
    for (let d of ds) {
        rs.push({ name: d.suggestedFilename(), u8a: new Uint8Array(fs.readFileSync(await d.path())) })
    }
    return rs
}


export {
    setupE2e,
    downloadsOf
}
