#!/usr/bin/env bash
set -euo pipefail
PACK="${1:-}"
TARGET="${2:-.}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -z "$PACK" ] || [ ! -d "$SCRIPT_DIR/$PACK" ]; then
  echo "Usage: $0 <pack-slug> [target-repo-dir]" >&2
  echo "Available packs:" >&2
  ls -1 "$SCRIPT_DIR" | grep -E "^[0-9]{2}-" >&2
  exit 1
fi
mkdir -p "$TARGET"
cp "$SCRIPT_DIR/$PACK/.cursorrules" "$TARGET/.cursorrules"
cp "$SCRIPT_DIR/$PACK/AGENTS.md" "$TARGET/AGENTS.md"
cp "$SCRIPT_DIR/$PACK/CLAUDE.md" "$TARGET/CLAUDE.md"
echo "Installed $PACK (.cursorrules, AGENTS.md, CLAUDE.md) -> $TARGET"
