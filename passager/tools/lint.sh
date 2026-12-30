#!/usr/bin/env bash
# ESLint 9 via Docker, comme chat2/tools/lint.sh.
set -euo pipefail
cd "$(dirname "$0")/../.."
docker run --rm -v "$PWD":/app -w /app -v chat2-npm-cache:/root/.npm node:20 \
  npx -y eslint@9 -c passager/eslint.config.js passager/js passager/test "$@"
