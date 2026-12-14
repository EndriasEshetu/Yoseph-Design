#!/usr/bin/env bash
set -Eeuo pipefail

if [[ -z "${MONGODB_URI:-}" ]]; then
  echo "MONGODB_URI is required." >&2
  exit 1
fi

if ! command -v mongodump >/dev/null 2>&1; then
  echo "mongodump is required; install MongoDB Database Tools first." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="${BACKUP_DIR:-"$SCRIPT_DIR/../backups"}"
mkdir -p "$BACKUP_DIR"

timestamp="$(date -u +'%Y-%m-%d_%H-%M-%S')"
backup_file="$BACKUP_DIR/yoseph-mongo-${timestamp}.archive.gz"
temporary_file="${backup_file}.tmp"
trap 'rm -f "$temporary_file"' EXIT

mongodump --uri="$MONGODB_URI" --archive="$temporary_file" --gzip
mv "$temporary_file" "$backup_file"

find "$BACKUP_DIR" -maxdepth 1 -type f -name 'yoseph-mongo-*.archive.gz' -print \
  | LC_ALL=C sort -r \
  | tail -n +15 \
  | while IFS= read -r old_backup; do
      [[ -z "$old_backup" ]] || rm -f "$old_backup"
    done

trap - EXIT
echo "MongoDB backup created: $backup_file"
