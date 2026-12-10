import type { EntryRow } from '@/data/types'

export const MODULE = 'vendor'
export const ENTITY = '供应商库'
export const NAME = '供应商库'
export const OPERATION_TERM = "确认供应"
export const FIELDS = ["库名", "版号", "按需状态", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["库名", "版号", "按需状态"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认供应": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

const VALID_DEMAND_STATUS = ['按需引入', '全量引入', '条件引入', 'CDN外链']

// 版号校验：semver 格式
const SEMVER_RE = /^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?(\+[a-zA-Z0-9.]+)?$/

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  if (values['库名']?.trim() && !/^[a-zA-Z@][a-zA-Z0-9_\-@/]{1,100}$/.test(values['库名'].trim())) {
    errors.push('库名格式不合法，需以字母或@开头')
  }
  if (values['版号']?.trim() && !SEMVER_RE.test(values['版号'].trim())) {
    errors.push('版号需符合 semver 格式，如 1.2.3')
  }
  if (values['按需状态']?.trim() && !VALID_DEMAND_STATUS.includes(values['按需状态'].trim())) {
    errors.push(`按需状态必须为：${VALID_DEMAND_STATUS.join('、')}`)
  }
  if (values['登记编号']?.trim() && !/^VEND-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 VEND-XXXX')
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
  const uniqueLibraries = new Set(rows.map(r => r['库名'])).size
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    uniqueLibraries,
  }
}

// 统计各供应商库的引入状态分布
export function demandStatusDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const status = String(row['按需状态'] ?? '未指定')
    dist[status] = (dist[status] || 0) + 1
  }
  return dist
}

// 列出指定库名的所有版本
export function listVersions(libraryName: string, rows: EntryRow[]): string[] {
  return rows
    .filter(r => r['库名'] === libraryName)
    .map(r => String(r['版号'] ?? ''))
    .filter(Boolean)
}

// 按库名分组统计
export function vendorGroupByLibrary(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const name = String(row['库名'] ?? '未知')
    dist[name] = (dist[name] || 0) + 1
  }
  return dist
}

// 获取多版本使用的库
export function multiVersionLibraries(rows: EntryRow[]): string[] {
  const versions = new Map<string, Set<string>>()
  for (const row of rows) {
    const name = String(row['库名'] ?? '')
    const ver = String(row['版号'] ?? '')
    if (!versions.has(name)) versions.set(name, new Set())
    versions.get(name)!.add(ver)
  }
  return [...versions.entries()]
    .filter(([, v]) => v.size > 1)
    .map(([name, v]) => `${name} (${v.size}个版本)`)
}

// CDN外链占比统计
export function cdnRatio(rows: EntryRow[]): { cdn: number; bundle: number } {
  const cdn = rows.filter(r => r['按需状态'] === 'CDN外链').length
  return { cdn, bundle: rows.length - cdn }
}

// 最近版号排序
export function sortByVersion(rows: EntryRow[]): EntryRow[] {
  return [...rows].sort((a, b) => {
    const va = String(a['版号'] ?? '0.0.0').split('.').map(Number)
    const vb = String(b['版号'] ?? '0.0.0').split('.').map(Number)
    for (let i = 0; i < 3; i++) {
      if ((va[i] || 0) !== (vb[i] || 0)) return (vb[i] || 0) - (va[i] || 0)
    }
    return 0
  })
}

// 跨模块：检查供应商库是否与module登记关联
export function checkVendorModuleRelation(vendorName: string, moduleRows: EntryRow[]): boolean {
  return moduleRows.some(r => {
    const deps = String(r['导出符号'] ?? '').toLowerCase()
    return deps.includes(vendorName.toLowerCase())
  })
}