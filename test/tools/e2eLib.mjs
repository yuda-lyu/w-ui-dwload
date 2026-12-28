//e2e共用實作之單一橋接: 測試一律經此引用w-package-tools-e2e與w-playwright, 不各自手寫
import wpw from 'w-playwright'
export { default as reserveE2ePorts } from 'w-package-tools-e2e/src/reserveE2ePorts.mjs'
export { default as registerCleanupHooks } from 'w-package-tools-e2e/src/registerCleanupHooks.mjs'
export { default as pollUntil } from 'w-package-tools-e2e/src/pollUntil.mjs'


//PW_INSTALL_BUDGET_MS, 首次取得受管瀏覽器(headless shell)之時限; 已安裝者只檢查, 不下載
const PW_INSTALL_BUDGET_MS = 900000


/**
 * 取得w-playwright受管之無頭瀏覽器，已安裝者只檢查
 *
 * 啟動(launchChromium)一律不安裝，故各e2e檔須先於獨立之before呼叫本函數
 *
 * @returns {Promise} 回傳Promise，resolve為{ kind }，reject為w-playwright之錯誤
 */
async function ensureE2eBrowser() {
    return wpw.ensureChromium({ timeout: PW_INSTALL_BUDGET_MS })
}


/**
 * 啟動受管之無頭瀏覽器，為本套件測試唯一之啟動點
 *
 * @returns {Promise} 回傳Promise，resolve為Browser，缺瀏覽器時reject而不自行安裝
 */
async function launchChromium() {
    return wpw.launchChromium({ headless: true, autoInstall: false })
}


export {
    PW_INSTALL_BUDGET_MS,
    ensureE2eBrowser,
    launchChromium
}
