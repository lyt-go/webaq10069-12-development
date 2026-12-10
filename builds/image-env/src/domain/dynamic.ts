import type { EntryRow } from '@/data/types'

export const MODULE = 'dynamic'
export const ENTITY = '动态导入'
export const NAME = '动态导入'
export const OPERATION_TERM = "登记动态"
export const FIELDS = ["目标模块", "导入条件", "触发方式", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["目标模块", "导入条件", "触发方式"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"登记动态": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

const VALID_TRIGGERS = ['路由切换', '按钮点击', '滚动可见', '延时加载', '事件驱动', 'IntersectionObserver']

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  if (values['触发方式']?.trim() && !VALID_TRIGGERS.includes(values['触发方式'].trim())) {
    errors.push(`触发方式必须为：${VALID_TRIGGERS.join('、')}`)
  }
  if (values['导入条件']?.trim() && values['导入条件'].trim().length < 3) {
    errors.push('导入条件描述不得少于3个字符')
  }
  if (values['登记编号']?.trim() && !/^DYNA-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 DYNA-XXXX')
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
  const triggerDist: Record<string, number> = {}
  for (const row of rows) {
    const t = String(row['触发方式'] ?? '未指定')
    triggerDist[t] = (triggerDist[t] || 0) + 1
  }
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    triggerDist,
    uniqueModules: new Set(rows.map(r => String(r['目标模块'] ?? ''))).size,
  }
}

// 按触发方式分组统计
export function dynamicByTrigger(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const trigger = String(row['触发方式'] ?? '未指定')
    dist[trigger] = (dist[trigger] || 0) + 1
  }
  return dist
}

// 列出目标模块被动态导入的次数
export function dynamicImportFrequency(rows: EntryRow[]): { module: string; count: number }[] {
  const cnt = new Map<string, number>()
  for (const row of rows) {
    const mod = String(row['目标模块'] ?? '')
    cnt.set(mod, (cnt.get(mod) || 0) + 1)
  }
  return [...cnt.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([module, count]) => ({ module, count }))
}

// 按导入条件分类（解析关键词）
export function conditionKeywords(rows: EntryRow[]): Record<string, number> {
  const keywords: Record<string, number> = {}
  for (const row of rows) {
    const condition = String(row['导入条件'] ?? '')
    const words = condition.split(/[,，;；\s]+/).filter(w => w.length > 0)
    for (const w of words) {
      keywords[w] = (keywords[w] || 0) + 1
    }
  }
  return keywords
}

// 按负责人统计
export function dynamicsByOwner(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    dist[owner] = (dist[owner] || 0) + 1
  }
  return dist
}

// 跨模块：检查动态导入的目标模块是否已登记
export function checkDynamicModuleRegistered(targetModule: string, moduleRows: EntryRow[]): boolean {
  return moduleRows.some(r => {
    const path = String(r['模块路径'] ?? '')
    return path.includes(targetModule) || targetModule.includes(path)
  })
}

// 按版本统计
export function dynamicsByVersion(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const version = String(row['生效版本'] ?? '未知')
    dist[version] = (dist[version] || 0) + 1
  }
  return dist
}