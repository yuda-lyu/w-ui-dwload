import fs from 'fs'
import path from 'path'
import { spawn } from 'child_process'
import { fdSrcAbs } from './srcDir.mjs'


/**
 * 於副本執行toolg/gDistRollup.mjs，把現行src建置為UMD，不寫入受版控之dist
 *
 * 把src(目錄由fdSrcAbs決定)、toolg、package.json複製到fdWork，以其為工作目錄執行；副本位於專案內，故相依由專案之node_modules解析
 *
 * @param {String} fdWork 輸入副本資料夾字串，建議為test/_tmp/<案名>/build
 * @returns {Promise} 回傳Promise，resolve為{ code, fp, log }，code為離開碼，fp為UMD檔之絕對路徑，log為建置輸出
 */
async function buildUmd(fdWork) {
    fdWork = path.resolve(fdWork)
    fs.rmSync(fdWork, { recursive: true, force: true })
    fs.mkdirSync(fdWork, { recursive: true })
    fs.cpSync(fdSrcAbs(), path.join(fdWork, 'src'), { recursive: true })
    fs.cpSync(path.resolve('toolg'), path.join(fdWork, 'toolg'), { recursive: true })
    fs.copyFileSync(path.resolve('package.json'), path.join(fdWork, 'package.json')) //建置以工作目錄之package.json取版本

    return new Promise((resolve, reject) => {
        let child = spawn(process.execPath, ['toolg/gDistRollup.mjs'], { cwd: fdWork, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
        let log = ''
        for (let s of [child.stdout, child.stderr]) {
            s.setEncoding('utf8')
            s.on('data', (c) => {
                log += c
            })
        }
        child.on('error', reject)
        child.on('close', (code) => {
            resolve({ code, fp: path.join(fdWork, 'dist', 'w-ui-dwload.umd.js'), log })
        })
    })
}


export default buildUmd
