#!/usr/bin/env bash
set -euo pipefail

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
cli="$root/cli/ecu.mjs"
if command -v cygpath >/dev/null 2>&1; then
  cli=$(cygpath -w "$cli")
fi
exec node "$cli" setup "$@"
