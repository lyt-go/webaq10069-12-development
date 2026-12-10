import type { EntryRow } from '@/data/types'

export const MODULE = 'async_chunk'
export const ENTITY = '异步分块'
export const NAME = '异步分块'
export const OPERATION_TERM = "确认分块"
export const FIELDS = ["分块名称", "触发路由", "预加载标记", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["分块名称", "触发路由", "预加载标记"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认分块": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

const VALID_PRELOAD = ['preload', 'prefetch', 'preconnect', 'dns-prefetch', '无']
const ROUTE_RE = /^\/[a-zA-Z0-9\-_/:]*$/

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  if (values['触发路由']?.trim() && !ROUTE_RE.test(values['触发路由'].trim())) {
    errors.push('触发路由格式不合法，需以 / 开头')
  }
  if (values['预加载标记']?.trim() && !VALID_PRELOAD.includes(values['预加载标记'].trim())) {
    errors.push(`预加载标记必须为：${VALID_PRELOAD.join('、')}`)
  }
  if (values['登记编号']?.trim() && !/^ASYN-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 ASYN-XXXX')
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
  const preloadDist: Record<string, number> = {}
  for (const row of rows) {
    const preload = String(row['预加载标记'] ?? '未指定')
    preloadDist[preload] = (preloadDist[preload] || 0) + 1
  }
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    preloadDist,
    uniqueRoutes: new Set(rows.map(r => String(r['触发路由'] ?? ''))).size,
  }
}

// 按预加载策略统计
export function chunksByPreloadStrategy(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const strategy = String(row['预加载标记'] ?? '未指定')
    dist[strategy] = (dist[strategy] || 0) + 1
  }
  return dist
}

// 按路由路径分组
export function chunksByRoute(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const route = String(row['触发路由'] ?? '/')
    const basePath = route.split('/').slice(0, 2).join('/') || '/'
    dist[basePath] = (dist[basePath] || 0) + 1
  }
  return dist
}

// 找出未配置预加载的分块
export function chunksWithoutPreload(rows: EntryRow[]): EntryRow[] {
  return rows.filter(r => {
    const preload = String(r['预加载标记'] ?? '')
    return !preload || preload === '无'
  })
}

// 按负责人统计
export function asyncChunksByOwner(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    dist[owner] = (dist[owner] || 0) + 1
  }
  return dist
}

// 按版本统计
export function asyncChunksByVersion(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const version = String(row['生效版本'] ?? '未知')
    dist[version] = (dist[version] || 0) + 1
  }
  return dist
}

// 跨模块：检查异步分块路由是否与 entry 模块匹配
export function checkChunkRouteAgainstEntry(chunkRoute: string, entryRows: EntryRow[]): boolean {
  return entryRows.some(r => {
    const route = String(r['挂载路由'] ?? '')
    return route === chunkRoute || chunkRoute.includes(route) || route.includes(chunkRoute)
  })
}

// 检查分块名称是否重复
export function findDuplicateChunks(rows: EntryRow[]): string[] {
  const seen = new Map<string, number>()
  const dupes: string[] = []
  for (const row of rows) {
    const name = String(row['分块名称'] ?? '')
    const cnt = (seen.get(name) || 0) + 1
    seen.set(name, cnt)
    if (cnt === 2) dupes.push(name)
  }
  return dupes
}