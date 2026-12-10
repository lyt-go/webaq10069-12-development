import type { EntryRow } from '@/data/types'

export const MODULE = 'shared'
export const ENTITY = '公共抽离'
export const NAME = '公共抽离'
export const OPERATION_TERM = "确认抽离"
export const FIELDS = ["抽离模块", "复用次数", "抽离体积", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["抽离模块", "复用次数", "抽离体积"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认抽离": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

// 体积解析：支持 KB、MB 后缀，如 "128KB", "2.5MB"
function parseVolume(value: string): number | null {
  const trimmed = value.trim().toLowerCase()
  const kbMatch = trimmed.match(/^([\d.]+)\s*kb?$/i)
  if (kbMatch) return parseFloat(kbMatch[1])
  const mbMatch = trimmed.match(/^([\d.]+)\s*mb?$/i)
  if (mbMatch) return parseFloat(mbMatch[1]) * 1024
  const num = Number(trimmed)
  return isNaN(num) ? null : num
}

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  const reuseCount = Number(values['复用次数'])
  if (isNaN(reuseCount) || reuseCount < 1) {
    errors.push('复用次数必须为正整数')
  }
  if (reuseCount > 1000) {
    errors.push('复用次数超过1000，请核实数据')
  }
  if (values['抽离体积']?.trim() && parseVolume(values['抽离体积'].trim()) === null) {
    errors.push('抽离体积格式错误，支持纯数字或带KB/MB后缀')
  }
  if (values['登记编号']?.trim() && !/^SHAR-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 SHAR-XXXX')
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
  const totalVolumeKB = rows.reduce((sum, r) => sum + (parseVolume(String(r['抽离体积'] ?? '')) || 0), 0)
  const totalReuses = rows.reduce((sum, r) => sum + (Number(r['复用次数']) || 0), 0)
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    totalVolumeKB,
    totalReuses,
    avgReuses: rows.length > 0 ? (totalReuses / rows.length).toFixed(1) : '0',
  }
}

// 按体积排序
export function sortByVolume(rows: EntryRow[], desc = true): EntryRow[] {
  return [...rows].sort((a, b) => {
    const va = parseVolume(String(a['抽离体积'] ?? '')) || 0
    const vb = parseVolume(String(b['抽离体积'] ?? '')) || 0
    return desc ? vb - va : va - vb
  })
}

// 获取总体积（KB）
export function totalSharedVolumeKB(rows: EntryRow[]): number {
  return rows.reduce((sum, r) => sum + (parseVolume(String(r['抽离体积'] ?? '')) || 0), 0)
}

// 按复用次数区间分组
export function reuseDistribution(rows: EntryRow[]): { range: string; count: number }[] {
  const ranges = [
    { min: 1, max: 5, label: '1-5' },
    { min: 6, max: 20, label: '6-20' },
    { min: 21, max: 100, label: '21-100' },
    { min: 101, max: 1000, label: '101+' },
  ]
  return ranges.map(({ min, max, label }) => ({
    range: label,
    count: rows.filter(r => {
      const n = Number(r['复用次数']) || 0
      return n >= min && n <= max
    }).length,
  }))
}

// 按负责人统计抽离模块数和总体积
export function sharedSummaryByOwner(rows: EntryRow[]): { owner: string; count: number; totalKB: number }[] {
  const map = new Map<string, { count: number; totalKB: number }>()
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    const existing = map.get(owner) || { count: 0, totalKB: 0 }
    existing.count++
    existing.totalKB += parseVolume(String(row['抽离体积'] ?? '')) || 0
    map.set(owner, existing)
  }
  return [...map.entries()].map(([owner, v]) => ({ owner, ...v }))
}

// 跨模块：检查抽离模块是否在 module 中存在
export function checkSharedInModules(sharedModule: string, moduleRows: EntryRow[]): boolean {
  return moduleRows.some(r => String(r['模块路径'] ?? '') === sharedModule)
}

// 体积占比分析
export function volumePercentage(rows: EntryRow[]): { module: string; volumeKB: number; pct: number }[] {
  const total = rows.reduce((sum, r) => sum + (parseVolume(String(r['抽离体积'] ?? '')) || 0), 0)
  return rows.map(r => ({
    module: String(r['抽离模块'] ?? ''),
    volumeKB: parseVolume(String(r['抽离体积'] ?? '')) || 0,
    pct: total > 0 ? ((parseVolume(String(r['抽离体积'] ?? '')) || 0) / total * 100) : 0,
  })).sort((a, b) => b.volumeKB - a.volumeKB)
}