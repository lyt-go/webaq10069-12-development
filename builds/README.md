# 体积基准档案（生产构建）

本目录保存生产构建流程的体积基准证据：三套真实制品、逐字节比较单、浏览器冷打开观测。
应用内对应记录：拆包报告 REPO-0006~0009、版本对比 COMP-0006/0007、体积统计 SIZE-0006~0009。

## 三套制品

| 目录 | 来源 | 说明 |
| --- | --- | --- |
| `host-dist/` | 宿主 `npm ci` + `npm run build`（Node 22） | 旧基准 1.0.0，7 个发布文件，合计 205479B |
| `image-dist/` | 镜像环境干净目录 `npm ci --no-audit --no-fund` + `npm run build`（Node 20，同一份 package-lock.json） | 与 host-dist 逐字节相同（sha256 逐一相等） |
| `current-dist/` | 更正后的当前发布 1.0.1：`npm run build -- --minify false` | 无压缩第三套制品，7 个文件，合计 441566B |

`frontend/dist/` 与 `current-dist/` 一致（发布人最后产出的那套）。镜像构建工作目录在
`image-env/`，可用 `tools/image-build.sh` 重建；`node20/` 是该构建使用的 Node 20 运行时。

## 比较单与冷打开观测（observations/）

| 文件 | 内容 |
| --- | --- |
| `round1-host-vs-image.json` | 宿主 vs 镜像：7 个文件 sha256 全部相同（同标签对照 COMP-0006，已办结仅存档） |
| `round2-old-vs-current.json` | 旧基准 vs 当前发布：7 个文件全部不同，+236087B（COMP-0007） |
| `round1-index.json` / `round1-desk.json` | 旧基准两次冷打开观测（REPO-0006/0007，原样保留可回查） |
| `round2-index.json` / `round2-desk.json` | 当前发布冷访问复查（REPO-0008/0009，真实响应字节，未沿用前两次） |

冷打开口径：全新浏览器上下文 + `Network.setCacheDisabled(true)`，字节数取 CDP
`Network.loadingFinished` 的 `encodedDataLength`（线上实际收到，含响应头）；
应用记录中的响应体合计另行列出，可用文件字节复核。

## 复现

```bash
# 宿主构建
cd frontend && npm ci && npm run build

# 镜像环境构建（干净目录 + Node 20 + 同一份锁文件）
tools/image-build.sh /workspace/frontend /workspace/builds/image-env /workspace/builds/image-dist

# 逐字节比较两套产物
node tools/compare-dist.mjs builds/host-dist builds/image-dist builds/observations/round1-host-vs-image.json host image

# 冷打开观测（需先静态伺服某套产物，如 python3 -m http.server 8137 --directory builds/host-dist）
node tools/cold-open.mjs http://127.0.0.1:8137 / builds/observations/round1-index.json --expect '#app .app-shell'
node tools/cold-open.mjs http://127.0.0.1:8137 /desk.html builds/observations/round1-desk.json --click '#open' --expect 'h1'
```

`tools/cold-open.mjs` 依赖 Playwright Chromium；若系统缺少运行库，见 `tools/README.md`。
