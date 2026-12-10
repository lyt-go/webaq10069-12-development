import type { EntryRow } from '@/data/types'

export const MODULE = 'extract'
export const ENTITY = 'CSS抽离'
export const NAME = 'CSS抽离'
export const OPERATION_TERM = "确认抽离"
export const FIELDS = ["样式文件", "提取规则", "生成路径", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["样式文件", "提取规则", "生成路径"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认抽离": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

const STYLE_EXT_RE = /\.(css|scss|less|styl|sass)$/
const VALID_RULES = ['MiniCssExtractPlugin', 'style-loader', 'css-loader', 'postcss', 'sass-loader', 'less-loader', '手动提取']

export function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  for (const field of REQUIRED_FIELDS) {
    if (!values[field]?.trim()) {
      errors.push(field)
    }
  }
  if (values['样式文件']?.trim() && !STYLE_EXT_RE.test(values['样式文件'].trim())) {
    errors.push('样式文件必须以 .css/.scss/.less/.styl/.sass 结尾')
  }
  if (values['提取规则']?.trim() && !VALID_RULES.includes(values['提取规则'].trim())) {
    errors.push(`提取规则必须为：${VALID_RULES.join('、')}`)
  }
  if (values['生成路径']?.trim() && !values['生成路径'].trim().startsWith('/')) {
    errors.push('生成路径必须以 / 开头')
  }
  if (values['登记编号']?.trim() && !/^EXTR-\d{4}$/.test(values['登记编号'].trim())) {
    errors.push('登记编号格式需为 EXTR-XXXX')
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
  const ruleDist: Record<string, number> = {}
  for (const row of rows) {
    const rule = String(row['提取规则'] ?? '未指定')
    ruleDist[rule] = (ruleDist[rule] || 0) + 1
  }
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus,
    ruleDist,
    uniqueStyleFiles: new Set(rows.map(r => String(r['样式文件'] ?? ''))).size,
  }
}

// 按提取规则分类统计
export function extractByRule(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const rule = String(row['提取规则'] ?? '未指定')
    dist[rule] = (dist[rule] || 0) + 1
  }
  return dist
}

// 按样式文件类型分类
export function extractByStyleType(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const file = String(row['样式文件'] ?? '')
    const ext = file.includes('.') ? file.split('.').pop() || '未知' : '未知'
    dist[ext] = (dist[ext] || 0) + 1
  }
  return dist
}

// 检查提取规则与生成路径的一致性
export function validateExtractConsistency(rows: EntryRow[]): { file: string; issues: string[] }[] {
  return rows
    .map(r => {
      const issues: string[] = []
      const file = String(r['样式文件'] ?? '')
      const rule = String(r['提取规则'] ?? '')
      const output = String(r['生成路径'] ?? '')
      if (file.endsWith('.scss') && rule.includes('css-loader') && !rule.includes('sass-loader')) {
        issues.push('scss文件缺少sass-loader处理')
      }
      if (file.endsWith('.less') && !rule.includes('less-loader') && rule.includes('MiniCssExtractPlugin')) {
        issues.push('less文件建议使用less-loader')
      }
      if (output && !output.includes(file.replace(/\.\w+$/, '').split('/').pop() || '')) {
        issues.push('输出路径与源文件名不一致')
      }
      return { file, issues }
    })
    .filter(r => r.issues.length > 0)
}

// 按负责人统计
export function extractByOwner(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const owner = String(row['负责人'] ?? '未知')
    dist[owner] = (dist[owner] || 0) + 1
  }
  return dist
}

// 按输出目录分组
export function extractByOutputDir(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const output = String(row['生成路径'] ?? '')
    const dir = output.split('/').slice(0, -1).join('/') || '/'
    dist[dir] = (dist[dir] || 0) + 1
  }
  return dist
}

// 按版本统计
export function extractByVersion(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const version = String(row['生效版本'] ?? '未知')
    dist[version] = (dist[version] || 0) + 1
  }
  return dist
}