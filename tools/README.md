# tools/ — 体积基准复核脚本

- `image-build.sh <源码目录> <工作目录> <产物目录>`：在干净目录中用 Node 20（`../builds/node20`，
  与 `node:20-alpine` 同主版本）按 Dockerfile 相同参数 `npm ci --no-audit --no-fund` 安装同一份
  锁文件依赖并执行 `npm run build`，复现镜像内构建。
- `compare-dist.mjs <目录A> <目录B> <输出JSON> [标签A] [标签B]`：逐字节（sha256）比较两套发布产物。
- `cold-open.mjs <baseURL> <入口路径> <输出JSON> [--click 选择器] [--expect 选择器]`：用全新
  Playwright 浏览器上下文冷打开入口，记录每个响应真实收到的字节（CDP `encodedDataLength`）。

## 运行 cold-open.mjs 的准备

1. `npm install`（本目录，依赖 playwright）。
2. Chromium 由环境变量 `PLAYWRIGHT_BROWSERS_PATH` 指向的缓存提供；若无缓存，执行
   `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 npx playwright install chromium`。
3. 若系统缺少 Chromium 运行库且无 root 权限，可按本次做法补齐到本地目录：

```bash
mkdir -p /tmp/debs /tmp/chromium-libs && cd /tmp/debs
apt-get -o Dir::State::Lists=/tmp/apt/lists -o Dir::Cache=/tmp/apt/cache \
  -o Dir::State::status=/var/lib/dpkg/status update   # 先准备软件包索引
apt-get -o Dir::State::Lists=/tmp/apt/lists -o Dir::Cache=/tmp/apt/cache \
  -o Dir::State::status=/var/lib/dpkg/status download \
  libnss3 libnspr4 libatk1.0-0 libatk-bridge2.0-0 libatspi2.0-0 libcups2 \
  libdbus-1-3 libdrm2 libgbm1 libxkbcommon0 libxcomposite1 libxdamage1 \
  libxfixes3 libxrandr2 libasound2 libxi6 libwayland-server0 libavahi-client3 libavahi-common3
for d in *.deb; do dpkg-deb -x "$d" /tmp/chromium-libs; done
export LD_LIBRARY_PATH=/tmp/chromium-libs/lib/aarch64-linux-gnu:/tmp/chromium-libs/usr/lib/aarch64-linux-gnu
```
