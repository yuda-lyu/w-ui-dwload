import assert from 'assert/strict'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { PNG } from 'pngjs'
import readXlsx from 'wsemi/src/getDataFromExcelFileU8Arr.mjs'
import { fdSrcAbs } from './tools/srcDir.mjs'
import { setupE2e, downloadsOf } from './tools/e2eHelpers.mjs'
import { pollUntil } from './tools/e2eLib.mjs'


//e2e-download: 以現行src建置之UMD於真瀏覽器內點擊按鈕下載, 驗下載檔之檔名與內容
//斷言對應規則帳本(sgud/rule/rulebook.md)之R5至R11
describe('e2e-download', function() {

    let env = setupE2e('e2e-download')

    let evsOf = (page) => page.evaluate(() => window.evs)
    let waitEv = (page, n) => pollUntil(`頁面事件達${n}則`, async () => (await evsOf(page)).length >= n, { timeout: 15000, interval: 30 })
    let sha = (u8a) => crypto.createHash('sha256').update(u8a).digest('hex')
    let btn = (id) => `<button id="${id}">${id}</button>`

    //pngOf, 檢查png檔頭並解出寬高與中心像素
    let pngOf = (u8a) => {
        assert.deepEqual([...u8a.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
        let p = PNG.sync.read(Buffer.from(u8a))
        let i = (Math.floor(p.height / 2) * p.width + Math.floor(p.width / 2)) * 4
        return { size: [p.width, p.height], rgba: [...p.data.subarray(i, i + 4)] }
    }
    let sheetOf = async (u8a) => (await readXlsx(u8a, { fmt: 'array', valueToString: false })).map((v) => [v.sheetname, v.data])

    //各種背景: [按鈕, 元素之屬性, 中心像素]
    let bgs = [
        ['none', 'style="width:30px;height:20px"', [255, 255, 255, 255]],
        ['nostyle', 'class="box"', [255, 255, 255, 255]],
        ['inline', 'style="width:30px;height:20px;background:rgb(0,128,0) !important"', [0, 128, 0, 255]],
        ['byclass', 'class="box red"', [255, 0, 0, 255]],
        ['byparent', 'class="box ctx"', [0, 0, 255, 255]],
        ['gradient', 'style="width:30px;height:20px;background:linear-gradient(rgb(0,0,255),rgb(0,0,255))"', [0, 0, 255, 255]],
        ['semi', 'style="width:30px;height:20px;background:rgba(255,0,0,0.5)"', [255, 0, 0, 128]],
        ['byvar', 'style="--c:rgb(1,2,3);width:30px;height:20px;background:var(--c)"', [1, 2, 3, 255]],
    ]

    it('R6-11 downloadPic: 無背景者補白, 行內、類別、祖先選取、漸層、半透明、變數之背景依畫面輸出, 元素之style屬性還原', async function() {
        let page = await env.open({
            css: '.box { width: 30px; height: 20px; } .red { background: rgb(255,0,0); } .wrap .ctx { background: rgb(0,0,255); }',
            body: bgs.map(([id, attr]) => `${btn(id)}<div class="wrap"><div id="d-${id}" ${attr}></div></div>`).join('\n'),
            script: `
                let w = window['w-ui-dwload'](vo)
                for (let id of ${JSON.stringify(bgs.map((v) => v[0]))}) {
                    document.querySelector('#' + id).addEventListener('click', async () => {
                        await w.downloadPic(document.querySelector('#d-' + id), id, { useUpdateLoading: false, scale: 2 })
                        evs.push(['done', id])
                    })
                }`,
        })
        let n = 0
        for (let [id, , rgba] of bgs) {
            let attr = () => page.locator(`#d-${id}`).getAttribute('style')
            let css = () => page.locator(`#d-${id}`).evaluate((e) => e.style.cssText)
            let had = await attr() !== null
            let css0 = await css()
            let [d] = await downloadsOf(page, () => page.locator(`#${id}`).click())
            n++
            await waitEv(page, n)
            assert.equal(d.name, `${id}.png`)
            assert.deepEqual(pngOf(d.u8a), { size: [60, 40], rgba }, id)
            assert.equal(await css(), css0, id)
            assert.equal(await attr() !== null, had, id)
        }
        assert.deepEqual((await evsOf(page)).map((v) => v[0]), bgs.map(() => 'done'))
    })

    it('R6-12 downloadPic: 同一元素並行兩次(不同實例), 兩圖相同且背景還原; 截圖失敗時背景還原並提示失敗', async function() {
        let page = await env.open({
            body: `${btn('two')}${btn('bad')}<div id="d" style="width:30px;height:20px;background:rgb(0,128,0)"></div><div id="e" style="width:9px"></div>`,
            script: `
                let [w1, w2] = [window['w-ui-dwload'](vo), window['w-ui-dwload'](vo)]
                let [d, e] = [document.querySelector('#d'), document.querySelector('#e')]
                let o = { useUpdateLoading: false }
                document.querySelector('#two').addEventListener('click', async () => {
                    await Promise.all([w1.downloadPic(d, 'p1', o), w2.downloadPic(d, 'p2', o)])
                    evs.push(['two', d.getAttribute('style')])
                })
                document.querySelector('#bad').addEventListener('click', async () => {
                    let q = document.querySelector
                    document.querySelector = (s) => s === 'body' ? null : q.call(document, s)
                    await w1.downloadPic(e, 'p3', o)
                    document.querySelector = q
                    evs.push(['bad', e.getAttribute('style')])
                })`,
        })
        let ds = await downloadsOf(page, () => page.locator('#two').click(), 2)
        await waitEv(page, 1)
        assert.deepEqual(ds.map((d) => d.name).sort(), ['p1.png', 'p2.png'])
        assert.equal(sha(ds[0].u8a), sha(ds[1].u8a))
        assert.deepEqual(pngOf(ds[0].u8a), { size: [90, 60], rgba: [0, 128, 0, 255] }) //預設放大3倍
        await page.locator('#bad').click()
        await waitEv(page, 3)
        assert.deepEqual(await evsOf(page), [
            ['two', 'width: 30px; height: 20px; background: rgb(0, 128, 0);'],
            ['alert', '無法下載圖片', 'error'],
            ['bad', 'width: 9px;'],
        ])
    })

    it('R8-9 downloadLtdt: xlsx可解出表格, 空值為空白, 日期為ISO文字; 無效列不下載並提示失敗', async function() {
        let page = await env.open({
            body: `${btn('ok')}${btn('empty')}${btn('bad')}<div id="nm">表 1</div>`,
            script: `
                let w = window['w-ui-dwload'](vo)
                let nm = document.querySelector('#nm')
                let on = (id, f) => document.querySelector('#' + id).addEventListener('click', async () => {
                    await f()
                    evs.push([id])
                })
                on('ok', () => w.downloadLtdt([{ a: 1, b: null, t: new Date(0) }, { a: '02', c: undefined, b: true }], nm, { nameSheet: 's1', timeDelay: 0 }))
                on('empty', () => w.downloadLtdt([], '', { useUpdateLoading: false }))
                on('bad', () => w.downloadLtdt([{ a: 1 }, null], 'x', { useUpdateLoading: false }))`,
        })
        let [d1] = await downloadsOf(page, () => page.locator('#ok').click())
        await waitEv(page, 3)
        assert.equal(d1.name, '表 1.xlsx')
        assert.deepEqual(await sheetOf(d1.u8a), [['s1', [['a', 'b', 't', 'c'], [1, '', '1970-01-01T00:00:00.000Z', ''], ['02', 'true', '', '']]]])
        let [d2] = await downloadsOf(page, () => page.locator('#empty').click())
        await waitEv(page, 4)
        assert.equal(d2.name, 'table.xlsx')
        assert.deepEqual(await sheetOf(d2.u8a), [['data', []]])
        let n = 0
        page.on('download', () => n++)
        await page.locator('#bad').click()
        await waitEv(page, 6)
        assert.equal(n, 0)
        assert.deepEqual(await evsOf(page), [['loading', true], ['loading', false], ['ok'], ['empty'], ['alert', '無法下載數據', 'error'], ['bad']])
    })

    it('R7-5 檔名內不可用於檔名之字元由瀏覽器於存檔時替換, 副檔名不變', async function() {
        let page = await env.open({
            body: btn('go'),
            script: `
                let w = window['w-ui-dwload'](vo)
                document.querySelector('#go').addEventListener('click', () => w.downloadLtdt([], 'a/b\\\\c:d*e?f"g<h>i|j', { useUpdateLoading: false }))`,
        })
        let [d] = await downloadsOf(page, () => page.locator('#go').click())
        assert.match(d.name, /^a[^/\\:*?"<>|]b[^/\\:*?"<>|]c.*j\.xlsx$/)
        assert.ok(!/[/\\:*?"<>|]/.test(d.name), d.name)
    })

    it('R10-4 downloadFile: 存檔之位元組與取得者相同並於新分頁開啟; 分頁被攔截時下載仍成功並另行提示', async function() {
        let page = await env.open({
            body: `${btn('go')}${btn('blocked')}`,
            script: `
                let u8a = new TextEncoder().encode('\\ufeff內容 1')
                vo.downloadFileById = async function (id, funProg) {
                    evs.push(['get', id, this === vo])
                    funProg({ prog: 100, m: 'download' })
                    return { fileName: '檔 1.txt', u8a, type: 'text/plain' }
                }
                let w = window['w-ui-dwload'](vo, { useDownloadStream: false, useDownloadBrowserView: true })
                document.querySelector('#go').addEventListener('click', () => w.downloadFile({ id: 0 }, (v) => evs.push(['prog', v])))
                document.querySelector('#blocked').addEventListener('click', () => {
                    window.open = () => null //受管瀏覽器不攔截分頁, 以回傳null模擬
                    w.downloadFile({ id: 'f', fileName: 'F' })
                })`,
        })
        let pmTab = page.waitForEvent('popup')
        let [d] = await downloadsOf(page, () => page.locator('#go').click())
        let tab = await pmTab
        await tab.waitForLoadState()
        assert.match(tab.url(), /^blob:http:\/\/127\.0\.0\.1/)
        assert.equal((await tab.locator('body').innerText()).trim(), '內容 1')
        assert.equal(d.name, '檔 1.txt')
        assert.equal(sha(d.u8a), sha(new TextEncoder().encode('\ufeff內容 1')))
        await waitEv(page, 6)
        assert.deepEqual(await evsOf(page), [['prog', 0], ['alert', '開始下載檔案: 0', 'infor'], ['get', 0, true], ['prog', 100], ['alert', '下載檔案成功: 0', ''], ['prog', null]])

        await page.evaluate(() => {
            window.evs.length = 0
        })
        let [d2] = await downloadsOf(page, () => page.locator('#blocked').click())
        assert.equal(sha(d2.u8a), sha(d.u8a))
        await waitEv(page, 4)
        assert.deepEqual(await evsOf(page), [['alert', '開始下載檔案: F', 'infor'], ['get', 'f', true], ['alert', '下載檔案成功: F', ''], ['alert', '無法開啟分頁: F', 'warning']])
    })

    //examples, 取src內各JSDoc之@example
    let examples = () => {
        let src = fs.readFileSync(path.join(fdSrcAbs(), 'WUiDwload.mjs'), 'utf8').replace(/\r\n/g, '\n')
        return [...src.matchAll(/@example\n([\s\S]*?)\n\s*\*\//g)].map((m) => m[1].replace(/^ *\* ?/gm, ''))
    }

    it('R11-4 JSDoc之@example照抄即可執行並下載', async function() {
        let exs = examples()
        assert.equal(exs.length, 4)
        let want = [null, 'pic-name.png', 'ltdt-name.xlsx', 'name-for-file.txt']
        let files = []
        for (let i = 0; i < exs.length; i++) {
            let html = /\/\/頁面須有: (.+)/.exec(exs[i])
            let page = await env.open({
                body: `${html ? html[1] : ''}${btn('run')}`,
                script: `document.querySelector('#run').addEventListener('click', () => {\n${exs[i]}\nevs.push(['ran'])\n})`,
            })
            let errs = []
            page.on('pageerror', (e) => errs.push(String(e)))
            if (want[i] === null) {
                await page.locator('#run').click()
            }
            else {
                let [d] = await downloadsOf(page, () => page.locator('#run').click())
                assert.equal(d.name, want[i])
                files.push(d.u8a)
            }
            await waitEv(page, 1)
            assert.deepEqual(errs, [])
        }
        assert.ok(pngOf(files[0]).size.every((v) => v > 0))
        assert.deepEqual((await sheetOf(files[1]))[0][1].map((v) => v.at(-1)), ['age(年齡)', 25, 22, 31])
        assert.ok(new TextDecoder('utf-8', { ignoreBOM: true }).decode(files[2]).startsWith('\ufeff中文測試\nPlain text'))
    })

    it('R11-5 README之js範例照抄即可執行並下載(匯入改取全域名)', async function() {
        let readme = fs.readFileSync('./README.md', 'utf8').replace(/\r\n/g, '\n')
        let exs = [...readme.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1].replace(/import WUiDwload from 'w-ui-dwload'/, ''))
        let want = ['ltdt-name.xlsx', 'a.txt']
        assert.equal(exs.length, want.length)
        for (let i = 0; i < exs.length; i++) {
            let page = await env.open({
                body: btn('run'),
                script: `document.querySelector('#run').addEventListener('click', () => {\nlet WUiDwload = window['w-ui-dwload']\n${exs[i]}\n})`,
            })
            let [d] = await downloadsOf(page, () => page.locator('#run').click())
            assert.equal(d.name, want[i])
        }
    })

})
