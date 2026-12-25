# /v4, a train ride: paused, not finished

The sources are saved here but built by nothing yet, so nothing of it is on the site. As a whole they do not
compile: `core/cabin.blood` and `core/engine.blood` still store closures in variables, and `engine.blood` has two
untyped tuples (`number`, `letters`). The other parts pass the checker. Nearly finished: folk, wild, town, rail, land, sound,
sky. Still a stub: `web/audio.js`.

To go on: apply this to the build, fix those two files, run `blood check --all-errors`.

```diff
diff --git a/build.sh b/build.sh
index dc48b32..28aa388 100755
--- a/build.sh
+++ b/build.sh
@@ -1,5 +1,5 @@
 #!/usr/bin/env bash
-# Builds dist/index.html, dist/v2/index.html and dist/v3/index.html: one page each, with the Blood module inside it.
+# Builds dist/index.html, dist/v2/index.html, dist/v3/index.html and dist/v4/index.html: one page each, with the Blood module inside it.
 set -euo pipefail
 cd "$(dirname "$0")"
 export BLOOD_CC="${BLOOD_CC:-clang-20}" BLOOD_WASM_LD="${BLOOD_WASM_LD:-$(command -v wasm-ld-20 || command -v wasm-ld)}"
@@ -7,5 +7,6 @@ mkdir -p dist build
 blood build web --emit cdylib --target wasm32-unknown-unknown -o build/santa.wasm
 blood build v2/web --emit cdylib --target wasm32-unknown-unknown -o build/valley.wasm
 blood build v3/web --emit cdylib --target wasm32-unknown-unknown -o build/opera.wasm
+blood build v4/web --emit cdylib --target wasm32-unknown-unknown -o build/rails.wasm
 cp build/santa.wasm dist/santa.wasm
 python3 pack.py
diff --git a/pack.py b/pack.py
index 2de7d80..f43be57 100644
--- a/pack.py
+++ b/pack.py
@@ -4,16 +4,17 @@ def b64(p): return base64.b64encode(pathlib.Path(p).read_bytes()).decode()
 def glsl(*dirs): return {p.stem: p.read_text() for d in dirs for p in sorted(pathlib.Path(d).iterdir())}
 def page(home, wasm, shaders, out, **more):
     given = {**more, "WASM": b64(wasm), "GLSL": shaders}
-    script = "".join(f"const {k} = {json.dumps(v)};\n" for k, v in given.items()) + "".join(p.read_text() for p in (pathlib.Path("web/gl.js"), pathlib.Path(home, "audio.js"), pathlib.Path(home, "host.js")) if p.exists())
+    script = "".join(f"const {k} = {json.dumps(v)};\n" for k, v in given.items()) + "".join(p.read_text() for p in (pathlib.Path("web/gl.js"), pathlib.Path(home, "draw.js"), pathlib.Path(home, "audio.js"), pathlib.Path(home, "host.js")) if p.exists())
     html = pathlib.Path(home, "page.html").read_text().replace('src="me.jpg"', f'src="data:image/jpeg;base64,{b64("web/me.jpg")}"').replace("/*SCRIPT*/", script.replace("</script", "<\\/script"))
     out = pathlib.Path(out); out.parent.mkdir(parents=True, exist_ok=True); out.write_text(html)
     print(f"{out} {len(html) / 1024:.0f} KB")
 page("web", "build/santa.wasm", glsl("web/glsl"), "dist/index.html", VOICES={p.stem: b64(p) for p in sorted(pathlib.Path("web/voices").glob("*.mp3"))})
 # The valley borrows what is not its own: shadows, bloom, film.
 page("v2/web", "build/valley.wasm", glsl("web/glsl", "v2/web/glsl"), "dist/v2/index.html")
-sounds = int(re.search(r"pub const SOUNDS: u32 = (\d+)", pathlib.Path("v3/core/sound.blood").read_text())[1])
-page("v3/web", "build/opera.wasm", glsl("web/glsl", "v3/web/glsl"), "dist/v3/index.html", SOUNDS=sounds)
+def sounds(v): return int(re.search(r"pub const SOUNDS: u32 = (\d+)", pathlib.Path(v, "core/sound.blood").read_text())[1])
+page("v3/web", "build/opera.wasm", glsl("web/glsl", "v3/web/glsl"), "dist/v3/index.html", SOUNDS=sounds("v3"))
+page("v4/web", "build/rails.wasm", glsl("web/glsl", "v4/web/glsl"), "dist/v4/index.html", SOUNDS=sounds("v4"))
 shutil.copy("web/card.jpg", "dist/card.jpg")
-for v in ("v2", "v3"): shutil.copy(f"{v}/web/card.jpg", f"dist/{v}/card.jpg")
+for v in ("v2", "v3", "v4"): shutil.copy(f"{v}/web/card.jpg", f"dist/{v}/card.jpg")
 # Vercel gives the analytics script its address while it builds, so the pages are finished there.
 for f in ("vercel.json", "site.sh"): shutil.copy(f"web/{f}", f"dist/{f}")
diff --git a/web/site.sh b/web/site.sh
index ec03b9e..7d53700 100644
--- a/web/site.sh
+++ b/web/site.sh
@@ -2,11 +2,11 @@
 # Runs on Vercel, in dist: puts the pages in out/ and tells them where the analytics script is.
 # A project without analytics keeps the usual address.
 set -euo pipefail
-mkdir -p out/v2 out/v3
+mkdir -p out/v2 out/v3 out/v4
 cp index.html card.jpg out/
-for v in v2 v3; do cp $v/index.html $v/card.jpg out/$v/; done
+for v in v2 v3 v4; do cp $v/index.html $v/card.jpg out/$v/; done
 P=$(node -p 'JSON.parse(process.env.VERCEL_OBSERVABILITY_CLIENT_CONFIG || "{}").analytics?.scriptSrc ?? "_vercel/insights/script.js"')
-for f in out/index.html out/v2/index.html out/v3/index.html; do
+for f in out/index.html out/v2/index.html out/v3/index.html out/v4/index.html; do
   sed -i "s#/_vercel/insights/script.js#/$P#" "$f"
   grep -q "src=./$P" "$f"
 done
diff --git a/workspace.blood b/workspace.blood
index 467da3a..d15cb26 100644
--- a/workspace.blood
+++ b/workspace.blood
@@ -1 +1 @@
-Workspace { members: ["core", "web", "v2/core", "v2/web", "v3/core", "v3/web"] }
+Workspace { members: ["core", "web", "v2/core", "v2/web", "v3/core", "v3/web", "v4/core", "v4/web"] }
```
