import assert from 'assert/strict'
import fakeBrowser from './tools/fakeBrowser.mjs'
import { loadSrc } from './tools/srcDir.mjs'


//unit-downloadFile: downloadFile之檢查、提示名稱、存檔與開分頁
//斷言對應規則帳本(sgud/rule/rulebook.md)之R9(檢查與提示)、R10(開分頁)
describe('unit-downloadFile', function() {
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

    let u8a = new Uint8Array([0, 65, 255, 10])
    let ns = { useDownloadStream: false }
    let nv = { ...ns, useDownloadBrowserView: true }

    //mk, 取檔函數回傳r之實例
    let mk = (r, opt = ns) => WUiDwload({
        alert: (m, t) => env.evs.push(['alert', m, t]),
        downloadFileById: (id) => {
            env.evs.push(['get', id])
            return r
        },
    }, opt)
    let file = (o = {}) => ({ fileName: 'r.txt', u8a, type: 'text/plain', ...o })
    let bytesOf = async (d) => Buffer.from(await d.blob.arrayBuffer()).toString('hex')

    it('R9-1 非stream下載: 以回傳之檔名與內容存檔, 內容之位元組不變, 取檔函數可直接回傳、以Promise回傳或回傳帶then函數之物件', async function() {
        for (let r of [file(), Promise.resolve(file()), { then: (f) => f(file()) }]) {
            env.evs.length = 0
            env.downloads.length = 0
            await mk(r).downloadFile({ id: 'f' })
            assert.deepEqual(env.evs, [
                ['alert', '開始下載檔案: f', { type: 'infor' }],
                ['get', 'f'],
                ['download', 'r.txt'],
                ['alert', '下載檔案成功: f', undefined],
            ])
            assert.equal(await bytesOf(env.downloads[0]), Buffer.from(u8a).toString('hex'))
        }
    })

    it('R9-2 開始、成功與失敗之提示使用同一名稱: 依序取keyFileName所指欄位、name、id之第一個有效者', async function() {
        for (let [f, o, name] of [
            [{ id: 'i', fileName: 'F', name: 'N' }, {}, 'F'],
            [{ id: 'i', name: 'N' }, {}, 'N'],
            [{ id: 'i' }, {}, 'i'],
            [{ id: 'i', fileName: '', name: null }, {}, 'i'],
            [{ id: 'i', fileName: {}, name: 'N' }, {}, 'N'],
            [{ id: 'i', fileName: 'F', name: 'N', title: 'T' }, { keyFileName: 'title' }, 'T'],
            [{ id: 'i', fileName: 'F', name: 'N' }, { keyFileName: 'title' }, 'N'],
            [{ id: 0 }, {}, '0'],
        ]) {
            for (let [r, last] of [[{ ...file(), title: 'r.txt' }, '下載檔案成功'], [null, '下載檔案失敗']]) {
                env.evs.length = 0
                await mk(r).downloadFile(f, null, o)
                assert.deepEqual(env.evs.filter((e) => e[0] === 'alert').map((e) => e[1]), [`開始下載檔案: ${name}`, `${last}: ${name}`])
            }
        }
    })

    it('R9-3 file各欄位於呼叫當下各讀一次, 其後改寫file不影響取檔之主鍵與提示', async function() {
        for (let keyFileName of ['fileName', 'name', 'id']) {
            let ns = {}
            let kp = { id: 'i', fileName: 'F', name: 'N' }
            let f = {}
            for (let k of Object.keys(kp)) {
                Object.defineProperty(f, k, {
                    get: () => {
                        ns[k] = (ns[k] || 0) + 1
                        return kp[k]
                    },
                })
            }
            env.evs.length = 0
            let pm = mk(file({ name: 'r', id: 'r' })).downloadFile(f, null, { keyFileName, useUpdateLoading: true, timeDelay: 0 })
            assert.ok(Object.values(ns).every((n) => n === 1), JSON.stringify(ns))
            let want = kp[keyFileName]
            kp = { id: 'i2', fileName: 'F2', name: 'N2' }
            await pm
            assert.ok(Object.values(ns).every((n) => n === 1), JSON.stringify(ns))
            assert.deepEqual(env.evs.filter((e) => e[0] !== 'download').map((e) => e[1]), [`開始下載檔案: ${want}`, 'i', `下載檔案成功: ${want}`])
        }
    })

    it('R9-4 id: 非空字串與有限數字(含0)原樣交給取檔函數, 其餘不取檔並提示失敗', async function() {
        for (let id of ['f', ' ', 0, 123, -1, 1.5]) {
            env.evs.length = 0
            await mk(file()).downloadFile({ id })
            assert.deepEqual(env.evs.filter((e) => e[0] === 'get'), [['get', id]])
            assert.equal(env.evs.at(-1)[1], `下載檔案成功: ${id}`)
        }
        for (let id of [undefined, null, '', NaN, Infinity, true, {}, ['a'], 5n]) {
            env.evs.length = 0
            env.logs.length = 0
            let f = { id, fileName: 'F' }
            await mk(file()).downloadFile(f)
            assert.deepEqual(env.evs, [['alert', '開始下載檔案: F', { type: 'infor' }], ['alert', '下載檔案失敗: F', { type: 'error' }]])
            assert.deepEqual(env.logs, [['無檔案主鍵', f], ['無檔案主鍵']])
        }
    })

    it('R9-5 file之其他欄位讀取拋錯視為沒有該欄位, id有效仍下載', async function() {
        let f = { id: 'i' }
        for (let k of ['fileName', 'name']) {
            Object.defineProperty(f, k, {
                get: () => {
                    throw new Error('no')
                },
            })
        }
        await mk(file()).downloadFile(f)
        assert.equal(env.downloads.length, 1)
        assert.equal(env.evs.at(-1)[1], '下載檔案成功: i')
    })

    it('R9-6 vo沒有取檔函數(未掛載、非函數、路徑不存在): 不論是否stream皆提示失敗, 原因以console.log顯示', async function() {
        for (let useDownloadStream of [true, false]) {
            for (let [vo, key] of [[{}, undefined], [{ downloadFileById: 'x' }, undefined], [{ downloadFileById: null }, undefined], [{ downloadFileById: () => file() }, '$api.dw']]) {
                env.evs.length = 0
                env.logs.length = 0
                await WUiDwload({ ...vo, alert: (m, t) => env.evs.push([m, t]) }, { useDownloadStream, keyFunDownloadFileById: key }).downloadFile({ id: 'f' })
                assert.deepEqual(env.evs, [['開始下載檔案: f', { type: 'infor' }], ['下載檔案失敗: f', { type: 'error' }]])
                assert.deepEqual(env.logs, [['無下載檔案函數']])
            }
        }
    })

    it('R9-7 檔名、內容與類型任一無效: 不下載也不開分頁, 提示失敗, 原因與回傳內容以console.log顯示', async function() {
        for (let [r, reason] of [
            [undefined, '無檔案名稱主鍵'],
            [null, '無檔案名稱主鍵'],
            ['x', '無檔案名稱主鍵'],
            [{ u8a, type: 'text/plain' }, '無檔案名稱主鍵'],
            [file({ fileName: '' }), '無檔案名稱'],
            [file({ fileName: 5 }), '無檔案名稱'],
            [file({ u8a: undefined }), '無檔案內容'],
            [file({ u8a: [65] }), '無檔案內容'],
            [file({ u8a: 'x' }), '無檔案內容'],
            [file({ type: undefined }), '無檔案類型'],
            [file({ type: '' }), '無檔案類型'],
            [file({ type: 5 }), '無檔案類型'],
        ]) {
            env.evs.length = 0
            env.logs.length = 0
            await mk(r, nv).downloadFile({ id: 'f' })
            assert.deepEqual(env.evs, [['alert', '開始下載檔案: f', { type: 'infor' }], ['get', 'f'], ['alert', '下載檔案失敗: f', { type: 'error' }]])
            assert.equal(env.logs.length, 2)
            assert.equal(env.logs[0][0], reason)
            assert.ok(env.logs[0][1] === r)
            assert.deepEqual(env.logs[1], [reason])
        }
    })

    it('R9-8 未使用useDownloadBrowserView時不要求類型', async function() {
        await mk(file({ type: undefined })).downloadFile({ id: 'f' })
        assert.equal(env.downloads.length, 1)
        assert.equal(env.evs.at(-1)[1], '下載檔案成功: f')
    })

    it('R9-9 stream下載: 不檢查也不存檔回傳內容, 只提示開始; 取檔函數完成後才結束', async function() {
        let done = false
        let r = (async () => {
            await env.tick()
            done = true
        })()
        await mk(r, { useDownloadBrowserView: true }).downloadFile({ id: 'f' })
        assert.equal(done, true)
        assert.deepEqual(env.evs, [['alert', '開始下載檔案: f', { type: 'infor' }], ['get', 'f']])
        assert.deepEqual(env.logs, [])
    })

    it('R9-10 useAlert為false時全部不提示, 下載照常', async function() {
        for (let [r, n] of [[file(), 1], [null, 0]]) {
            env.evs.length = 0
            env.downloads.length = 0
            await mk(r).downloadFile({ id: 'f' }, null, { useAlert: false })
            assert.deepEqual(env.evs.filter((e) => e[0] === 'alert'), [])
            assert.equal(env.downloads.length, n)
        }
    })

    it('R10-1 類型在清單內: 先存檔再開分頁, 分頁之內容與類型同檔案, 其後提示成功', async function() {
        let blob
        env.setOpen((url, b) => {
            blob = b
            return {}
        })
        await mk(file(), nv).downloadFile({ id: 'f' })
        assert.deepEqual(env.evs.map((e) => e.slice(0, 2)), [['alert', '開始下載檔案: f'], ['get', 'f'], ['download', 'r.txt'], ['open'], ['alert', '下載檔案成功: f']])
        assert.equal(blob.type, 'text/plain')
        assert.equal(Buffer.from(await blob.arrayBuffer()).toString('hex'), Buffer.from(u8a).toString('hex'))
    })

    it('R10-2 類型不在清單內: 只存檔不開分頁, 提示成功', async function() {
        await mk(file({ type: 'application/zip' }), nv).downloadFile({ id: 'f' })
        assert.deepEqual(env.evs.map((e) => e.slice(0, 2)), [['alert', '開始下載檔案: f'], ['get', 'f'], ['download', 'r.txt'], ['alert', '下載檔案成功: f']])
    })

    it('R10-3 分頁被攔截或開啟拋錯: 下載仍算成功, 另以獨立訊息提示無法開啟分頁, 不提示下載失敗', async function() {
        for (let [f, reason] of [
            [() => null, 'window.open was blocked'],
            [() => {
                throw new Error('x')
            }, 'can not open window'],
        ]) {
            env.evs.length = 0
            env.logs.length = 0
            env.setOpen(f)
            await mk(file(), nv).downloadFile({ id: 'f' })
            assert.deepEqual(env.evs.slice(2), [['download', 'r.txt'], ['open'], ['alert', '下載檔案成功: f', undefined], ['alert', '無法開啟分頁: f', { type: 'warning' }]])
            assert.deepEqual(env.logs.map((l) => l[0].message), [reason])
        }
    })

})
