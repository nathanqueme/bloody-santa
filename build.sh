#!/usr/bin/env bash
# Builds dist/index.html, dist/v2/index.html, dist/v3/index.html and dist/v4/index.html: one page each, with the Blood module inside it.
set -euo pipefail
cd "$(dirname "$0")"
export BLOOD_CC="${BLOOD_CC:-clang-20}" BLOOD_WASM_LD="${BLOOD_WASM_LD:-$(command -v wasm-ld-20 || command -v wasm-ld)}"
mkdir -p dist build
blood build web --emit cdylib --target wasm32-unknown-unknown -o build/santa.wasm
blood build v2/web --emit cdylib --target wasm32-unknown-unknown -o build/valley.wasm
blood build v3/web --emit cdylib --target wasm32-unknown-unknown -o build/opera.wasm
blood build v4/web --emit cdylib --target wasm32-unknown-unknown -o build/rails.wasm
cp build/santa.wasm dist/santa.wasm
python3 pack.py
