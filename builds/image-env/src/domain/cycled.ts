import type { EntryRow } from '@/data/types'

export const MODULE = 'cycled'
export const ENTITY = '循环依赖'
export const NAME = '循环依赖'
export const OPERATION_TERM = "确认循环"
export const FIELDS = ["起始模块", "循环路径", "依赖长度", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["起始模块", "循环路径", "依赖长度"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认循环": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  const depLen = Number(values['依赖长度'])
  if (isNaN(depLen) || depLen < 2) {
    errors.push('循环依赖长度至少为2')
  }
  if (depLen > 50) {
    errors.push('依赖长度超过50，请核实是否误报')
  }
  if (values['循环路径']?.trim()) {
    const segments = values['循环路径'].trim().split(/->|→|>/).filter(Boolean)
    if (segments.length < 2) {
      errors.push('循环路径至少需要2个节点，使用 -> 分隔')
    }
    if (segments[0] !== segments[segments.length - 1]) {
      errors.push('循环路径的首尾模块应相同（形成闭环）')
    }
  }
  if (values['登记编号']?.trim() && !/^CYCL-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 CYCL-XXXX')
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
  const lengths = rows.map(r => Number(r['依赖长度']) || 0)
  const maxLen = lengths.length > 0 ? Math.max(...lengths) : 0
  const avgLen = lengths.length > 0 ? (lengths.reduce((s, l) => s + l, 0) / lengths.length).toFixed(1) : '0'
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    maxDependencyLen: maxLen,
    avgDependencyLen: avgLen,
  }
}

// 按依赖长度分组
export function cyclesByLength(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {
    '2-3': 0,
    '4-6': 0,
    '7-10': 0,
    '11+': 0,
  }
  for (const row of rows) {
    const len = Number(row['依赖长度']) || 0
    if (len <= 3) dist['2-3']++
    else if (len <= 6) dist['4-6']++
    else if (len <= 10) dist['7-10']++
    else dist['11+']++
  }
  return dist
}

// 提取所有涉及循环的模块
export function modulesInCycles(rows: EntryRow[]): string[] {
  const modules = new Set<string>()
  for (const row of rows) {
    modules.add(String(row['起始模块'] ?? ''))
    const path = String(row['循环路径'] ?? '')
    for (const seg of path.split(/->|→|>/)) {
      const m = seg.trim()
      if (m) modules.add(m)
    }
  }
  return [...modules]
}

// 找出最常出现在循环中的模块
export function mostCycledModules(rows: EntryRow[], topN = 5): { module: string; count: number }[] {
  const cnt = new Map<string, number>()
  for (const row of rows) {
    const path = String(row['循环路径'] ?? '')
    for (const seg of path.split(/->|→|>/)) {
      const m = seg.trim()
      if (m) cnt.set(m, (cnt.get(m) || 0) + 1)
    }
  }
  return [...cnt.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([module, count]) => ({ module, count }))
}

// 按负责人统计
export function cyclesByOwner(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    dist[owner] = (dist[owner] || 0) + 1
  }
  return dist
}

// 按版本统计
export function cyclesByVersion(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const version = String(row['生效版本'] ?? '未知')
    dist[version] = (dist[version] || 0) + 1
  }
  return dist
}

// 跨模块：检查循环依赖中的模块是否在module中登记
export function checkCycledModuleRegistered(moduleName: string, moduleRows: EntryRow[]): boolean {
  return moduleRows.some(r => {
    const path = String(r['模块路径'] ?? '')
    return path.includes(moduleName) || moduleName.includes(path)
  })
}