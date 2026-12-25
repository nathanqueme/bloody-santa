#!/usr/bin/env bash
# Runs on Vercel, in dist: puts the pages in out/ and tells them where the analytics script is.
set -euo pipefail
mkdir -p out/v2
cp index.html card.jpg out/
cp v2/index.html v2/card.jpg out/v2/
P=$(node -p 'JSON.parse(process.env.VERCEL_OBSERVABILITY_CLIENT_CONFIG).analytics.scriptSrc')
for f in out/index.html out/v2/index.html; do
  sed -i "s#/_vercel/insights/script.js#/$P#" "$f"
  grep -q "src=./$P" "$f"
done
