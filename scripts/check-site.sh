#!/usr/bin/env bash
set -euo pipefail
: "${BASE_PATH:?Missing deployment mount}"
npm run build
node scripts/static-site.mjs
npm run e2e
npm run e2e:offline
printf '%s\n' "${GITHUB_SHA:-local}" > dist/revision.txt
