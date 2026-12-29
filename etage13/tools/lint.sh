#!/usr/bin/env bash
# ESLint 9 via Docker, comme chat2/tools/lint.sh.
set -euo pipefail
cd "$(dirname "$0")/../.."
docker run --rm -v "$PWD":/app -w /app -v chat2-npm-cache:/root/.npm node:20 \
  npx -y eslint@9 -c etage13/eslint.config.js etage13/js etage13/test "$@"
