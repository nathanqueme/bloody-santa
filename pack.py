"""Puts each game's module, shaders and script into one page."""
import base64, json, pathlib, shutil
def b64(p): return base64.b64encode(pathlib.Path(p).read_bytes()).decode()
def glsl(*dirs): return {p.stem: p.read_text() for d in dirs for p in sorted(pathlib.Path(d).iterdir())}
def page(home, wasm, shaders, out, **more):
    given = {**more, "WASM": b64(wasm), "GLSL": shaders}
    script = "".join(f"const {k} = {json.dumps(v)};\n" for k, v in given.items()) + "".join(pathlib.Path(p).read_text() for p in ("web/gl.js", f"{home}/host.js"))
    html = pathlib.Path(home, "page.html").read_text().replace('src="me.jpg"', f'src="data:image/jpeg;base64,{b64("web/me.jpg")}"').replace("/*SCRIPT*/", script.replace("</script", "<\\/script"))
    out = pathlib.Path(out); out.parent.mkdir(parents=True, exist_ok=True); out.write_text(html)
    print(f"{out} {len(html) / 1024:.0f} KB")
page("web", "build/santa.wasm", glsl("web/glsl"), "dist/index.html", VOICES={p.stem: b64(p) for p in sorted(pathlib.Path("web/voices").glob("*.mp3"))})
# The valley borrows what is not its own: shadows, bloom, film.
page("v2/web", "build/valley.wasm", glsl("web/glsl", "v2/web/glsl"), "dist/v2/index.html")
shutil.copy("web/card.jpg", "dist/card.jpg")
shutil.copy("v2/web/card.jpg", "dist/v2/card.jpg")
# Vercel gives the analytics script its address while it builds, so the pages are finished there.
for f in ("vercel.json", "site.sh"): shutil.copy(f"web/{f}", f"dist/{f}")
