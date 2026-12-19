#!/bin/bash
set -euo pipefail

# List preview deployments matching the meta tag using Vercel CLI.
# Output includes a header; extract deployment URLs/IDs from the first column.
deployments=$(vercel ls --token="$VERCEL_TOKEN" --scope="$VERCEL_TEAM" --meta "base_hash=$META_TAG" 2>/dev/null | awk 'NR>1 {print $1}' | grep -E '\S' || true)

echo "META_TAG ${META_TAG}"
echo "Filtered deployments:"
echo "${deployments}"

if [ -z "${deployments}" ]; then
  echo "No deployments found."
  exit 0
fi

while IFS= read -r dep; do
  [ -z "$dep" ] && continue
  echo "Deleting ${dep}"
  vercel remove "$dep" --yes --token="$VERCEL_TOKEN" --scope="$VERCEL_TEAM"
  echo "Deleted!"
done <<< "${deployments}"
