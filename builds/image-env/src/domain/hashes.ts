import type { EntryRow } from '@/data/types'

export const MODULE = 'hashes'
export const ENTITY = '文件名哈希'
export const NAME = '文件名哈希'
export const OPERATION_TERM = "确认哈希"
export const FIELDS = ["原始路径", "哈希算法", "指纹字符", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["原始路径", "哈希算法", "指纹字符"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认哈希": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

const VALID_ALGORITHMS = ['md5', 'sha256', 'sha1', 'contenthash', 'chunkhash', 'hash', 'xxhash']
const FINGERPRINT_RE = /^[a-fA-F0-9]{6,}$/

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  if (values['哈希算法']?.trim() && !VALID_ALGORITHMS.includes(values['哈希算法'].trim().toLowerCase())) {
    errors.push(`哈希算法必须为：${VALID_ALGORITHMS.join('、')}`)
  }
  if (values['指纹字符']?.trim() && !FINGERPRINT_RE.test(values['指纹字符'].trim())) {
    errors.push('指纹字符需为至少6位十六进制字符')
  }
  if (values['登记编号']?.trim() && !/^HASH-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 HASH-XXXX')
  }
  return errors
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const byStatus = Object.fromEntries(
    STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
  )
  const algoDist: Record<string, number> = {}
  for (const row of rows) {
    const algo = String(row['哈希算法'] ?? '').toLowerCase()
    algoDist[algo] = (algoDist[algo] || 0) + 1
  }
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    algoDist,
    uniquePaths: new Set(rows.map(r => String(r['原始路径'] ?? ''))).size,
  }
}

// 按哈希算法分类统计
export function hashesByAlgorithm(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const algo = String(row['哈希算法'] ?? '未知').toLowerCase()
    dist[algo] = (dist[algo] || 0) + 1
  }
  return dist
}

// 按指纹字符长度分组
export function fingerprintLengthDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const fp = String(row['指纹字符'] ?? '')
    const len = fp.length
    const key = len <= 8 ? '≤8' : len <= 16 ? '9-16' : len <= 32 ? '17-32' : '33+'
    dist[key] = (dist[key] || 0) + 1
  }
  return dist
}

// 检查同一文件是否有多个哈希记录
export function filesWithMultipleHashes(rows: EntryRow[]): string[] {
  const cnt = new Map<string, number>()
  for (const row of rows) {
    const path = String(row['原始路径'] ?? '')
    cnt.set(path, (cnt.get(path) || 0) + 1)
  }
  return [...cnt.entries()].filter(([, c]) => c > 1).map(([p]) => p)
}

// 按版本统计
export function hashesByVersion(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const version = String(row['生效版本'] ?? '未知')
    dist[version] = (dist[version] || 0) + 1
  }
  return dist
}

// 按负责人统计
export function hashesByOwner(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    dist[owner] = (dist[owner] || 0) + 1
  }
  return dist
}

// 检查指纹字符碰撞（相同指纹不同路径）
export function fingerprintCollisions(rows: EntryRow[]): { fingerprint: string; paths: string[] }[] {
  const map = new Map<string, Set<string>>()
  for (const row of rows) {
    const fp = String(row['指纹字符'] ?? '')
    const path = String(row['原始路径'] ?? '')
    if (!map.has(fp)) map.set(fp, new Set())
    map.get(fp)!.add(path)
  }
  return [...map.entries()]
    .filter(([, paths]) => paths.size > 1)
    .map(([fingerprint, paths]) => ({ fingerprint, paths: [...paths] }))
}

// 跨模块：检查哈希路径是否已登记为模块
export function checkHashInModules(filePath: string, moduleRows: EntryRow[]): boolean {
  return moduleRows.some(r => {
    const mp = String(r['模块路径'] ?? '')
    return mp.includes(filePath.replace(/\.[a-f0-9]{6,}\./, '.')) // 去掉哈希部分
  })
}