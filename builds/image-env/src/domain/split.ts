import type { EntryRow } from '@/data/types'

export const MODULE = 'split'
export const ENTITY = '拆分策略'
export const NAME = '拆分策略'
export const OPERATION_TERM = "确认策略"
export const FIELDS = ["策略名称", "分割依据", "产出数量", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["策略名称", "分割依据", "产出数量"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认策略": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

// 合法策略名称：至少3个字符，允许中英文数字下划线
const STRATEGY_NAME_RE = /^[a-zA-Z0-9_\u4e00-\u9fa5]{3,50}$/

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  if (values['策略名称']?.trim() && !STRATEGY_NAME_RE.test(values['策略名称'].trim())) {
    errors.push('策略名称需3-50个字符，仅支持中英文数字下划线')
  }
  const count = Number(values['产出数量'])
  if (isNaN(count) || count < 1) {
    errors.push('产出数量必须为正整数')
  }
  if (count > 200) {
    errors.push('单策略产出分片数超过200，建议细化策略')
  }
  if (values['登记编号']?.trim() && !/^SPLI-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 SPLI-XXXX')
  }
  // 分割依据校验：不得为空且不少于5个字符
  if (values['分割依据']?.trim() && values['分割依据'].trim().length < 5) {
    errors.push('分割依据描述不得少于5个字符')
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
  const totalChunks = rows.reduce((sum, r) => sum + (Number(r['产出数量']) || 0), 0)
  const avgChunks = rows.length > 0 ? (totalChunks / rows.length).toFixed(1) : '0'
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    totalChunks,
    avgChunks,
  }
}

// 按分割依据分类统计
export function strategiesByBasis(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const basis = String(row['分割依据'] ?? '未指定')
    dist[basis] = (dist[basis] || 0) + 1
  }
  return dist
}

// 统计总产出分片数
export function totalOutputChunks(rows: EntryRow[]): number {
  return rows.reduce((sum, r) => sum + (Number(r['产出数量']) || 0), 0)
}

// 按负责人统计策略数
export function strategiesByOwner(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    dist[owner] = (dist[owner] || 0) + 1
  }
  return dist
}

// 获取产出数量最多的策略
export function topStrategyByOutput(rows: EntryRow[]): EntryRow | null {
  if (rows.length === 0) return null
  return rows.reduce((max, r) => ((Number(r['产出数量']) || 0) > (Number(max['产出数量']) || 0) ? r : max))
}

// 检查策略名称是否重复
export function findDuplicateStrategies(rows: EntryRow[]): string[] {
  const seen = new Map<string, number>()
  const dupes: string[] = []
  for (const row of rows) {
    const name = String(row['策略名称'] ?? '')
    const cnt = (seen.get(name) || 0) + 1
    seen.set(name, cnt)
    if (cnt === 2) dupes.push(name)
  }
  return dupes
}

// 按版本统计策略分布
export function strategiesByVersion(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const version = String(row['生效版本'] ?? '未知')
    dist[version] = (dist[version] || 0) + 1
  }
  return dist
}

// 按产出数量区间分组统计
export function chunkCountDistribution(rows: EntryRow[]): { range: string; count: number }[] {
  const ranges = [
    { min: 1, max: 10, label: '1-10' },
    { min: 11, max: 50, label: '11-50' },
    { min: 51, max: 100, label: '51-100' },
    { min: 101, max: 200, label: '101-200' },
  ]
  return ranges.map(({ min, max, label }) => ({
    range: label,
    count: rows.filter(r => {
      const n = Number(r['产出数量']) || 0
      return n >= min && n <= max
    }).length,
  }))
}