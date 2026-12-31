import assert from 'assert/strict'
import readXlsx from 'wsemi/src/getDataFromExcelFileU8Arr.mjs'
import fakeBrowser from './tools/fakeBrowser.mjs'
import { loadSrc } from './tools/srcDir.mjs'


//unit-downloadLtdt: downloadLtdt之資料檢查、儲存格輸出與檔名
//斷言對應規則帳本(sgud/rule/rulebook.md)之R7(名稱)、R8(資料)
describe('unit-downloadLtdt', function() {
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

    //sheetOf, 下載後解出工作表內容
    let sheetOf = async (ltdt, name = 'p', opt = {}) => {
        env.downloads.length = 0
        await w.downloadLtdt(ltdt, name, { ...nl, ...opt })
        assert.equal(env.downloads.length, 1, JSON.stringify(env.logs.map(String)))
        let r = await readXlsx(new Uint8Array(await env.downloads[0].blob.arrayBuffer()), { fmt: 'array', valueToString: false })
        assert.equal(r.length, 1)
        return r[0].data
    }

    it('R8-1 物件陣列: 首列為各欄位名, 其後各列依欄位取值, 不提示', async function() {
        assert.deepEqual(await sheetOf([{ a: 1, b: 'x' }, { b: 'y', c: 2.5 }]), [['a', 'b', 'c'], [1, 'x', ''], ['', 'y', 2.5]])
        assert.deepEqual(env.evs, [['download', 'p.xlsx']])
        assert.deepEqual(env.logs, [])
    })

    it('R8-2 空陣列: 下載只有空工作表之檔案, 不提示', async function() {
        assert.deepEqual(await sheetOf([]), [])
        assert.deepEqual(env.evs, [['download', 'p.xlsx']])
    })

    it('R8-3 任一列非物件, 或全部列皆沒有欄位: 不下載, 提示失敗, 原因以console.log顯示', async function() {
        for (let [ltdt, reason] of [
            [[null], 'invalid ltdt[0]: must be an object'],
            [[{ a: 1 }, null], 'invalid ltdt[1]: must be an object'],
            [[{ a: 1 }, undefined], 'invalid ltdt[1]: must be an object'],
            [['x'], 'invalid ltdt[0]: must be an object'],
            [[{ a: 1 }, { a: 2 }, [3]], 'invalid ltdt[2]: must be an object'],
            [[{}], /^invalid keys: /],
            [[{}, {}], /^invalid keys: /],
        ]) {
            env.evs.length = 0
            env.logs.length = 0
            await w.downloadLtdt(ltdt, 'p', nl)
            assert.deepEqual(env.evs, [['alert', '無法下載數據', { type: 'error' }]])
            assert.equal(env.logs.length, 1)
            if (typeof reason === 'string') {
                assert.deepEqual(env.logs[0], [reason])
            }
            else {
                assert.match(env.logs[0][0], reason)
            }
        }
    })

    it('R8-4 ltdt非陣列、表名非元素亦非字串: 不下載, 提示失敗', async function() {
        for (let [ltdt, name, reason] of [
            [undefined, 'p', 'ltdt非陣列'],
            [{ 0: { a: 1 }, length: 1 }, 'p', 'ltdt非陣列'],
            ['x', 'p', 'ltdt非陣列'],
            [[{ a: 1 }], 5, 'eleName非元素或字串'],
            [[{ a: 1 }], {}, 'eleName非元素或字串'],
        ]) {
            env.evs.length = 0
            env.logs.length = 0
            await w.downloadLtdt(ltdt, name, nl)
            assert.deepEqual(env.evs, [['alert', '無法下載數據', { type: 'error' }]])
            assert.deepEqual(env.logs, [[reason]])
        }
    })

    it('R8-5 欄位值為null、undefined與缺少之欄位皆為空白儲存格; 巢狀之null不變; 不改動輸入資料', async function() {
        let rows = [{ a: null, b: undefined, c: 1 }, { a: 'null', c: { k: null } }, { a: 0, b: '', c: [null] }]
        let row0 = rows[0]
        assert.deepEqual(await sheetOf(rows), [['a', 'b', 'c'], ['', '', 1], ['null', '', '{"k":null}'], [0, '', '[null]']])
        assert.ok(rows[0] === row0)
        assert.deepEqual(rows, [{ a: null, b: undefined, c: 1 }, { a: 'null', c: { k: null } }, { a: 0, b: '', c: [null] }])
    })

    it('R8-6 null之替換只看自有欄位, 欄位名為__proto__者亦為一般欄位', async function() {
        let row = JSON.parse('{"__proto__":null,"b":1}')
        assert.deepEqual(await sheetOf([row, Object.assign(Object.create({ h: null }), { b: 2 })]), [['__proto__', 'b'], ['', 1], ['', 2]])
        assert.deepEqual(Object.keys(row), ['__proto__', 'b'])
    })

    it('R8-7 各型別之輸出(同JSDoc與README所載)', async function() {
        let d = new Date('2026-01-01T00:00:00+08:00')
        let ltdt = [
            { t: 'Date', v: d },
            { t: '無效之Date', v: new Date(NaN) },
            { t: 'true', v: true },
            { t: 'false', v: false },
            { t: 'NaN', v: NaN },
            { t: 'Infinity', v: Infinity },
            { t: '物件', v: { k: 1 } },
            { t: '陣列', v: [1, 'a'] },
            { t: '函數', v: () => {} },
            { t: '字串', v: '01' },
            { t: '數字', v: -1.5 },
        ]
        assert.deepEqual((await sheetOf(ltdt)).slice(1), [
            ['Date', '2025-12-31T16:00:00.000Z'],
            ['無效之Date', 'null'],
            ['true', 'true'],
            ['false', 'false'],
            ['NaN', 'NaN'],
            ['Infinity', 'Infinity'],
            ['物件', '{"k":1}'],
            ['陣列', '[1,"a"]'],
            ['函數', 'null'],
            ['字串', '01'],
            ['數字', -1.5],
        ])
    })

    it('R8-8 寫檔器回報失敗: 不下載, 提示失敗', async function() {
        let blob = globalThis.Blob
        env.document.createElement = () => {
            throw new Error('no dom')
        }
        await w.downloadLtdt([{ a: 1 }], 'p', nl)
        assert.deepEqual(env.evs, [['alert', '無法下載數據', { type: 'error' }]])
        assert.equal(env.logs[0][0].message, 'no dom')

        //活頁簿無法產生者以{ error }回報而不拋錯
        env.evs.length = 0
        env.logs.length = 0
        await w.downloadLtdt([{ a: 'x'.repeat(40000) }], 'p', nl)
        assert.deepEqual(env.evs, [['alert', '無法下載數據', { type: 'error' }]])
        assert.ok(globalThis.Blob === blob)
    })

    it('R8-10 各列與表名於呼叫當下讀取: 延遲期間改值、增刪列或改元素文字皆不影響下載內容; 讀取拋錯者不下載並提示失敗, 不reject', async function() {
        let rows = [{ a: 1, b: null }, { a: 2 }]
        env.downloads.length = 0
        let pm = w.downloadLtdt(rows, 'p', { timeDelay: 30 })
        rows[0].a = 9
        rows[0].z = 'late'
        rows[1] = null
        rows.push({ a: 3 })
        await pm
        let r = await readXlsx(new Uint8Array(await env.downloads[0].blob.arrayBuffer()), { fmt: 'array', valueToString: false })
        assert.deepEqual(r[0].data, [['a', 'b'], [1, ''], [2, '']])

        env.evs.length = 0
        env.logs.length = 0
        let err = new Error('getter')
        await w.downloadLtdt([{ a: 1 }, {
            get a() {
                throw err
            }
        }], 'p', nl)
        assert.deepEqual(env.evs, [['alert', '無法下載數據', { type: 'error' }]])
        assert.ok(env.logs.length === 1 && env.logs[0][0] === err)
    })

    //late, 呼叫後於延遲期間改動資料, 回傳工作表內容
    let late = async (rows, change) => {
        env.downloads.length = 0
        let pm = w.downloadLtdt(rows, 'p', { timeDelay: 30 })
        change()
        await pm
        assert.equal(env.downloads.length, 1, JSON.stringify(env.logs.map(String)))
        let r = await readXlsx(new Uint8Array(await env.downloads[0].blob.arrayBuffer()), { fmt: 'array', valueToString: false })
        return r[0].data
    }

    it('R8-11 儲存格為Date、物件、陣列者於呼叫當下取複本: 延遲期間改動其內容(含巢狀)不影響下載內容, 輸入資料不變', async function() {
        let d = new Date(0)
        let o = { k: 1, deep: { n: [1] } }
        let a = [1, { b: 2 }]
        let rows = [{ d, o, a }]
        let got = await late(rows, () => {
            d.setTime(86400000)
            o.k = 2
            o.deep.n.push(9)
            a[1].b = 3
            a.push('late')
        })
        assert.deepEqual(got, [['d', 'o', 'a'], ['1970-01-01T00:00:00.000Z', '{"k":1,"deep":{"n":[1]}}', '[1,{"b":2}]']])
        assert.ok(rows[0].d === d && rows[0].o === o && rows[0].a === a, '輸入資料仍為原物件')
    })

    it('R8-12 類別實例不複製: 有私有欄位者之輸出與直接轉文字相同; 複製時拋錯者不下載並提示失敗', async function() {
        class Money {

            #v

            constructor(v) {
                this.#v = v
            }

            add(n) {
                this.#v += n
            }

            toJSON() {
                return this.#v
            }

        }
        let m = new Money(5)
        assert.deepEqual(await sheetOf([{ m, o: { m }, e: 1 }]), [['m', 'o', 'e'], ['5', '{"m":5}', 1]])
        assert.deepEqual(await late([{ m }], () => m.add(1)), [['m'], ['6']], '不複製者於延遲後才轉為文字')

        env.evs.length = 0
        env.logs.length = 0
        env.downloads.length = 0
        let err = new Error('inner getter')
        let o = {
            get x() {
                throw err
            }
        }
        await w.downloadLtdt([{ a: 1, o }], 'p', nl)
        assert.deepEqual(env.evs, [['alert', '無法下載數據', { type: 'error' }]])
        assert.ok(env.logs.length === 1 && env.logs[0][0] === err)
        assert.equal(env.downloads.length, 0)
    })

    it('R7-6 表名於呼叫當下讀取: 延遲期間改動元素文字不影響檔名; 讀取拋錯者不下載並提示失敗', async function() {
        let ele = Object.assign(env.ele(), { innerText: 'old' })
        env.downloads.length = 0
        let pm = w.downloadLtdt([{ a: 1 }], ele, { timeDelay: 30 })
        ele.innerText = 'new'
        await pm
        assert.deepEqual(env.downloads.map((d) => d.name), ['old.xlsx'])

        env.evs.length = 0
        env.logs.length = 0
        env.downloads.length = 0
        let err = new Error('innerText')
        let bad = Object.defineProperty(env.ele(), 'innerText', {
            get() {
                throw err
            }
        })
        await w.downloadLtdt([{ a: 1 }], bad, nl)
        assert.deepEqual(env.evs, [['alert', '無法下載數據', { type: 'error' }]])
        assert.ok(env.logs.length === 1 && env.logs[0][0] === err)
        assert.equal(env.downloads.length, 0)
    })

    it('R7-1 表名: 字串照用, 元素取其文字, 未給、空字串或只有空白者用defName', async function() {
        let ele = (innerText) => Object.assign(env.ele(), { innerText })
        for (let [v, want] of [
            ['a b', 'a b.xlsx'],
            [' a ', ' a .xlsx'],
            [undefined, 'dn.xlsx'],
            [null, 'dn.xlsx'],
            ['', 'dn.xlsx'],
            ['  \t\n　', 'dn.xlsx'],
            [ele('e1'), 'e1.xlsx'],
            [ele(''), 'dn.xlsx'],
            [ele(' '), 'dn.xlsx'],
            [ele(undefined), 'dn.xlsx'],
            [ele(5), 'dn.xlsx'],
        ]) {
            env.downloads.length = 0
            await w.downloadLtdt([], v, { ...nl, defName: 'dn' })
            assert.deepEqual(env.downloads.map((d) => d.name), [want])
        }
        assert.deepEqual(env.logs, [])
    })

    it('R7-2 defName未給或無效時為table', async function() {
        for (let v of [undefined, '', 5]) {
            env.downloads.length = 0
            await w.downloadLtdt([], undefined, { ...nl, defName: v })
            assert.deepEqual(env.downloads.map((d) => d.name), ['table.xlsx'])
        }
    })

})
