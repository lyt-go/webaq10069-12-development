import type { EntryRow } from '@/data/types'

export const MODULE = 'sourcemap'
export const ENTITY = '源码映射'
export const NAME = '源码映射'
export const OPERATION_TERM = "确认映射"
export const FIELDS = ["源映射文件", "映射类型", "覆盖模块", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["源映射文件", "映射类型", "覆盖模块"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认映射": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

const VALID_MAP_TYPES = ['inline', 'external', 'hidden-source-map', 'eval-source-map', 'cheap-source-map', 'nosources-source-map']
const SOURCEMAP_RE = /\.map$/i

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  if (values['源映射文件']?.trim() && !SOURCEMAP_RE.test(values['源映射文件'].trim())) {
    errors.push('源映射文件应以 .map 结尾')
  }
  if (values['映射类型']?.trim() && !VALID_MAP_TYPES.includes(values['映射类型'].trim())) {
    errors.push(`映射类型必须为：${VALID_MAP_TYPES.join('、')}`)
  }
  if (values['登记编号']?.trim() && !/^SOUR-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 SOUR-XXXX')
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
  const typeDist: Record<string, number> = {}
  for (const row of rows) {
    const mapType = String(row['映射类型'] ?? '未指定')
    typeDist[mapType] = (typeDist[mapType] || 0) + 1
  }
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    typeDist,
  }
}

// 按映射类型分组统计
export function sourcemapsByType(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const mapType = String(row['映射类型'] ?? '未指定')
    dist[mapType] = (dist[mapType] || 0) + 1
  }
  return dist
}

// 检查 inline vs external 映射比例
export function inlineVsExternal(rows: EntryRow[]): { inline: number; external: number; hidden: number; other: number } {
  let inline = 0, external = 0, hidden = 0, other = 0
  for (const row of rows) {
    const t = String(row['映射类型'] ?? '').toLowerCase()
    if (t === 'inline') inline++
    else if (t.includes('hidden')) hidden++
    else if (t.includes('external')) external++
    else other++
  }
  return { inline, external, hidden, other }
}

// 按覆盖模块数统计
export function coverageByMap(rows: EntryRow[]): { file: string; modules: string[] }[] {
  return rows.map(r => ({
    file: String(r['源映射文件'] ?? ''),
    modules: String(r['覆盖模块'] ?? '').split(/[,，;；\s]+/).filter(Boolean),
  })).sort((a, b) => b.modules.length - a.modules.length)
}

// 按负责人统计
export function sourcemapsByOwner(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    dist[owner] = (dist[owner] || 0) + 1
  }
  return dist
}

// 按版本统计
export function sourcemapsByVersion(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const version = String(row['生效版本'] ?? '未知')
    dist[version] = (dist[version] || 0) + 1
  }
  return dist
}

// 跨模块：检查源码映射覆盖的模块是否在module中登记
export function checkMapCoverageRegistered(coverageModules: string[], moduleRows: EntryRow[]): { registered: string[]; unregistered: string[] } {
  const registered: string[] = []
  const unregistered: string[] = []
  const modulePaths = new Set(moduleRows.map(r => String(r['模块路径'] ?? '')))
  for (const mod of coverageModules) {
    if (modulePaths.has(mod)) {
      registered.push(mod)
    } else {
      unregistered.push(mod)
    }
  }
  return { registered, unregistered }
}