import type { EntryRow } from '@/data/types'

export const MODULE = 'imports'
export const ENTITY = '导入图谱'
export const NAME = '导入图谱'
export const OPERATION_TERM = "记录导入"
export const FIELDS = ["源模块", "目标模块", "导入方式", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["源模块", "目标模块", "导入方式"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"记录导入": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

const VALID_IMPORT_TYPES = ['静态导入', '动态导入', '条件导入', '懒加载', '预加载']

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  // 源模块和目标模块不能相同
  if (values['源模块']?.trim() && values['目标模块']?.trim() && values['源模块'].trim() === values['目标模块'].trim()) {
    errors.push('源模块与目标模块不能相同（自引用无效）')
  }
  if (values['导入方式']?.trim() && !VALID_IMPORT_TYPES.includes(values['导入方式'].trim())) {
    errors.push(`导入方式必须为：${VALID_IMPORT_TYPES.join('、')}`)
  }
  if (values['登记编号']?.trim() && !/^IMPO-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 IMPO-XXXX')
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
  const edgeCount = rows.length
  const sourceModules = new Set(rows.map(r => r['源模块']))
  const targetModules = new Set(rows.map(r => r['目标模块']))
  const totalNodes = new Set([...sourceModules, ...targetModules]).size
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: edgeCount,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    edgeCount,
    totalNodes,
    sourceModules: sourceModules.size,
    targetModules: targetModules.size,
  }
}

// 构建完整的导入图邻接表
export function buildAdjacencyGraph(rows: EntryRow[]): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>()
  for (const row of rows) {
    const src = String(row['源模块'] ?? '')
    const tgt = String(row['目标模块'] ?? '')
    if (!adj.has(src)) adj.set(src, new Set())
    adj.get(src)!.add(tgt)
  }
  return adj
}

// 按导入方式分类统计
export function importsByType(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const importType = String(row['导入方式'] ?? '未指定')
    dist[importType] = (dist[importType] || 0) + 1
  }
  return dist
}

// 查找入度最高的目标模块（被依赖最多）
export function topImportedModules(rows: EntryRow[], topN = 5): { module: string; count: number }[] {
  const cnt = new Map<string, number>()
  for (const row of rows) {
    const tgt = String(row['目标模块'] ?? '')
    cnt.set(tgt, (cnt.get(tgt) || 0) + 1)
  }
  return [...cnt.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([module, count]) => ({ module, count }))
}

// 查找哪些模块只作为源模块（只有出口，没有入口）
export function leafSourceModules(rows: EntryRow[]): string[] {
  const targets = new Set(rows.map(r => String(r['目标模块'] ?? '')))
  return [...new Set(rows.map(r => String(r['源模块'] ?? '')))]
    .filter(src => !targets.has(src))
}

// 检测是否存在导入环路（简单环检测）
export function detectImportCycle(rows: EntryRow[]): string[][] {
  const adj = new Map<string, string[]>()
  for (const row of rows) {
    const src = String(row['源模块'] ?? '')
    const tgt = String(row['目标模块'] ?? '')
    if (!adj.has(src)) adj.set(src, [])
    adj.get(src)!.push(tgt)
  }
  const cycles: string[][] = []
  const visited = new Set<string>()
  const recStack = new Set<string>()

  function dfs(node: string, path: string[]) {
    visited.add(node)
    recStack.add(node)
    path.push(node)
    for (const neighbor of adj.get(node) || []) {
      if (!visited.has(neighbor)) {
        dfs(neighbor, [...path])
      } else if (recStack.has(neighbor)) {
        cycles.push([...path, neighbor])
      }
    }
    recStack.delete(node)
  }

  for (const node of adj.keys()) {
    if (!visited.has(node)) dfs(node, [])
  }
  return cycles
}

// 按负责人统计导入关系数
export function importsByOwner(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    dist[owner] = (dist[owner] || 0) + 1
  }
  return dist
}