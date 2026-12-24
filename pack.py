"""Puts the module, the shaders and the script into one page."""
import base64, json, pathlib
wasm = base64.b64encode(pathlib.Path("dist/santa.wasm").read_bytes()).decode()
glsl = {p.stem: p.read_text() for p in sorted(pathlib.Path("web/glsl").iterdir())}
voices = {p.stem: base64.b64encode(p.read_bytes()).decode() for p in sorted(pathlib.Path("web/voices").glob("*.mp3"))}
script = f"const VOICES = {json.dumps(voices)};\nconst WASM = {json.dumps(wasm)};\nconst GLSL = {json.dumps(glsl)};\n" + pathlib.Path("web/host.js").read_text()
page = pathlib.Path("web/page.html").read_text().replace('src="me.jpg"', 'src="data:image/jpeg;base64,' + base64.b64encode(pathlib.Path("web/me.jpg").read_bytes()).decode() + '"').replace("/*SCRIPT*/", script.replace("</script", "<\\/script"))
pathlib.Path("dist/index.html").write_text(page)
print(f"dist/index.html {len(page) / 1024:.0f} KB")
pathlib.Path("dist/card.jpg").write_bytes(pathlib.Path("web/card.jpg").read_bytes())
# Vercel gives the analytics script its address while it builds, so the page is finished there.
pathlib.Path("dist/vercel.json").write_bytes(pathlib.Path("web/vercel.json").read_bytes())
