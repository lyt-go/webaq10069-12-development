import type { EntryRow } from '@/data/types'

export const MODULE = 'report2'
export const ENTITY = '拆包报告'
export const NAME = '拆包报告'
export const OPERATION_TERM = "发布报告"
export const FIELDS = ["报告标题", "分析版本", "改善建议", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["报告标题", "分析版本", "改善建议"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"发布报告": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

const TITLE_RE = /^[a-zA-Z0-9_\-\u4e00-\u9fa5\s]{3,100}$/
const VERSION_RE = /^\d+\.\d+\.\d+(-\w+)?$/

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  if (values['报告标题']?.trim() && !TITLE_RE.test(values['报告标题'].trim())) {
    errors.push('报告标题需3-100个字符，支持中英文数字空格下划线横线')
  }
  if (values['分析版本']?.trim() && !VERSION_RE.test(values['分析版本'].trim())) {
    errors.push('分析版本需符合语义化版本格式，如 1.2.3')
  }
  if (values['改善建议']?.trim() && values['改善建议'].trim().length < 10) {
    errors.push('改善建议不得少于10个字符')
  }
  if (values['登记编号']?.trim() && !/^REPO-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 REPO-XXXX')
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
  const published = rows.filter(r => r.status === '已确认').length
  const draftCount = rows.filter(r => r.status === '草稿').length
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    published,
    draftCount,
    publishRate: rows.length > 0 ? ((published / rows.length) * 100).toFixed(1) + '%' : '0%',
  }
}

// 按版本统计报告数
export function reportsByVersion(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const version = String(row['分析版本'] ?? '未知')
    dist[version] = (dist[version] || 0) + 1
  }
  return dist
}

// 提取改善建议的关键词统计
export function suggestionKeywords(rows: EntryRow[]): Record<string, number> {
  const keywords: Record<string, number> = {}
  const stopWords = new Set(['的', '和', '或', '与', '及', '建议', '可以', '需要', '应该', '可能', '考虑', '已经'])
  for (const row of rows) {
    const suggestion = String(row['改善建议'] ?? '')
    const words = suggestion.split(/[,，;；\s]+/).filter(w => w.length >= 2 && !stopWords.has(w))
    for (const w of words) {
      keywords[w] = (keywords[w] || 0) + 1
    }
  }
  return keywords
}

// 按负责人统计
export function reportsByOwner(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    dist[owner] = (dist[owner] || 0) + 1
  }
  return dist
}

// 按发布状态统计
export function reportsByStatus(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const status of STATUS_ORDER) {
    dist[status] = rows.filter(r => r.status === status).length
  }
  return dist
}

// 跨模块：检查报告版本是否与体积统计版本匹配
export function checkReportVersionAgainstSize(reportVersion: string, sizeRows: EntryRow[]): boolean {
  return sizeRows.some(r => {
    const version = String(r['生效版本'] ?? '')
    return version === reportVersion
  })
}

// 获取最近发布的报告（按ID排序）
export function recentReports(rows: EntryRow[], limit = 5): EntryRow[] {
  return rows
    .filter(r => r.status === '已确认')
    .sort((a, b) => Number(b.id) - Number(a.id))
    .slice(0, limit)
}

// 报告有效性统计
export function reportEffectiveness(rows: EntryRow[]): { valid: number; stale: number } {
  const currentVersion = rows
    .map(r => String(r['分析版本'] ?? ''))
    .sort()
    .pop() || ''
  const valid = rows.filter(r => String(r['分析版本'] ?? '') === currentVersion).length
  return { valid, stale: rows.length - valid }
}