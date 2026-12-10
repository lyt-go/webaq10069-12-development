#!/usr/bin/env bash
# 镜像环境构建：复刻 frontend/Dockerfile 的依赖安装步骤（npm ci --no-audit --no-fund），
# 在干净目录中用 Node 20（与 node:20-alpine 同主版本）执行同一份 package-lock.json 的构建。
# 用法：tools/image-build.sh <源码目录> <工作目录> <产物输出目录>
set -euo pipefail

SRC_DIR="${1:?源码目录，例如 /workspace/frontend}"
WORK_DIR="${2:?干净工作目录（会被重建）}"
OUT_DIR="${3:?产物输出目录}"
NODE20_BIN="${NODE20_BIN:-/workspace/builds/node20/bin}"

export PATH="${NODE20_BIN}:${PATH}"

echo "== 镜像环境 =="
node --version
npm --version

echo "== 重建干净工作目录：${WORK_DIR} =="
rm -rf "${WORK_DIR}"
mkdir -p "${WORK_DIR}"
# 与镜像构建上下文一致：只带源码与锁文件，不带宿主 node_modules / dist
cp "${SRC_DIR}/package.json" "${SRC_DIR}/package-lock.json" "${SRC_DIR}/tsconfig.json" \
   "${SRC_DIR}/vite.config.ts" "${SRC_DIR}/index.html" "${SRC_DIR}/desk.html" \
   "${SRC_DIR}/desk.js" "${SRC_DIR}/profile.js" "${WORK_DIR}/"
cp -r "${SRC_DIR}/src" "${WORK_DIR}/src"

cd "${WORK_DIR}"
echo "== npm ci（与 Dockerfile 相同参数）=="
npm ci --no-audit --no-fund

echo "== npm run build =="
npm run build

echo "== 导出产物到 ${OUT_DIR} =="
rm -rf "${OUT_DIR}"
cp -r "${WORK_DIR}/dist" "${OUT_DIR}"
find "${OUT_DIR}" -type f | sort
