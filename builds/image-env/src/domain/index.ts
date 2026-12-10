import * as module from './module'
import * as split from './split'
import * as imports from './imports'
import * as shared from './shared'
import * as vendor from './vendor'
import * as entry from './entry'
import * as dynamic from './dynamic'
import * as size from './size'
import * as dead from './dead'
import * as cycled from './cycled'
import * as extract from './extract'
import * as hashes from './hashes'
import * as runtime from './runtime'
import * as async_chunk from './async_chunk'
import * as sourcemap from './sourcemap'
import * as report2 from './report2'
import * as compare2 from './compare2'
import * as brotli from './brotli'

const DOMAINS = {
  module,
  split,
  imports,
  shared,
  vendor,
  entry,
  dynamic,
  size,
  dead,
  cycled,
  extract,
  hashes,
  runtime,
  async_chunk,
  sourcemap,
  report2,
  compare2,
  brotli,
}

export function domainFor(key: string) {
  const domain = DOMAINS[key as keyof typeof DOMAINS]
  if (!domain) throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  return domain
}
