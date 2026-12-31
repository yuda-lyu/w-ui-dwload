import assert from 'assert/strict'
import fakeBrowser from './tools/fakeBrowser.mjs'
import { loadSrc } from './tools/srcDir.mjs'


//unit-downloadPic: downloadPic之背景固定與還原、檔名、失敗處理(實際像素由e2e-download驗證)
//斷言對應規則帳本(sgud/rule/rulebook.md)之R6(背景)、R7(名稱)
describe('unit-downloadPic', function() {
    let WUiDwload
    let env
    let w

    before(async function() {
        WUiDwload = await loadSrc()
    })

    beforeEach(function() {
        env = fakeBrowser()
        w = WUiDwload({ alert: (m, t) => env.evs.push(['alert', m, t]) })
    })

    afterEach(function() {
        env.restore()
    })

    let nl = { useUpdateLoading: false }
    let white = 'background: #fff !important;'

    //gate, 使截圖停在途中, 回傳各次之放行函數
    let gate = () => {
        let gs = []
        env.setShot(() => new Promise((resolve, reject) => gs.push({ resolve: () => resolve('data:image/png;base64,QUJD'), reject })))
        return async (n) => {
            while (gs.length < n) {
                await env.tick()
            }
            return gs
        }
    }

    it('R6-1 元素沒有背景(未給、全透明之各種寫法、背景圖為none): 複本補白, 元素之行內樣式還原', async function() {
        for (let [css, sheet] of [
            ['', {}],
            ['width: 1px;', {}],
            ['background: transparent;', {}],
            ['', { 'background-color': 'transparent' }],
            ['', { 'background-color': 'rgba(1, 2, 3, 0)' }],
            ['', { 'background-color': 'color(srgb 1 0 0 / 0)' }],
            ['', { 'background-image': 'none, none' }],
        ]) {
            env.shots.length = 0
            let e = env.ele(css, { sheet })
            await w.downloadPic(e, 'p', nl)
            assert.equal(env.shots.length, 1)
            assert.ok(env.shots[0].css.endsWith(white), `${css} ${JSON.stringify(sheet)} => ${env.shots[0].css}`)
            assert.equal(e.style.cssText, css)
        }
    })

    it('R6-2 元素有背景(行內或樣式表之背景色、半透明、漸層、背景圖): 複本固定為計算後之背景而不補白, 元素還原', async function() {
        for (let [css, sheet, k, v] of [
            ['background: rgb(1, 2, 3);', {}, 'background-color', 'rgb(1, 2, 3)'],
            ['background-color: rgb(1, 2, 0);', {}, 'background-color', 'rgb(1, 2, 0)'],
            ['', { 'background-color': 'rgb(4, 5, 6)' }, 'background-color', 'rgb(4, 5, 6)'],
            ['', { 'background-color': 'rgba(4, 5, 6, 0.5)' }, 'background-color', 'rgba(4, 5, 6, 0.5)'],
            ['', { 'background-color': 'color(srgb 1 0 0 / 0.5)' }, 'background-color', 'color(srgb 1 0 0 / 0.5)'],
            ['background: linear-gradient(red, blue);', {}, 'background-image', 'linear-gradient(red, blue)'],
            ['', { 'background-image': 'url("a.png")', 'background-size': '5px' }, 'background-image', 'url("a.png")'],
            ['', { 'background-image': 'none, url("a.png")' }, 'background-image', 'none, url("a.png")'],
        ]) {
            let e = env.ele(css, { sheet })
            let css0 = e.style.cssText
            let got
            env.setShot((copy) => {
                got = copy.style
                return 'data:image/png;base64,QUJD'
            })
            await w.downloadPic(e, 'p', nl)
            assert.equal(got.getPropertyValue(k), v)
            assert.equal(got.getPropertyPriority(k), 'important')
            assert.ok(!got.cssText.includes('#fff'), got.cssText)
            if (sheet['background-size']) {
                assert.equal(got.getPropertyValue('background-size'), '5px')
            }
            assert.equal(e.style.cssText, css0)
        }
    })

    it('R6-3 未接入文件之元素沒有計算後之樣式: 依行內樣式判斷', async function() {
        for (let [css, isWhite] of [['', true], ['background: transparent;', true], ['background: rgb(1, 2, 3);', false], ['background: linear-gradient(red, blue);', false]]) {
            env.shots.length = 0
            let e = env.ele(css, { detached: true })
            let css0 = e.style.cssText
            await w.downloadPic(e, 'p', nl)
            assert.equal(env.shots[0].css.includes('#fff'), isWhite, env.shots[0].css)
            assert.equal(e.style.cssText, css0)
        }
    })

    it('R6-4 還原後之style屬性: 原本沒有者移除, 原本為空者保留, 優先度與var()簡寫不變', async function() {
        let e = env.ele(null)
        assert.equal(e.hasAttribute('style'), false)
        await w.downloadPic(e, 'p', nl)
        assert.equal(e.hasAttribute('style'), false)

        e = env.ele('')
        await w.downloadPic(e, 'p', nl)
        assert.equal(e.hasAttribute('style'), true)

        for (let css of ['background: rgb(1, 2, 3) !important;', 'background: var(--x);', 'background-color: rgb(1, 2, 3); background-size: 5px !important;', 'color: red; background: rgb(1, 2, 3); width: 1px;']) {
            e = env.ele(css)
            assert.equal(e.style.cssText, css)
            let css1
            env.setShot(() => {
                css1 = e.style.cssText
                return 'data:image/png;base64,QUJD'
            })
            await w.downloadPic(e, 'p', nl)
            assert.notEqual(css1, css) //截圖期間確有改寫
            assert.equal(e.style.cssText, css)
        }
    })

    it('R6-5 截圖失敗(同步拋錯、拒絕、找不到body): 還原背景, 不下載, 提示失敗, 原因以console.log顯示', async function() {
        let err = new Error('shot')
        let kp = {
            throw: () => env.setShot(() => {
                throw err
            }),
            reject: () => env.setShot(() => Promise.reject(err)),
            nobody: () => {
                env.document.querySelector = () => null
            },
        }
        for (let [k, set] of Object.entries(kp)) {
            set()
            for (let css of [null, 'background: rgb(1, 2, 3) !important;']) {
                env.evs.length = 0
                env.logs.length = 0
                let e = env.ele(css)
                await w.downloadPic(e, 'p', nl)
                assert.equal(e.hasAttribute('style'), css !== null, k)
                assert.equal(e.style.cssText, css || '', k)
                assert.deepEqual(env.evs.filter((v) => v[0] !== 'shot'), [['alert', '無法下載圖片', { type: 'error' }]], k)
                assert.deepEqual(env.logs, [[k === 'nobody' ? 'can not find body element' : err]], k)
            }
        }
    })

    it('R6-6 同一元素並行截圖(含不同實例): 各複本之背景相同, 最後一個結束才還原為原值', async function() {
        for (let [css, order] of [[null, [0, 1]], [null, [1, 0]], ['background: rgb(1, 2, 3);', [0, 1]], ['background: rgb(1, 2, 3);', [1, 0]]]) {
            env.shots.length = 0
            let wait = gate()
            let e = env.ele(css)
            let w2 = WUiDwload({})
            let pms = [w.downloadPic(e, 'p1', nl), w2.downloadPic(e, 'p2', nl)]
            let gs = await wait(2)
            assert.equal(env.shots.length, 2)
            assert.equal(env.shots[0].css, env.shots[1].css)
            assert.equal(env.shots[0].css.includes('#fff'), css === null)
            let pin = e.style.cssText
            gs[order[0]].resolve()
            await pms[order[0]]
            assert.equal(e.style.cssText, pin) //另一個仍在截圖
            gs[order[1]].resolve()
            await pms[order[1]]
            assert.equal(e.style.cssText, css || '')
            assert.equal(e.hasAttribute('style'), css !== null)

            //結束後再截圖者重新記錄原值
            e.style.cssText = 'background: rgb(9, 9, 9);'
            env.setShot(() => 'data:image/png;base64,QUJD')
            await w.downloadPic(e, 'p', nl)
            assert.ok(env.shots[2].css.includes('rgb(9, 9, 9) !important'), env.shots[2].css)
            assert.equal(e.style.cssText, 'background: rgb(9, 9, 9);')
        }
    })

    it('R6-7 並行之一失敗時, 另一個完成後仍還原', async function() {
        let wait = gate()
        let e = env.ele('background: rgb(1, 2, 3);')
        let p1 = w.downloadPic(e, 'p1', nl)
        let p2 = w.downloadPic(e, 'p2', nl)
        let gs = await wait(2)
        gs[0].reject(new Error('x'))
        await p1
        assert.ok(e.style.cssText.includes('!important'))
        gs[1].resolve()
        await p2
        assert.equal(e.style.cssText, 'background: rgb(1, 2, 3);')
        assert.deepEqual(env.downloads.map((d) => d.name), ['p2.png'])
    })

    it('R6-8 截圖期間行內樣式另被改寫: 保留其改寫而只還原背景; 背景亦被改寫者以新值為準', async function() {
        for (let [css, change, want] of [
            [null, (s) => s.setProperty('width', '5px'), 'width: 5px;'],
            ['background: rgb(1, 2, 3) !important; color: red;', (s) => s.setProperty('width', '5px'), 'color: red; width: 5px; background: rgb(1, 2, 3) !important;'],
            ['background: var(--x);', (s) => s.setProperty('width', '5px'), 'width: 5px; background: var(--x);'],
            ['background-size: 5px;', (s) => s.setProperty('width', '5px'), 'width: 5px; background-size: 5px;'],
            ['background: rgb(1, 2, 3);', (s) => s.setProperty('background', 'rgb(7, 8, 9)'), 'background: rgb(7, 8, 9);'],
            ['background-size: 5px;', (s) => s.setProperty('background-color', 'rgb(7, 8, 9)'), 'background-color: rgb(7, 8, 9); background-size: 5px;'],
        ]) {
            let e = env.ele(css)
            env.setShot(() => {
                change(e.style)
                return 'data:image/png;base64,QUJD'
            })
            await w.downloadPic(e, 'p', nl)
            assert.equal(e.style.cssText, want)
            assert.equal(e.hasAttribute('style'), true)
        }
    })

    it('R6-9 截圖期間行內樣式被清空: 原本沒有style屬性者還原為沒有', async function() {
        let e = env.ele(null)
        env.setShot(() => {
            e.style.cssText = ''
            return 'data:image/png;base64,QUJD'
        })
        await w.downloadPic(e, 'p', nl)
        assert.equal(e.hasAttribute('style'), false)
    })

    it('R7-3 圖名: 字串照用, 元素取其文字, 未給、空字串或只有空白者用defName(預設pic); 內容為截圖之網址', async function() {
        let ele = (innerText) => Object.assign(env.ele(), { innerText })
        for (let [v, defName, want] of [
            ['a b', 'dn', 'a b.png'],
            [undefined, 'dn', 'dn.png'],
            [null, undefined, 'pic.png'],
            ['', undefined, 'pic.png'],
            ['  ', '', 'pic.png'],
            [ele('e1'), 'dn', 'e1.png'],
            [ele(' '), 5, 'pic.png'],
        ]) {
            env.downloads.length = 0
            await w.downloadPic(env.ele(), v, { ...nl, defName })
            assert.deepEqual(env.downloads.map((d) => [d.name, d.href]), [[want, 'data:image/png;base64,QUJD']])
        }
        assert.deepEqual(env.logs, [])
    })

    it('R7-7 圖名於呼叫當下讀取: 延遲期間改動元素文字不影響檔名; 讀取拋錯者不截圖並提示失敗, elePic非元素者仍以其為原因', async function() {
        let ele = Object.assign(env.ele(), { innerText: 'old' })
        env.downloads.length = 0
        let pm = w.downloadPic(env.ele(), ele, { timeDelay: 30 })
        ele.innerText = 'new'
        await pm
        assert.deepEqual(env.downloads.map((d) => d.name), ['old.png'])

        let err = new Error('innerText')
        let bad = Object.defineProperty(env.ele(), 'innerText', {
            get() {
                throw err
            }
        })
        let e = env.ele(null)
        env.downloads.length = 0
        for (let [elePic, reason] of [[e, err], ['#id', 'elePic非元素']]) {
            env.evs.length = 0
            env.logs.length = 0
            await w.downloadPic(elePic, bad, nl)
            assert.deepEqual(env.evs, [['alert', '無法下載圖片', { type: 'error' }]])
            assert.ok(env.logs.length === 1 && env.logs[0][0] === reason)
        }
        assert.equal(env.downloads.length, 0)
        assert.equal(e.hasAttribute('style'), false)
    })

    it('R7-4 elePic非元素、圖名非元素亦非字串: 不改動元素也不截圖, 提示失敗', async function() {
        let e = env.ele(null)
        for (let [ele, name, reason] of [
            [undefined, 'p', 'elePic非元素'],
            ['#id', 'p', 'elePic非元素'],
            [{ nodeType: 1 }, 5, 'elePic非元素'],
            [e, 5, 'eleName非元素或字串'],
            [e, {}, 'eleName非元素或字串'],
        ]) {
            env.evs.length = 0
            env.logs.length = 0
            await w.downloadPic(ele, name, nl)
            assert.deepEqual(env.evs, [['alert', '無法下載圖片', { type: 'error' }]])
            assert.deepEqual(env.logs, [[reason]])
        }
        assert.equal(e.hasAttribute('style'), false)
    })

})
