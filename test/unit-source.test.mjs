import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import { builtinModules } from 'module'
import { fdSrcAbs } from './tools/srcDir.mjs'


//unit-source: 原始碼、JSDoc、README與測試之守門(靜態掃描)
//斷言對應規則帳本(sgud/rule/rulebook.md)之R2(選項)、R3與R4(使用端函數)、R6(背景)、R11(文件)、R12(瀏覽器用途與測試環境)
describe('unit-source', function() {

    let src = fs.readFileSync(path.join(fdSrcAbs(), 'WUiDwload.mjs'), 'utf8').replace(/\r\n/g, '\n')
    let readme = fs.readFileSync('./README.md', 'utf8').replace(/\r\n/g, '\n')

    //code, 去除註解(本檔之字串與正則不含註解起首字樣)
    let toCode = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
    let code = toCode(src)
    let count = (re) => (code.match(re) || []).length

    it('R12-1 src不得引入Node內建模組, 只匯入lodash-es與wsemi之單一函數檔', function() {
        let ims = [...code.matchAll(/import\s+(?:[^'"]+\s+from\s+)?['"]([^'"]+)['"]/g)].map((m) => m[1])
        assert.ok(ims.length > 10)
        for (let v of ims) {
            assert.ok(/^(lodash-es\/\w+\.js|wsemi\/src\/\w+\.mjs)$/.test(v), v)
            assert.ok(!builtinModules.includes(v.replace(/^node:/, '')), v)
        }
        assert.equal(count(/\bimport\s*\(|\brequire\s*\(|\bprocess\./g), 0)
    })

    it('R2-16 設定物件只經getOptReader讀取, 四個入口各一處', function() {
        assert.equal(count(/getOptReader\(/g), 4)
        assert.equal(count(/\bget\(opt\b|\bopt\.\w|\bopt\[/g), 0)
    })

    it('R3-4 使用端函數只經getVoFun與genCallers呼叫', function() {
        assert.equal(count(/\bget\(vo,/g), 2) //取函數、取持有該函數之物件
        assert.equal(count(/getVoFun\(key/g), 4) //定義、updateLoading、alert、downloadFileById
        assert.equal(count(/(?<![.\w])(updateLoading|alert|setProg)\(/g), 0) //一律經callers呼叫
    })

    it('R6-10 元素行內樣式之改寫只在固定與還原兩函數內, 截圖只有一處', function() {
        let ses = [...code.matchAll(/^(?:async )?function (\w+)|\.(setProperty|removeProperty|removeAttribute|cssText = )/gm)]
        let fun = ''
        let rs = new Set()
        for (let m of ses) {
            if (m[1]) {
                fun = m[1]
            }
            else {
                rs.add(fun)
            }
        }
        assert.deepEqual([...rs], ['pinBackground', 'releaseBackground'])
        assert.equal(count(/domConvertToPic\(/g), 1)
        assert.equal(count(/\.style\.\w+\s*=[^=]/g), 0)
    })

    //docOf, 取某函數之JSDoc
    let docOf = (head) => {
        let i = src.indexOf(head)
        assert.ok(i > 0, head)
        let j = src.lastIndexOf('/**', i)
        return src.slice(j, i)
    }

    it('R11-1 JSDoc所列選項與預設值同程式宣告', function() {
        for (let [name, head, defs] of [
            ['keysMain', 'function WUiDwload(', { keyFunDownloadFileById: `'downloadFileById'`, useDownloadStream: 'true', useDownloadBrowserView: 'false', textErrorBrowserView: `'無法開啟分頁'`, textInvalidFunDownloadFileById: `'無下載檔案函數'` }],
            ['keysPic', 'async function downloadPic(', { scale: '3', timeDelay: '500', defName: `'pic'`, useAlert: 'true', useUpdateLoading: 'true' }],
            ['keysLtdt', 'async function downloadLtdt(', { nameSheet: `'data'`, timeDelay: '500', defName: `'table'`, useAlert: 'true', useUpdateLoading: 'true' }],
            ['keysFile', 'async function downloadFile(', { keyFileName: `'fileName'`, timeDelay: '500', useAlert: 'true', useUpdateLoading: 'false' }],
        ]) {
            let m = new RegExp(`let ${name} = \\[([^\\]]+)\\]`).exec(src)
            assert.ok(m, name)
            let keys = m[1].split(',').map((v) => v.trim().slice(1, -1))
            let doc = docOf(head)
            let kp = Object.fromEntries([...doc.matchAll(/@param \{\w+\} \[opt\.(\w+)=(.*?)\] 輸入/g)].map((v) => [v[1], v[2]]))
            assert.deepEqual(Object.keys(kp).sort(), [...keys, 'debug', 'funLog'].sort(), name)
            for (let [k, v] of Object.entries(defs)) {
                assert.equal(kp[k], v, `${name}.${k}`)
            }
        }
    })

    it('R11-2 JSDoc標示可省略之參數: eleName、setProg', function() {
        assert.match(docOf('async function downloadPic('), /@param \{HTMLElement\|String\} \[eleName\]/)
        assert.match(docOf('async function downloadLtdt('), /@param \{HTMLElement\|String\} \[eleName\]/)
        assert.match(docOf('async function downloadFile('), /@param \{Function\} \[setProg=null\]/)
    })

    it('R11-3 README載明儲存格輸出、檔名、開分頁與回呼之行為, 以及晚於1.0.101之行為改變', function() {
        for (let k of ['toISOString', '`null`', '瀏覽器於存檔時替換', '無法開啟分頁', '`opt.debug`', '不會 reject']) {
            assert.ok(readme.includes(k), k)
        }
        let i = readme.indexOf('## Breaking changes')
        assert.ok(i > 0)
        let j = readme.indexOf('\n## ', i + 1)
        let sec = readme.slice(i, j)
        assert.ok(readme.slice(j).startsWith('\n## Documentation'))
        for (let k of ['晚於 1.0.101', '`browserViewTypes`', '`scale`', '`timeDelay`', '`this`', '背景', '空字串', '`updateLoading`', '`setProg(0)`', '一般物件']) {
            assert.ok(sec.includes(k), k)
        }
    })

    it('R12-2 測試之瀏覽器只經w-playwright(單一橋接檔), 測試服務只聽127.0.0.1, 測試不使用./tmp', function() {
        let fps = ['./test', './test/tools'].flatMap((fd) => fs.readdirSync(fd).filter((v) => v.endsWith('.mjs')).map((v) => `${fd}/${v}`))
        assert.ok(fps.length > 5)
        for (let fp of fps.filter((v) => !v.endsWith('unit-source.test.mjs'))) {
            let c = toCode(fs.readFileSync(fp, 'utf8').replace(/\r\n/g, '\n'))
            assert.ok(!/from ['"]playwright/.test(c), fp)
            assert.equal(/['"]w-playwright['"]/.test(c), fp.endsWith('e2eLib.mjs'), fp)
            assert.ok(!/\.\/tmp\b/.test(c), fp)
            for (let m of c.matchAll(/\.listen\(([^)]*)\)/g)) {
                assert.match(m[1], /'127\.0\.0\.1'/, fp)
            }
        }
    })

})
