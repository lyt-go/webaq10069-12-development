import type { EntryRow } from '@/data/types'

export const MODULE = 'module'
export const ENTITY = '模块登记'
export const NAME = '模块登记'
export const OPERATION_TERM = "登记模块"
export const FIELDS = ["模块路径", "导出符号", "依赖数量", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["模块路径", "导出符号", "依赖数量"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"登记模块": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

// 合法模块路径正则：必须以 /src/ 或 @/ 开头，.ts/.tsx/.js/.jsx/.vue 结尾
const MODULE_PATH_RE = /^(\/src\/|@\/)[a-zA-Z0-9_\-\/]+\.(ts|tsx|js|jsx|vue)$/

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  if (values['模块路径']?.trim() && !MODULE_PATH_RE.test(values['模块路径'].trim())) {
    errors.push('模块路径格式不合法')
  }
  const deps = Number(values['依赖数量'])
  if (isNaN(deps) || deps < 0) {
    errors.push('依赖数量必须为非负整数')
  }
  if (deps > 500) {
    errors.push('依赖数量超过上限500，建议拆分模块')
  }
  if (values['登记编号']?.trim() && !/^MODU-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 MODU-XXXX')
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
  const totalDeps = rows.reduce((sum, r) => sum + (Number(r['依赖数量']) || 0), 0)
  const avgDeps = rows.length > 0 ? (totalDeps / rows.length).toFixed(1) : '0'
  const highDepModules = rows.filter(r => (Number(r['依赖数量']) || 0) > 100).length
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    totalDeps,
    avgDeps,
    highDepModules,
  }
}

// 检查模块是否被其他模块引用（跨模块：imports）
export function checkModuleReferences(modulePath: string, importsRows: EntryRow[]): boolean {
  return importsRows.some(
    (r) => r['源模块'] === modulePath || r['目标模块'] === modulePath,
  )
}

// 统计各负责人的模块数量分布
export function moduleCountByOwner(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    dist[owner] = (dist[owner] || 0) + 1
  }
  return dist
}

// 检查是否存在重复模块路径
export function findDuplicatePaths(rows: EntryRow[]): string[] {
  const seen = new Map<string, number>()
  const dupes: string[] = []
  for (const row of rows) {
    const path = String(row['模块路径'] ?? '')
    const cnt = (seen.get(path) || 0) + 1
    seen.set(path, cnt)
    if (cnt === 2) dupes.push(path)
  }
  return dupes
}

// 按依赖数量排序
export function sortByDependencyCount(rows: EntryRow[], desc = true): EntryRow[] {
  return [...rows].sort((a, b) => {
    const da = Number(a['依赖数量']) || 0
    const db = Number(b['依赖数量']) || 0
    return desc ? db - da : da - db
  })
}

// 导出符号解析：检查是否有 default 导出
export function hasDefaultExport(rows: EntryRow[], exportsList: string): boolean {
  const symbols = exportsList.split(/[,;，；]/).map(s => s.trim())
  return symbols.includes('default') || symbols.includes('export default')
}

// 统计各版本的模块数量
export function modulesByVersion(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const version = String(row['生效版本'] ?? '未知')
    dist[version] = (dist[version] || 0) + 1
  }
  return dist
}