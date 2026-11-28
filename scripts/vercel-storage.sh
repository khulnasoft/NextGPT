#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "Usage: bash scripts/vercel-storage.sh <kv|blob> [store-name]"
  echo "  kv    provision Upstash Redis from the Vercel Marketplace"
  echo "  blob  create a private Vercel Blob store (default name: nextgpt-backups)"
}

command="${1:-}"

case "$command" in
  kv)
    echo "Provisioning Upstash Redis through the Vercel Marketplace..."
    vercel install upstash
    ;;
  blob)
    name="${2:-nextgpt-backups}"
    echo "Creating private Vercel Blob store: $name"
    vercel storage create "$name" --type blob --access private
    vercel storage connect "$name"
    ;;
  *)
    usage
    exit 1
    ;;
esac

vercel env pull .env.local --yes

echo "Storage credentials written to .env.local."
echo "Select VercelKv or VercelBlob in Settings -> Sync and check the connection."
