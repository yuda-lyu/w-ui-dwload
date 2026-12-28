import assert from 'assert/strict'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import fakeBrowser from './tools/fakeBrowser.mjs'
import { loadSrc } from './tools/srcDir.mjs'


//unit-options: 建立函數與三個下載函數之設定物件
//斷言對應規則帳本(sgud/rule/rulebook.md)之R2
describe('unit-options', function() {
    let WUiDwload
    let env

    before(async function() {
        WUiDwload = await loadSrc()
    })

    beforeEach(function() {
        env = fakeBrowser()
        getOptReader.resetWarned() //同一則提示每行程只出現一次, 重設後各案不受先前已提示者影響
    })

    afterEach(function() {
        env.restore()
    })

    let nl = { useUpdateLoading: false }
    let u8a = new Uint8Array([65, 66])

    //mkVo, 各函數之呼叫記於evs
    let mkVo = (o = {}) => ({
        updateLoading: (v) => env.evs.push(['loading', v]),
        alert: (m, t) => env.evs.push(['alert', m, t]),
        downloadFileById: () => ({ fileName: 'r.txt', u8a, type: 'text/plain' }),
        ...o,
    })
    let alerts = () => env.evs.filter((v) => v[0] === 'alert').map((v) => v[1])

    it('R2-1 三個函數鍵: 未給用預設鍵, 給了非空字串即用該鍵, 空字串與非字串改用預設鍵', async function() {
        for (let [opt, keys] of [
            [undefined, ['downloadFileById', 'updateLoading', 'alert']],
            [{ keyFunDownloadFileById: 'dw', keyFunUpdateLoading: 'ld', keyFunAlert: 'al' }, ['dw', 'ld', 'al']],
            [{ keyFunDownloadFileById: '', keyFunUpdateLoading: 5, keyFunAlert: null }, ['downloadFileById', 'updateLoading', 'alert']],
        ]) {
            let calls = []
            let vo = Object.fromEntries(keys.map((k) => [k, () => {
                calls.push(k)
            }]))
            await WUiDwload(vo, opt).downloadFile({ id: 'f' }, null, { useUpdateLoading: true, timeDelay: 0 })
            assert.deepEqual(calls, [keys[2], keys[1], keys[0], keys[1]])
        }
    })

    it('R2-2 useDownloadStream預設true(不存檔也不提示成功), 只有布林值false才由本套件存檔', async function() {
        for (let [v, n] of [[undefined, 0], [true, 0], ['false', 0], [0, 0], [false, 1]]) {
            env.evs.length = 0
            await WUiDwload(mkVo(), { useDownloadStream: v }).downloadFile({ id: 'f' })
            assert.equal(env.evs.filter((e) => e[0] === 'download').length, n, String(v))
            assert.equal(alerts().length, 1 + n, String(v))
        }
    })

    it('R2-3 useDownloadBrowserView預設false, 只有布林值true才開分頁', async function() {
        for (let [v, n] of [[undefined, 0], [false, 0], ['true', 0], [1, 0], [true, 1]]) {
            env.evs.length = 0
            await WUiDwload(mkVo(), { useDownloadStream: false, useDownloadBrowserView: v }).downloadFile({ id: 'f' })
            assert.equal(env.evs.filter((e) => e[0] === 'open').length, n, String(v))
        }
    })

    //openedOf, 逐一以各類型下載, 回傳有開分頁之類型
    let openedOf = async (w, types, setType) => {
        let rs = []
        for (let t of types) {
            env.evs.length = 0
            setType(t)
            await w.downloadFile({ id: 'f' })
            assert.equal(env.evs.filter((e) => e[0] === 'download').length, 1, t)
            if (env.evs.some((e) => e[0] === 'open')) {
                rs.push(t)
            }
        }
        return rs
    }

    let typesDef = ['text/plain', 'application/rtf', 'application/json', 'text/csv', 'text/html', 'text/xml', 'application/xml', 'application/pdf', 'image/png', 'image/jpg', 'image/jpeg', 'image/gif', 'image/bmp', 'image/svg+xml', 'image/webp', 'audio/mpeg', 'video/mpeg', 'video/mp4', 'video/webm']

    it('R2-4 browserViewTypes: 非陣列用預設清單, 空陣列全部不開分頁, 非字串或空字串之項只略過該項', async function() {
        let all = [...typesDef, 'application/zip', 'a/b']
        for (let [v, want] of [
            [undefined, typesDef],
            [null, typesDef],
            ['text/plain', typesDef],
            [{ 0: 'a/b', length: 1 }, typesDef],
            [[], []],
            [[''], []],
            [[null, 'a/b', '', 5, 'text/csv'], ['text/csv', 'a/b']],
        ]) {
            let type
            let w = WUiDwload(mkVo({ downloadFileById: () => ({ fileName: 'r', u8a, type }) }), { useDownloadStream: false, useDownloadBrowserView: true, browserViewTypes: v })
            assert.deepEqual(await openedOf(w, all, (t) => {
                type = t
            }), want, JSON.stringify(v))
        }
    })

    it('R2-5 browserViewTypes採呼叫當下內容之副本, 其後改寫原陣列不影響', async function() {
        let types = ['text/plain']
        let type
        let w = WUiDwload(mkVo({ downloadFileById: () => ({ fileName: 'r', u8a, type }) }), { useDownloadStream: false, useDownloadBrowserView: true, browserViewTypes: types })
        types.push('text/html')
        types.shift()
        assert.deepEqual(await openedOf(w, ['text/plain', 'text/html'], (t) => {
            type = t
        }), ['text/plain'])
    })

    //各文字選項: [鍵, 預設, 觸發方式], 觸發後該文字須出現於提示或console.log
    let file = (o) => mkVo({ downloadFileById: () => o })
    let ns = { useDownloadStream: false }
    let kpText = [
        ['textErrorDownloadImage', '無法下載圖片', (o) => WUiDwload(mkVo(), o).downloadPic(null, 'p', nl)],
        ['textErrorDownloadLtdt', '無法下載數據', (o) => WUiDwload(mkVo(), o).downloadLtdt(null, 'p', nl)],
        ['textErrorBrowserView', '無法開啟分頁', (o) => {
            env.setOpen(() => null)
            return WUiDwload(mkVo(), { ...o, ...ns, useDownloadBrowserView: true }).downloadFile({ id: 'f' })
        }],
        ['textInvalidElePic', 'elePic非元素', (o) => WUiDwload(mkVo(), o).downloadPic(null, 'p', nl)],
        ['textInvalidEleName', 'eleName非元素或字串', (o) => WUiDwload(mkVo(), o).downloadLtdt([], 5, nl)],
        ['textInvalidLtdt', 'ltdt非陣列', (o) => WUiDwload(mkVo(), o).downloadLtdt(null, 'p', nl)],
        ['textInvalidFunDownloadFileById', '無下載檔案函數', (o) => WUiDwload({}, o).downloadFile({ id: 'f' })],
        ['textInvalidFileId', '無檔案主鍵', (o) => WUiDwload(mkVo(), o).downloadFile({})],
        ['textInvalidKeyFilename', '無檔案名稱主鍵', (o) => WUiDwload(file({ u8a }), { ...o, ...ns }).downloadFile({ id: 'f' })],
        ['textInvalidFilename', '無檔案名稱', (o) => WUiDwload(file({ fileName: '', u8a }), { ...o, ...ns }).downloadFile({ id: 'f' })],
        ['textInvalidFileU8a', '無檔案內容', (o) => WUiDwload(file({ fileName: 'r', u8a: [1] }), { ...o, ...ns }).downloadFile({ id: 'f' })],
        ['textInvalidFileType', '無檔案類型', (o) => WUiDwload(file({ fileName: 'r', u8a }), { ...o, ...ns, useDownloadBrowserView: true }).downloadFile({ id: 'f' })],
        ['textDownloadingFile', '開始下載檔案', (o) => WUiDwload(mkVo(), o).downloadFile({ id: 'f' })],
        ['textDownloadFileSuccessfully', '下載檔案成功', (o) => WUiDwload(mkVo(), { ...o, ...ns }).downloadFile({ id: 'f' })],
        ['textDownloadFileFailed', '下載檔案失敗', (o) => WUiDwload(mkVo(), o).downloadFile({})],
    ]

    for (let [key, def, run] of kpText) {
        it(`R2-6 ${key}: 未給或無效用預設文字, 給了非空字串即用該文字`, async function() {
            for (let [v, want] of [[undefined, def], ['', def], [5, def], [`c-${key}`, `c-${key}`]]) {
                env.evs.length = 0
                env.logs.length = 0
                await run({ [key]: v })
                let ts = [...alerts().map((t) => t.replace(/: f$/, '')), ...env.logs.flat()]
                assert.ok(ts.includes(want), `${String(v)} => ${JSON.stringify(ts)}`)
                if (want !== def) {
                    assert.ok(!ts.includes(def))
                }
            }
        })
    }

    it('R2-7 scale: 大於0之有限數與數字字串照用(小於1者以1輸出), 其餘用預設3', async function() {
        for (let [v, want] of [[undefined, 3], [2, 2], ['2', 2], [1.5, 1.5], [1, 1], [0.5, 1], [0, 3], [-1, 3], [NaN, 3], [Infinity, 3], ['x', 3], [true, 3]]) {
            env.shots.length = 0
            await WUiDwload(mkVo()).downloadPic(env.ele('width: 1px'), 'p', { ...nl, scale: v })
            assert.equal(env.shots.length, 1)
            assert.equal(env.shots[0].scale, want, String(v))
        }
    })

    it('R2-8 timeDelay: 0以上之整數與數字字串照用, 其餘用預設500; 三個下載函數相同, 且useUpdateLoading為false時不延遲', async function() {
        let w = WUiDwload(mkVo())
        let kp = {
            downloadPic: (o) => w.downloadPic(env.ele(), 'p', o),
            downloadLtdt: (o) => w.downloadLtdt([], 'p', o),
            downloadFile: (o) => w.downloadFile({ id: 'f' }, null, o),
        }
        for (let [name, run] of Object.entries(kp)) {
            for (let [v, want] of [[undefined, 500], [0, 0], [20, 20], ['30', 30], [-1, 500], [1.5, 500], [NaN, 500], [Infinity, 500], [2147483648, 500], ['x', 500]]) {
                env.delays.length = 0
                await run({ useUpdateLoading: true, timeDelay: v })
                assert.deepEqual(env.delays.slice(0, 1), [want], `${name} ${String(v)}`)
            }
            env.delays.length = 0
            await run({ useUpdateLoading: false, timeDelay: 77 })
            assert.ok(!env.delays.includes(77), name)
        }
    })

    it('R2-9 useUpdateLoading預設: downloadPic與downloadLtdt為true, downloadFile為false; 非布林值用預設', async function() {
        let w = WUiDwload(mkVo())
        for (let [run, def] of [
            [(o) => w.downloadPic(env.ele(), 'p', o), true],
            [(o) => w.downloadLtdt([], 'p', o), true],
            [(o) => w.downloadFile({ id: 'f' }, null, o), false],
        ]) {
            for (let [v, want] of [[undefined, def], ['x', def], [null, def], [true, true], [false, false]]) {
                env.evs.length = 0
                await run({ useUpdateLoading: v, timeDelay: 0 })
                assert.deepEqual(env.evs.filter((e) => e[0] === 'loading').map((e) => e[1]), want ? [true, false] : [], String(v))
            }
        }
    })

    it('R2-10 useAlert預設true, 只有布林值false才不提示', async function() {
        let w = WUiDwload(mkVo())
        for (let run of [
            (o) => w.downloadPic(null, 'p', o),
            (o) => w.downloadLtdt(null, 'p', o),
            (o) => w.downloadFile({}, null, o),
        ]) {
            for (let [v, want] of [[undefined, true], ['x', true], [true, true], [false, false]]) {
                env.evs.length = 0
                await run({ ...nl, useAlert: v })
                assert.equal(alerts().length > 0, want, String(v))
            }
        }
    })

    it('R2-11 nameSheet預設data, 給了非空字串即用; keyFileName預設fileName, 給了非空字串即用於回傳之檔案物件', async function() {
        let { default: readXlsx } = await import('wsemi/src/getDataFromExcelFileU8Arr.mjs')
        for (let [v, want] of [[undefined, 'data'], ['', 'data'], ['s1', 's1']]) {
            env.downloads.length = 0
            await WUiDwload(mkVo()).downloadLtdt([{ a: 1 }], 'p', { ...nl, nameSheet: v })
            let r = await readXlsx(new Uint8Array(await env.downloads[0].blob.arrayBuffer()), { fmt: 'array', valueToString: false })
            assert.equal(r[0].sheetname, want)
        }
        for (let [v, want] of [[undefined, 'r1'], ['', 'r1'], ['nm', 'r2']]) {
            env.downloads.length = 0
            await WUiDwload(file({ fileName: 'r1', nm: 'r2', u8a }), ns).downloadFile({ id: 'f' }, null, { keyFileName: v })
            assert.deepEqual(env.downloads.map((d) => d.name), [want])
        }
    })

    it('R2-12 設定物件於入口讀畢: 呼叫後改寫設定物件不影響該次下載, 各鍵只讀一次', async function() {
        let nr = 0
        let o = { useUpdateLoading: true, timeDelay: 0, useAlert: true }
        Object.defineProperty(o, 'defName', {
            enumerable: true,
            get: () => {
                nr++
                return `n${nr}`
            },
        })
        let pm = WUiDwload(mkVo()).downloadLtdt([], '', o)
        assert.equal(nr, 1)
        o.useAlert = false
        await pm
        assert.equal(nr, 1)
        assert.deepEqual(env.downloads.map((d) => d.name), ['n1.xlsx'])

        let om = { textDownloadingFile: 'T1' }
        let w = WUiDwload(mkVo(), om)
        om.textDownloadingFile = 'T2'
        await w.downloadFile({ id: 'f' })
        assert.deepEqual(alerts(), ['T1: f'])
    })

    it('R2-13 設定物件非一般物件、已撤銷或讀取拋錯時視為未給, 不拋錯也不reject', async function() {
        let bad = {}
        for (let k of ['keyFunAlert', 'timeDelay', 'useAlert', 'defName', 'browserViewTypes', 'debug']) {
            Object.defineProperty(bad, k, {
                enumerable: true,
                get: () => {
                    throw new Error('no')
                },
            })
        }
        let rv = Proxy.revocable({}, {})
        rv.revoke()
        for (let o of [null, 5, 'x', [], () => {}, rv.proxy, bad]) {
            env.evs.length = 0
            let w = WUiDwload(mkVo(), o)
            assert.equal(await w.downloadPic(null, 'p', o), undefined)
            assert.equal(await w.downloadLtdt(null, 'p', o), undefined)
            assert.equal(await w.downloadFile({}, null, o), undefined)
            assert.deepEqual(alerts(), ['無法下載圖片', '無法下載數據', '開始下載檔案', '下載檔案失敗'])
        }
        await env.tick()
        assert.equal(env.rejections.length, 0)
    })

    it('R2-14 debug為true時提示無效值與未宣告之鍵, 未給debug或非true時不提示', async function() {
        let msgs = []
        let funLog = (msg) => msgs.push(msg)

        //各選項: [無效值, 須為何值, 所採之預設]
        let str = (def) => [1, 'a non-empty string', `'${def}'`]
        let bol = (def) => [1, 'a boolean', def]
        let timeDelay = [-1, 'an integer from 0 to 2147483647', '500']
        let bads = [
            [(o) => WUiDwload(mkVo(), o), {
                keyFunDownloadFileById: str('downloadFileById'),
                keyFunUpdateLoading: str('updateLoading'),
                keyFunAlert: str('alert'),
                useDownloadStream: bol('true'),
                useDownloadBrowserView: bol('false'),
                browserViewTypes: [1, 'an array', 'built-in types'],
                ...Object.fromEntries(kpText.map(([k, def]) => [k, str(def)])),
            }, 'w-ui-dwload'],
            [(o) => WUiDwload(mkVo()).downloadPic(null, 'p', o), { scale: [0, 'a number greater than 0', '3'], timeDelay, defName: str('pic'), useAlert: bol('true'), useUpdateLoading: bol('true') }, 'w-ui-dwload downloadPic'],
            [(o) => WUiDwload(mkVo()).downloadLtdt(null, 'p', o), { nameSheet: str('data'), timeDelay, defName: str('table'), useAlert: bol('true'), useUpdateLoading: bol('true') }, 'w-ui-dwload downloadLtdt'],
            [(o) => WUiDwload(mkVo()).downloadFile({}, null, o), { keyFileName: str('fileName'), timeDelay, useAlert: bol('true'), useUpdateLoading: bol('false') }, 'w-ui-dwload downloadFile'],
        ]
        for (let [run, kp, tag] of bads) {
            let o = Object.fromEntries(Object.entries(kp).map(([k, v]) => [k, v[0]]))

            //未給debug或非true
            for (let debug of [undefined, false, 'true', 1]) {
                msgs = []
                await run({ ...o, unknown1: 1, debug, funLog })
                assert.deepEqual(msgs, [])
            }

            //無效值與未宣告之鍵各提示一則, 訊息指出是哪個函數之哪個鍵、須為何值與所採之預設
            msgs = []
            await run({ ...o, unknown1: 1, debug: true, funLog })
            assert.deepEqual([...msgs].sort(), [
                ...Object.entries(kp).map(([k, [, desc, def]]) => `[${tag}] invalid opt.${k}: must be ${desc}, using default ${def}`),
                `[${tag}] invalid opt.unknown1: unknown option, ignored`,
            ].sort())
        }
        assert.equal(env.warns.length, 0)
    })

    it('R2-15 debug為true時, 有效之設定不提示; browserViewTypes有被略過之項才提示該項', async function() {
        let msgs = []
        let o = { debug: true, funLog: (msg) => msgs.push(msg) }
        let w = WUiDwload(mkVo(), { ...o, browserViewTypes: ['a/b'], useDownloadStream: false, textInvalidLtdt: 'x' })
        await w.downloadPic(env.ele(), 'p', { ...o, scale: '2', timeDelay: '0', defName: 'n' })
        await w.downloadLtdt([], 'p', { ...o, timeDelay: 0, nameSheet: 's' })
        await w.downloadFile({ id: 'f' }, null, { ...o, keyFileName: 'fileName' })
        assert.deepEqual(msgs, [])
        WUiDwload(mkVo(), { ...o, browserViewTypes: ['a/b', ''] })
        assert.deepEqual(msgs, ['[w-ui-dwload] invalid opt.browserViewTypes[]: must be a non-empty string, ignored'])
    })

})
