// 复核：全新浏览器上下文（冷启动，无 localStorage）打开 dev server，
// 核对种子数据里的基准记录是否出现在各模块页，并直接落盘到 localStorage。
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const browser = await chromium.launch({ args: ['--no-sandbox'] })
const context = await browser.newContext()
const page = await context.newPage()

const checks = [
  { path: '/size', texts: ['SIZE-0006', 'SIZE-0007', 'SIZE-0008', 'SIZE-0009', '198.57KB', '427.9KB'] },
  { path: '/compare2', texts: ['COMP-0006', 'COMP-0007', '0KB', '+230.55KB'] },
  { path: '/report2', texts: ['REPO-0006', 'REPO-0007', 'REPO-0008', 'REPO-0009'] },
]

let failed = 0
for (const check of checks) {
  await page.goto(base + check.path, { waitUntil: 'networkidle' })
  const body = await page.textContent('body')
  for (const text of check.texts) {
    const found = body.includes(text)
    if (!found) failed++
    console.log(`${found ? 'OK  ' : 'MISS'} ${check.path} 包含「${text}」`)
  }
}

// 状态核对：旧基准已确认办结，当前发布待确认另起一笔
await page.goto(base + '/size', { waitUntil: 'networkidle' })
const rowStatus = async (id) => {
  const row = page.locator(`tr[data-testid="row-${id}"]`)
  return { status: await row.getAttribute('data-status'), text: (await row.textContent()).replace(/\s+/g, '') }
}
for (const [id, expect] of [[6, '已确认'], [7, '已确认'], [8, '待确认'], [9, '待确认']]) {
  const row = await rowStatus(id)
  const ok = row.status === expect
  if (!ok) failed++
  console.log(`${ok ? 'OK  ' : 'MISS'} /size row-${id} 状态=${row.status}（期望 ${expect}）`)
}

// localStorage 已持久化
const stored = await page.evaluate(() => {
  const raw = window.localStorage.getItem('chunk-station:entries')
  const data = JSON.parse(raw)
  return {
    size: data.size.length,
    compare2: data.compare2.length,
    report2: data.report2.length,
  }
})
console.log('localStorage 记录数:', JSON.stringify(stored))
if (stored.size !== 9 || stored.compare2 !== 7 || stored.report2 !== 9) failed++

await browser.close()
console.log(failed === 0 ? '全部核对通过' : `有 ${failed} 项未通过`)
process.exit(failed === 0 ? 0 : 1)
