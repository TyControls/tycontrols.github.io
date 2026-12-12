#!/usr/bin/env python3
"""Build the static site from the repository. Python standard library only."""
import html as html_module
import json, os, re, shutil, struct
from pathlib import Path
from urllib.parse import quote
ROOT = Path(__file__).resolve().parents[2]
SOURCE = Path(os.environ.get("TYCONTROLS_SOURCE_DIR", str(ROOT / "upstream"))).resolve()
OUT = ROOT / "build"
marker = OUT / ".tycontrols-site-output"
if OUT.exists() and any(OUT.iterdir()) and not marker.exists():
    raise SystemExit("Refusing to replace an unrecognized build/ directory")
if OUT.exists(): shutil.rmtree(OUT)
OUT.mkdir(exist_ok=True)
marker.touch()
def read(name):
    base = ROOT if name.startswith("website/") else SOURCE
    return (base / name).read_text(encoding="utf-8")
readme = read("README.md")
count = re.search(r"(\d+) 个控件", readme).group(1)
themes = re.search(r"(\d+) 个内置主题", readme).group(1)
version = re.search(r"## \[([^\]]+)\]", read("CHANGELOG.md")).group(1)
# A component's own README link identifies the document and, for shared
# guides, the section. Translated headings can have different fragments.
control_row = re.compile(r"^\|\s*\[`(TTy\w+)`\]\((docs/controls/[^)]+\.md(?:#[^)]+)?)\)\s*\|\s*(.*?)\s*\|\s*$")
def parse(text):
    category = None
    rows = {}
    for line in text.splitlines():
        if line.startswith("## "):
            category = None
        if line.startswith("### "):
            category = line[4:].split("·")[0].strip() if "TyControls" in line else None
        match = control_row.match(line)
        if not match or not category: continue
        name, target, description = match.groups()
        if name in rows: raise SystemExit("Duplicate control: " + name)
        path, _, anchor = target.partition("#")
        if not (SOURCE / path).is_file(): raise SystemExit("Missing control document: " + path)
        url = "guide.html?doc=" + quote(path.replace(".en.md", ".md"), safe="/")
        if anchor: url += "#doc-" + quote(anchor)
        description = re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", description).replace("`", "")
        rows[name] = dict(name=name, category=category, description=description, url=url)
    return rows
chinese = parse(readme)
english = parse(read("README.en.md"))
if len(chinese) != int(count) or chinese.keys() != english.keys():
    raise SystemExit(f"README catalogs disagree: {len(chinese)} Chinese, {len(english)} English, expected {count}")
rows = list(chinese.values())
for row in rows:
    e = english[row["name"]]
    row.update(descriptionEn=e["description"], categoryEn=e["category"], urlEn=e["url"])
shutil.copytree(ROOT / "website/assets", OUT / "assets", dirs_exist_ok=True)
# Reuse the project's real application mark. The 256px ICO entry is already
# PNG: copy its original bytes, without redrawing or resampling the artwork.
icon = SOURCE / "examples/classic/demo/demo.ico"
icon_bytes = icon.read_bytes()
_, icon_kind, icon_count = struct.unpack_from("<HHH", icon_bytes)
if icon_kind != 1: raise SystemExit("Expected the project's ICO application mark")
for index in range(icon_count):
    width, height, _, _, _, _, size, offset = struct.unpack_from("<BBBBHHII", icon_bytes, 6 + index * 16)
    if (width or 256) == 256 and (height or 256) == 256:
        png = icon_bytes[offset:offset + size]
        if png.startswith(b"\x89PNG\r\n\x1a\n"):
            (OUT / "assets/tycontrols-logo.png").write_bytes(png)
            break
else:
    raise SystemExit("The project's icon is missing its original 256px PNG")
shutil.copy2(icon, OUT / "assets/favicon.ico")
(OUT / "assets/controls.json").write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
header, footer = read("website/header.html"), read("website/footer.html")
def internal_document_link(match):
    tag = match.group(0)
    href = re.search(r'href="https://github.com/TyControls/TyControls/blob/main/([^"#]+\.md)(#[^"]*)?"', tag)
    if not href: return tag
    path, anchor = href.groups()
    path = path.replace(".en.md", ".md")
    tag = tag[:href.start()] + 'href="guide.html?doc=' + quote(path, safe="/") + (anchor or "") + '"' + tag[href.end():]
    return re.sub(r' (?:target|rel)="[^"]*"', '', tag)
for page in ["index.html", "components.html", "docs.html", "guide.html", "404.html"]:
    html = read("website/" + page).replace("<!-- HEADER -->", header).replace("<!-- FOOTER -->", footer)
    for key, value in [("COUNT", count), ("THEMES", themes), ("VERSION", version)]:
        html = html.replace("{{" + key + "}}", value)
    html = re.sub(r'<a\b[^>]*>', internal_document_link, html)
    if page == "404.html" and "SITE_BASE_PATH" in os.environ:
        base = "/" + os.environ["SITE_BASE_PATH"].strip("/")
        base = base.rstrip("/") + "/"
        html = html.replace("<head>", '<head><base href="' + html_module.escape(base, quote=True) + '">', 1)
    (OUT / page).write_text(html, encoding="utf-8")
images = OUT / "assets/images"
images.mkdir(exist_ok=True)
for image in (SOURCE / "docs/images").glob("*.png"): shutil.copy2(image, images / image.name)
for theme in ["fluent", "macos", "antdesign", "breeze", "xp"]:
    name = "skin-" + theme + ".png"
    shutil.copy2(SOURCE / "docs/gallery/demo" / name, images / name)
# Keep a same-origin Markdown and image snapshot for unreliable GitHub connections.
upstream = json.loads((ROOT / "upstream.json").read_text())
documents, snapshot_files = {}, []
source_files = list((SOURCE / "docs").rglob("*"))
source_files += [SOURCE / (name + suffix) for name in ["README", "CHANGELOG", "CONTRIBUTING"] for suffix in [".md", ".en.md"]]
for file in sorted(source_files):
    if not file.is_file() or file.suffix.lower() not in {".md", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"}: continue
    relative = file.relative_to(SOURCE).as_posix()
    if relative.startswith("docs/superpowers/"): continue
    destination = OUT / "doc-content" / relative
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(file, destination)
    snapshot_files.append(relative)
    if file.suffix != ".md": continue
    language = "en" if file.name.endswith(".en.md") else "zh"
    canonical = relative.replace(".en.md", ".md")
    title = re.search(r"^#\s+(.+)", file.read_text(encoding="utf-8"), re.M)
    title = re.sub(r"[`*_]", "", title.group(1)) if title else file.stem
    documents.setdefault(canonical, {})[language] = {"path": relative, "title": title}
(OUT / "assets/docs.json").write_text(json.dumps({**upstream, "documents": documents, "files": snapshot_files}, ensure_ascii=False), encoding="utf-8")
licenses = OUT / "assets/licenses"
licenses.mkdir(exist_ok=True)
for package, names in {"marked": ["LICENSE"], "dompurify": ["LICENSE", "LICENSE-MPL"], "github-slugger": ["LICENSE"]}.items():
    for name in names:
        shutil.copy2(ROOT / "node_modules" / package / name, licenses / (package + "-" + name + ".txt"))
(OUT / ".nojekyll").touch()
(OUT / "robots.txt").write_text("User-agent: *\nAllow: /\n")
print(f"Built site: {len(rows)} controls, {themes} themes, changelog {version}")
