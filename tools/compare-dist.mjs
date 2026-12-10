#!/usr/bin/env node
// 逐字节对比两套发布产物：相对路径、文件大小、sha256 全部核对，输出比较单 JSON。
// 用法：node tools/compare-dist.mjs <目录A> <目录B> <输出JSON> [标签A] [标签B]
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const [dirA, dirB, outPath, labelA = 'host', labelB = 'image'] = process.argv.slice(2)
if (!dirA || !dirB || !outPath) {
  console.error('用法：node tools/compare-dist.mjs <目录A> <目录B> <输出JSON> [标签A] [标签B]')
  process.exit(2)
}

function listFiles(root) {
  const out = []
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name)
      const stat = statSync(full)
      if (stat.isDirectory()) walk(full)
      else out.push(relative(root, full))
    }
  }
  walk(root)
  return out.sort()
}

function fingerprint(root, file) {
  const content = readFileSync(join(root, file))
  return {
    file,
    bytes: content.length,
    sha256: createHash('sha256').update(content).digest('hex'),
  }
}

const filesA = listFiles(dirA)
const filesB = listFiles(dirB)
const fpA = new Map(filesA.map((f) => [f, fingerprint(dirA, f)]))
const fpB = new Map(filesB.map((f) => [f, fingerprint(dirB, f)]))

const allFiles = [...new Set([...filesA, ...filesB])].sort()
const entries = allFiles.map((file) => {
  const a = fpA.get(file)
  const b = fpB.get(file)
  const identical = Boolean(a && b && a.sha256 === b.sha256)
  return {
    file,
    identical,
    [labelA]: a ? { bytes: a.bytes, sha256: a.sha256 } : null,
    [labelB]: b ? { bytes: b.bytes, sha256: b.sha256 } : null,
  }
})

const totalBytes = (fp) => [...fp.values()].reduce((sum, item) => sum + item.bytes, 0)
const report = {
  generatedAt: new Date().toISOString(),
  [labelA]: { dir: dirA, fileCount: filesA.length, totalBytes: totalBytes(fpA) },
  [labelB]: { dir: dirB, fileCount: filesB.length, totalBytes: totalBytes(fpB) },
  fileCountMatch: filesA.length === filesB.length,
  allIdentical: entries.every((entry) => entry.identical),
  entries,
}

writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n')
console.log(`文件数：${filesA.length} vs ${filesB.length}，全部一致：${report.allIdentical}`)
for (const entry of entries) {
  console.log(`${entry.identical ? '相同' : '不同'}  ${entry.file}  ${entry[labelA]?.bytes ?? '-'}B`)
}
process.exit(report.allIdentical && report.fileCountMatch ? 0 : 1)
