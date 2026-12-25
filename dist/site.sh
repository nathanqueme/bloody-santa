#!/usr/bin/env bash
# Runs on Vercel, in dist: puts the pages in out/ and tells them where the analytics script is.
# A project without analytics keeps the usual address.
set -euo pipefail
mkdir -p out/v2 out/v3 out/v4
cp index.html card.jpg out/
for v in v2 v3 v4; do cp $v/index.html $v/card.jpg out/$v/; done
P=$(node -p 'JSON.parse(process.env.VERCEL_OBSERVABILITY_CLIENT_CONFIG || "{}").analytics?.scriptSrc ?? "_vercel/insights/script.js"')
for f in out/index.html out/v2/index.html out/v3/index.html out/v4/index.html; do
  sed -i "s#/_vercel/insights/script.js#/$P#" "$f"
  grep -q "src=./$P" "$f"
done
