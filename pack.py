"""Puts each game's module, shaders and script into one page."""
import base64, json, pathlib, re, shutil
def b64(p): return base64.b64encode(pathlib.Path(p).read_bytes()).decode()
def glsl(*dirs): return {p.stem: p.read_text() for d in dirs for p in sorted(pathlib.Path(d).iterdir())}
def page(home, wasm, shaders, out, **more):
    given = {**more, "WASM": b64(wasm), "GLSL": shaders}
    script = "".join(f"const {k} = {json.dumps(v)};\n" for k, v in given.items()) + "".join(p.read_text() for p in (pathlib.Path("web/gl.js"), pathlib.Path(home, "draw.js"), pathlib.Path(home, "audio.js"), pathlib.Path(home, "host.js")) if p.exists())
    html = pathlib.Path(home, "page.html").read_text().replace('src="me.jpg"', f'src="data:image/jpeg;base64,{b64("web/me.jpg")}"').replace("/*SCRIPT*/", script.replace("</script", "<\\/script"))
    out = pathlib.Path(out); out.parent.mkdir(parents=True, exist_ok=True); out.write_text(html)
    print(f"{out} {len(html) / 1024:.0f} KB")
page("web", "build/santa.wasm", glsl("web/glsl"), "dist/index.html", VOICES={p.stem: b64(p) for p in sorted(pathlib.Path("web/voices").glob("*.mp3"))})
# The valley borrows what is not its own: shadows, bloom, film.
page("v2/web", "build/valley.wasm", glsl("web/glsl", "v2/web/glsl"), "dist/v2/index.html")
def sounds(v): return int(re.search(r"pub const SOUNDS: u32 = (\d+)", pathlib.Path(v, "core/sound.blood").read_text())[1])
rondo = float(re.search(r"pub const RONDO: f32 = ([\d.]+)", pathlib.Path("v3/core/concert.blood").read_text())[1])
page("v3/web", "build/opera.wasm", glsl("web/glsl", "v3/web/glsl"), "dist/v3/index.html", SOUNDS=sounds("v3"), RONDO=rondo)
page("v4/web", "build/rails.wasm", glsl("web/glsl", "v4/web/glsl"), "dist/v4/index.html", SOUNDS=sounds("v4"))
shutil.copy("web/card.jpg", "dist/card.jpg")
for v in ("v2", "v3", "v4"): shutil.copy(f"{v}/web/card.jpg", f"dist/{v}/card.jpg")
# Vercel gives the analytics script its address while it builds, so the pages are finished there.
for f in ("vercel.json", "site.sh"): shutil.copy(f"web/{f}", f"dist/{f}")
