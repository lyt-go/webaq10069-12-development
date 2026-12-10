// 冷打开观测：用全新浏览器上下文（无缓存）打开指定入口，记录每个响应的真实收发字节。
// 字节数以 CDP Network.loadingFinished 的 encodedDataLength（线上实际收到的响应体字节）为准，
// 同时保存 performance resource timing 作为旁证。
// 用法：node tools/cold-open.mjs <baseURL> <入口路径> <输出JSON> [--click 选择器] [--expect 选择器]
import { chromium } from 'playwright'

const [baseURL, entryPath, outPath, ...rest] = process.argv.slice(2)
if (!baseURL || !entryPath || !outPath) {
  console.error('用法：node tools/cold-open.mjs <baseURL> <入口路径> <输出JSON> [--click 选择器] [--expect 选择器]')
  process.exit(2)
}
const clickSelector = rest.includes('--click') ? rest[rest.indexOf('--click') + 1] : null
const expectSelector = rest.includes('--expect') ? rest[rest.indexOf('--expect') + 1] : null

const url = new URL(entryPath, baseURL).toString()
const browser = await chromium.launch({ args: ['--no-sandbox'] })
// 全新上下文 = 冷启动：无 Cookie、无缓存、无 Service Worker
const context = await browser.newContext({ bypassCSP: false })
const page = await context.newPage()

const cdp = await context.newCDPSession(page)
await cdp.send('Network.enable')
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })

const requests = new Map()
const finished = []
cdp.on('Network.requestWillBeSent', (event) => {
  requests.set(event.requestId, { url: event.request.url, method: event.request.method, type: event.type })
})
cdp.on('Network.responseReceived', (event) => {
  const req = requests.get(event.requestId) ?? {}
  req.status = event.response.status
  req.mimeType = event.response.mimeType
  req.fromDiskCache = event.response.fromDiskCache
  req.fromServiceWorker = event.response.fromServiceWorker
  req.headersContentLength = Number(event.response.headers['content-length'] ?? NaN)
  requests.set(event.requestId, req)
})
cdp.on('Network.loadingFinished', (event) => {
  const req = requests.get(event.requestId) ?? {}
  req.encodedDataLength = event.encodedDataLength // 线上实际收到的字节数（含压缩后响应体）
  finished.push(req)
})
cdp.on('Network.loadingFailed', (event) => {
  const req = requests.get(event.requestId) ?? {}
  req.failed = event.errorText
  finished.push(req)
})

const observation = {
  openedAt: new Date().toISOString(),
  url,
  coldStart: '全新浏览器上下文 + Network.setCacheDisabled(true)',
  initialLoad: null,
  interaction: null,
}

const response = await page.goto(url, { waitUntil: 'networkidle' })
if (expectSelector) await page.waitForSelector(expectSelector, { state: 'attached', timeout: 15000 })

const resourceTiming = await page.evaluate(() =>
  performance.getEntriesByType('resource').map((entry) => ({
    name: entry.name,
    transferSize: entry.transferSize,
    encodedBodySize: entry.encodedBodySize,
    decodedBodySize: entry.decodedBodySize,
  })),
)
const navTiming = await page.evaluate(() => {
  const [nav] = performance.getEntriesByType('navigation')
  return nav
    ? { name: nav.name, transferSize: nav.transferSize, encodedBodySize: nav.encodedBodySize, decodedBodySize: nav.decodedBodySize }
    : null
})

observation.initialLoad = {
  navigationStatus: response?.status() ?? null,
  expectSelectorFound: expectSelector ? await page.$(expectSelector).then(Boolean) : null,
  requests: finished.splice(0).map((req) => ({
    url: req.url,
    status: req.status,
    type: req.type,
    mimeType: req.mimeType,
    fromDiskCache: Boolean(req.fromDiskCache),
    fromServiceWorker: Boolean(req.fromServiceWorker),
    encodedDataLength: req.encodedDataLength ?? null,
  })),
  resourceTiming,
  navigationTiming: navTiming,
}
observation.initialLoad.totalEncodedBytes = observation.initialLoad.requests.reduce(
  (sum, req) => sum + (req.encodedDataLength ?? 0),
  0,
)

if (clickSelector) {
  const before = observation.initialLoad.totalEncodedBytes
  await page.click(clickSelector)
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(300)
  const extra = finished.splice(0).map((req) => ({
    url: req.url,
    status: req.status,
    type: req.type,
    encodedDataLength: req.encodedDataLength ?? null,
  }))
  observation.interaction = {
    click: clickSelector,
    extraRequests: extra,
    extraEncodedBytes: extra.reduce((sum, req) => sum + (req.encodedDataLength ?? 0), 0),
    profileRendered: await page.$('#profile ol').then(Boolean),
    totalAfterInteraction: before + extra.reduce((sum, req) => sum + (req.encodedDataLength ?? 0), 0),
  }
}

await browser.close()

const { writeFileSync } = await import('node:fs')
writeFileSync(outPath, JSON.stringify(observation, null, 2) + '\n')
console.log(`入口 ${entryPath} 冷打开完成：初始加载 ${observation.initialLoad.requests.length} 个响应，实收 ${observation.initialLoad.totalEncodedBytes} 字节`)
if (observation.interaction) {
  console.log(`交互 ${clickSelector} 追加 ${observation.interaction.extraRequests.length} 个响应，实收 ${observation.interaction.extraEncodedBytes} 字节`)
}
