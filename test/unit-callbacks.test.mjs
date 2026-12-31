import assert from 'assert/strict'
import fakeBrowser from './tools/fakeBrowser.mjs'
import { loadSrc } from './tools/srcDir.mjs'


//unit-callbacks: 使用端函數(vo內之updateLoading、alert、downloadFileById與setProg)之呼叫
//斷言對應規則帳本(sgud/rule/rulebook.md)之R1(不reject)、R3(this與取得時機)、R4(隔離)、R5(loading計數與setProg時機)
describe('unit-callbacks', function() {
    let WUiDwload
    let env

    before(async function() {
        WUiDwload = await loadSrc()
    })

    beforeEach(function() {
        env = fakeBrowser()
    })

    afterEach(function() {
        env.restore()
    })

    let u8a = new Uint8Array([65, 66])
    let file = () => ({ fileName: 'r.txt', u8a, type: 'text/plain' })
    let ns = { useDownloadStream: false }
    let ld = { useUpdateLoading: true, timeDelay: 0 }

    //mkVo, 各函數之呼叫記於evs
    let mkVo = (o = {}) => ({
        updateLoading: (v) => env.evs.push(['loading', v]),
        alert: (m, t) => env.evs.push(['alert', m, t]),
        downloadFileById: file,
        ...o,
    })

    //runs, 三個下載函數各一個會成功與一個會失敗之呼叫
    let runs = (w, setProg) => ({
        picOk: () => w.downloadPic(env.ele(), 'p', ld),
        picFail: () => w.downloadPic(null, 'p', ld),
        ltdtOk: () => w.downloadLtdt([{ a: 1 }], 'p', ld),
        ltdtFail: () => w.downloadLtdt(null, 'p', ld),
        fileOk: () => w.downloadFile({ id: 'f' }, setProg, ld),
        fileFail: () => w.downloadFile({}, setProg, ld),
    })

    //okOf, 該呼叫應產生之下載檔名
    let kpDownload = { picOk: ['p.png'], picFail: [], ltdtOk: ['p.xlsx'], ltdtFail: [], fileOk: ['r.txt'], fileFail: [] }

    let boom = new Error('boom')
    let kpBad = {
        同步拋錯: () => {
            throw boom
        },
        非同步拒絕: async () => {
            throw boom
        },
    }

    for (let [how, bad] of Object.entries(kpBad)) {

        it(`R4-1 updateLoading${how}: 不reject, 下載照常, 同次下載只顯示一次, 沒有未處理之拒絕`, async function() {
            let rs = runs(WUiDwload(mkVo({ updateLoading: bad }), ns), null)
            for (let [k, run] of Object.entries(rs)) {
                env.logs.length = 0
                env.downloads.length = 0
                assert.equal(await run(), undefined, k)
                await env.tick()
                assert.deepEqual(env.downloads.map((d) => d.name), kpDownload[k], k)
                assert.equal(env.logs.filter((l) => l[0] === 'updateLoading執行失敗' && l[1] === boom).length, 1, k)
            }
            assert.equal(env.rejections.length, 0)
        })

        it(`R4-2 alert${how}: 不reject, 下載照常, 成功提示失敗不變成下載失敗之提示, 同次下載只顯示一次, 沒有未處理之拒絕`, async function() {
            let msgs = []
            let alert = (m) => {
                msgs.push(m)
                return bad()
            }
            let rs = runs(WUiDwload(mkVo({ alert }), ns), null)
            for (let [k, want] of Object.entries({
                picOk: [],
                picFail: ['無法下載圖片'],
                ltdtOk: [],
                ltdtFail: ['無法下載數據'],
                fileOk: ['開始下載檔案: f', '下載檔案成功: f'],
                fileFail: ['開始下載檔案', '下載檔案失敗'],
            })) {
                env.logs.length = 0
                env.downloads.length = 0
                msgs = []
                assert.equal(await rs[k](), undefined, k)
                await env.tick()
                assert.deepEqual(msgs, want, k)
                assert.deepEqual(env.downloads.map((d) => d.name), kpDownload[k], k)
                assert.equal(env.logs.filter((l) => l[0] === 'alert執行失敗' && l[1] === boom).length, want.length > 0 ? 1 : 0, k)
            }
            assert.equal(env.rejections.length, 0)
        })

        it(`R4-3 setProg${how}: 不reject, 下載照常, 同次下載只顯示一次, 沒有未處理之拒絕`, async function() {
            let ps = []
            let setProg = (v) => {
                ps.push(v)
                return bad()
            }
            let vo = mkVo({
                downloadFileById: (id, funProg) => {
                    funProg({ prog: 50, m: 'download' })
                    return file()
                },
            })
            let rs = runs(WUiDwload(vo, ns), setProg)
            for (let [k, want] of [['fileOk', [0, 50, null]], ['fileFail', [0, null]]]) {
                env.logs.length = 0
                env.downloads.length = 0
                ps = []
                assert.equal(await rs[k](), undefined, k)
                await env.tick()
                assert.deepEqual(ps, want, k)
                assert.deepEqual(env.downloads.map((d) => d.name), kpDownload[k], k)
                assert.equal(env.logs.filter((l) => l[0] === 'setProg執行失敗' && l[1] === boom).length, 1, k)
            }
            assert.equal(env.rejections.length, 0)
        })

    }

    it('R4-4 三種函數皆失敗時各顯示一次, 不互相遮蔽', async function() {
        let bad = kpBad.同步拋錯
        await WUiDwload(mkVo({ updateLoading: bad, alert: bad }), ns).downloadFile({ id: 'f' }, bad, ld)
        assert.deepEqual(env.logs.map((l) => l[0]).sort(), ['alert執行失敗', 'setProg執行失敗', 'updateLoading執行失敗'])
        assert.equal(env.downloads.length, 1)
    })

    it('R4-5 console.log本身失敗亦不reject', async function() {
        let rs = runs(WUiDwload(mkVo(), ns), null)
        console.log = () => {
            throw boom
        }
        for (let [k, run] of Object.entries(rs)) {
            assert.equal(await run(), undefined, k)
        }
    })

    it('R1-1 downloadFileById拋錯、拒絕(含以undefined拒絕): 不reject, 提示下載失敗, 原因以console.log顯示', async function() {
        for (let useDownloadStream of [true, false]) {
            for (let [f, reason] of [
                [kpBad.同步拋錯, boom],
                [kpBad.非同步拒絕, boom],
                [() => Promise.reject(undefined), undefined], // eslint-disable-line prefer-promise-reject-errors
            ]) {
                env.evs.length = 0
                env.logs.length = 0
                assert.equal(await WUiDwload(mkVo({ downloadFileById: f }), { useDownloadStream }).downloadFile({ id: 'f' }), undefined)
                assert.deepEqual(env.evs, [['alert', '開始下載檔案: f', { type: 'infor' }], ['alert', '下載檔案失敗: f', { type: 'error' }]])
                assert.deepEqual(env.logs, [[reason]])
            }
        }
    })

    it('R1-2 任何輸入皆不reject, 且沒有下載', async function() {
        let rv = Proxy.revocable({}, {})
        rv.revoke()
        let bad = {}
        for (let k of ['id', 'fileName', 'name', 'innerText', 'nodeType', 'length']) {
            Object.defineProperty(bad, k, {
                enumerable: true,
                get: () => {
                    throw boom
                },
            })
        }
        let w = WUiDwload(mkVo(), ns)
        for (let v of [undefined, null, 0, NaN, '', 'x', true, Symbol('s'), 5n, () => {}, new Map(), rv.proxy, bad]) {
            assert.equal(await w.downloadPic(v, v), undefined)
            assert.equal(await w.downloadLtdt(v, v), undefined)
            assert.equal(await w.downloadLtdt([v], 'p'), undefined)
            assert.equal(await w.downloadLtdt([{ a: 1 }], typeof v === 'object' && v !== null ? v : 5), undefined)
            assert.equal(await w.downloadFile(v, v), undefined)
        }
        await env.tick()
        assert.equal(env.rejections.length, 0)
        assert.equal(env.downloads.length, 0)
        assert.equal(env.evs.filter((e) => e[0] === 'alert' && e[1] === '下載檔案失敗').length, 13)
    })

    it('R1-3 沒有updateLoading、alert、setProg(含vo為null)時照常執行', async function() {
        let rs = runs(WUiDwload({ downloadFileById: file }, ns), undefined)
        for (let [k, run] of Object.entries(rs)) {
            env.downloads.length = 0
            assert.equal(await run(), undefined, k)
            assert.deepEqual(env.downloads.map((d) => d.name), kpDownload[k], k)
        }
        for (let vo of [undefined, null]) {
            env.downloads.length = 0
            await WUiDwload(vo).downloadLtdt([], 'p', ld)
            assert.deepEqual(env.downloads.map((d) => d.name), ['p.xlsx'])
        }
        await env.tick()
        assert.equal(env.rejections.length, 0)
        assert.ok(env.logs.every((l) => !/執行失敗/.test(String(l[0]))))
    })

    it('R3-1 vo之函數以vo為this呼叫(含繼承之方法), 引數原樣傳入', async function() {
        class Base {

            constructor() {
                this.calls = []
            }

            updateLoading(...args) {
                this.calls.push(['updateLoading', args])
            }

            alert(...args) {
                this.calls.push(['alert', args])
            }

            downloadFileById(...args) {
                this.calls.push(['downloadFileById', args.length, args[0], typeof args[1]])
                return file()
            }

        }
        let vo = new Base()
        await WUiDwload(vo, ns).downloadFile({ id: 'f' }, null, ld)
        assert.deepEqual(vo.calls, [
            ['alert', ['開始下載檔案: f', { type: 'infor' }]],
            ['updateLoading', [true]],
            ['downloadFileById', 2, 'f', 'function'],
            ['alert', ['下載檔案成功: f']],
            ['updateLoading', [false]],
        ])
        assert.deepEqual(env.logs, [])
    })

    it('R3-2 鍵為路徑者以其上一層物件為this; vo直接掛有同名之鍵(含點號)者以vo為this', async function() {
        let calls = []
        let f = function(...args) {
            calls.push([this.name, args[0]])
        }
        let vo = { name: 'vo', f, $ui: { name: 'ui', deep: { name: 'deep', f }, f } }
        vo['a.b'] = f
        let w = (keyFunAlert) => WUiDwload(vo, { keyFunAlert }).downloadLtdt(null, 'p', { useUpdateLoading: false })
        await w('$ui.f')
        await w('$ui.deep.f')
        await w('a.b')
        await w('[f]') //只有一層之路徑, 上一層物件即vo
        assert.deepEqual(calls, [['ui', '無法下載數據'], ['deep', '無法下載數據'], ['vo', '無法下載數據'], ['vo', '無法下載數據']])
    })

    it('R3-3 函數於呼叫當下自vo取得, 建立後才掛載或換新者有效', async function() {
        let vo = {}
        let w = WUiDwload(vo)
        vo.alert = (m) => env.evs.push(['a1', m])
        await w.downloadLtdt(null, 'p', ld)
        vo.alert = (m) => env.evs.push(['a2', m])
        vo.updateLoading = (v) => {
            env.evs.push(['loading', v])
            vo.updateLoading = (v) => env.evs.push(['loading2', v])
        }
        await w.downloadLtdt(null, 'p', ld)
        assert.deepEqual(env.evs, [['a1', '無法下載數據'], ['loading', true], ['a2', '無法下載數據'], ['loading2', false]])
    })

    it('R3-5 取檔函數於呼叫當下自vo取得, 建立後才掛載或換新者有效, 移除者提示失敗', async function() {
        let vo = {}
        let w = WUiDwload(vo)
        let gets = []
        vo.alert = (m) => env.evs.push(m)
        await w.downloadFile({ id: 'x' })
        assert.deepEqual(env.evs, ['開始下載檔案: x', '下載檔案失敗: x'], '前提: 尚未掛載')
        vo.downloadFileById = (id) => {
            gets.push(['f1', id])
        }
        env.evs.length = 0
        await w.downloadFile({ id: 'x' })
        assert.deepEqual([gets, env.evs], [[['f1', 'x']], ['開始下載檔案: x']], 'stream下載(預設)不提示成功')
        vo.downloadFileById = (id) => {
            gets.push(['f2', id])
        }
        await w.downloadFile({ id: 'y' })
        assert.deepEqual(gets, [['f1', 'x'], ['f2', 'y']])
        delete vo.downloadFileById
        env.evs.length = 0
        await w.downloadFile({ id: 'z' })
        assert.deepEqual([gets.length, env.evs], [2, ['開始下載檔案: z', '下載檔案失敗: z']])
    })

    it('R5-1 單一下載之次序: setProg(0)最先, 其後開始提示、loading、下載、結果提示、setProg(null)、loading結束', async function() {
        let vo = mkVo({
            downloadFileById: (id, funProg) => {
                env.evs.push(['get', id])
                funProg({ prog: 30, m: 'upload' })
                funProg({ prog: 40, m: 'download' })
                funProg()
                funProg({ prog: 100, m: 'download' })
                return file()
            },
        })
        let setProg = (v) => env.evs.push(['prog', v])
        let pm = WUiDwload(vo, ns).downloadFile({ id: 'f' }, setProg, ld)

        //setProg(0)於呼叫當下即發, 不受timeDelay影響
        assert.deepEqual(env.evs, [['prog', 0], ['alert', '開始下載檔案: f', { type: 'infor' }], ['loading', true]])
        await pm
        assert.deepEqual(env.evs.slice(3), [['get', 'f'], ['prog', 40], ['prog', 100], ['download', 'r.txt'], ['alert', '下載檔案成功: f', undefined], ['prog', null], ['loading', false]])
    })

    it('R5-2 並行下載(含不同函數): 第一個開始才顯示loading, 最後一個結束才隱藏; setProg屬各次呼叫', async function() {
        let gates = {}
        let vo = mkVo({
            downloadFileById: (id) => new Promise((resolve, reject) => {
                gates[id] = { resolve, reject }
            }),
        })
        let w = WUiDwload(vo)
        let o = { ...ld, useAlert: false }
        let p1 = w.downloadFile({ id: '1' }, (v) => env.evs.push(['p1', v]), o)
        let p2 = w.downloadFile({ id: '2' }, (v) => env.evs.push(['p2', v]), o)
        let p3 = w.downloadLtdt(null, 'p', o)
        await p3
        while (!gates[1] || !gates[2]) {
            await env.tick()
        }
        assert.deepEqual(env.evs, [['p1', 0], ['loading', true], ['p2', 0]])
        gates[1].reject(boom)
        await p1
        assert.deepEqual(env.evs.slice(3), [['p1', null]])
        gates[2].resolve()
        await p2
        assert.deepEqual(env.evs.slice(4), [['p2', null], ['loading', false]])

        //全部結束後再下載者重新顯示與隱藏
        env.evs.length = 0
        await w.downloadLtdt([], 'p', o)
        assert.deepEqual(env.evs, [['loading', true], ['download', 'p.xlsx'], ['loading', false]])
    })

    it('R5-3 未使用loading之下載不計入, 不同實例各自計數', async function() {
        let gate
        let vo = mkVo({
            downloadFileById: () => new Promise((resolve) => {
                gate = resolve
            }),
        })
        let w = WUiDwload(vo)
        let p1 = w.downloadFile({ id: '1' }, null, { useAlert: false })
        assert.deepEqual(env.evs, [])
        await w.downloadLtdt([], 'p', ld)
        assert.deepEqual(env.evs, [['loading', true], ['download', 'p.xlsx'], ['loading', false]])
        gate()
        await p1
        env.evs.length = 0
        await Promise.all([w, WUiDwload(vo)].map((x) => x.downloadLtdt([], 'p', ld)))
        assert.equal(env.evs.filter((e) => e[0] === 'loading' && e[1] === true).length, 2)
        assert.equal(env.evs.filter((e) => e[0] === 'loading' && e[1] === false).length, 2)
    })

})
