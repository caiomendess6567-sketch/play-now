#!/usr/bin/env bash
# Builds the Windows app: Node server build + Electron package (win32 x64) in /tmp.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
W=/tmp/pwbuild; rm -rf $W/src-copy $W/app; mkdir -p $W
rsync -a --exclude node_modules --exclude .git --exclude dist --exclude .output "$ROOT/" $W/src-copy/
ln -s "$ROOT/node_modules" $W/src-copy/node_modules
cp "$ROOT/desktop/vite.config.desktop.ts" $W/src-copy/vite.config.ts
(cd $W/src-copy && LOVABLE_SANDBOX= DEV_SERVER__PROJECT_PATH= npx vite build)
mkdir -p $W/app && cp -a "$ROOT"/desktop/{main.cjs,preload.cjs,service-preload.cjs,package.json,build} $W/app/
cp -a $W/src-copy/.output $W/app/server
echo staged
