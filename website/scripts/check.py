#!/usr/bin/env python3
"""Check deployment artifacts, relative URLs, and upstream source references."""
import json, os, re, sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse
ROOT = Path(__file__).resolve().parents[2]
SOURCE = Path(os.environ.get("TYCONTROLS_SOURCE_DIR", str(ROOT / "upstream"))).resolve()
CHART = Path(os.environ.get("TYADVANCECHART_SOURCE_DIR", str(ROOT / "advancechart"))).resolve()
OUT = ROOT / "build"
errors = []
class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs, self.ids, self.images, self.lang = [], set(), [], None
        self.h1 = 0
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            if a["id"] in self.ids: errors.append("Duplicate id: " + a["id"])
            self.ids.add(a["id"])
        if tag == "html": self.lang = a.get("lang")
        if tag == "h1": self.h1 += 1
        if tag == "img":
            self.images.append(a.get("src"))
            if a.get("src") and "alt" not in a: errors.append("Image without alt: " + str(a.get("src")))
        if tag == "a" and a.get("target") == "_blank" and "noopener" not in a.get("rel", ""):
            errors.append("External link missing noopener: " + str(a.get("href")))
        for attr in ["href", "src", "data-image"]:
            if tag != "base" and a.get(attr): self.refs.append(a[attr])
        if "data-doc" in a:
            stem = a["data-doc"]
            # All translated guides except RTL have maintained English versions.
            if stem != "rtl" and not (SOURCE / "docs" / (stem + ".en.md")).exists():
                errors.append("Missing English guide: " + stem)
chart_pin = json.loads((ROOT / "upstream.json").read_text(encoding="utf-8"))["advanceChart"]
docs = {}
for file in sorted(OUT.glob("*.html")):
    if file.name.startswith("qa-"): continue
    text = file.read_text(encoding="utf-8")
    if "{{" in text or "<!-- HEADER -->" in text or "<!-- FOOTER -->" in text:
        errors.append("Unresolved template: " + file.name)
    parsed = Document(); parsed.feed(text); docs[file.name] = parsed
    if parsed.lang != "zh-CN": errors.append("Missing default language: " + file.name)
    if parsed.h1 != 1: errors.append("Expected one h1: " + file.name)
for name, doc in docs.items():
    for ref in doc.refs:
        u = urlparse(ref)
        if u.scheme in ["http", "https"]:
            chart_prefix = "https://github.com/TyControls/TyAdvanceChart/blob/"
            if ref.startswith(chart_prefix):
                revision, _, path = ref[len(chart_prefix):].partition("/")
                if revision != chart_pin["ref"] or not (CHART / unquote(path)).is_file():
                    errors.append("Invalid TyAdvanceChart example: " + ref)
            prefix = "https://github.com/TyControls/TyControls/"
            if ref.startswith(prefix):
                rel = ref[len(prefix):]
                for kind in ["blob/main/", "tree/main/"]:
                    if rel.startswith(kind) and not (SOURCE / unquote(rel[len(kind):])).exists():
                        errors.append("Missing repository target: " + ref)
            continue
        if u.scheme: continue
        if u.path.startswith("/"): errors.append("Root-relative URL breaks project Pages: " + ref)
        target = (OUT / name).parent / unquote(u.path)
        if not u.path: target = OUT / name
        elif target.is_dir(): target /= "index.html"
        if not target.exists(): errors.append("Missing file: " + ref + " from " + name)
        # The reader creates article headings after rendering Markdown.
        # reader.test.mjs checks these fragments in both language variants.
        elif u.path == "guide.html" and u.fragment.startswith("doc-") and "doc" in parse_qs(u.query):
            continue
        elif u.fragment and target.suffix == ".html" and u.fragment not in docs.get(target.name, Document()).ids:
            errors.append("Missing anchor: " + ref + " from " + name)
controls = json.loads((OUT / "assets/controls.json").read_text(encoding="utf-8"))
expected = int(re.search(r"(\d+) 个控件", (SOURCE / "README.md").read_text(encoding="utf-8")).group(1))
if len(controls) != expected: errors.append("Control count does not match README")
if len({r["name"] for r in controls}) != len(controls): errors.append("Duplicate controls")
for row in controls:
    if not row.get("descriptionEn") or not row.get("description"): errors.append("Missing description: " + row["name"])
    for key in ("url", "urlEn"):
        url = urlparse(row[key])
        rel = parse_qs(url.query).get("doc", [""])[0]
        if url.path != "guide.html" or not rel.startswith("docs/controls/") or not (SOURCE / rel).is_file():
            errors.append("Invalid control API for " + row["name"] + " in " + key)
manifest = json.loads((OUT / "assets/docs.json").read_text(encoding="utf-8"))
if manifest.get("advanceChart") != chart_pin:
    errors.append("Incorrect TyAdvanceChart revision")
if any(path.startswith("docs/superpowers/") for path in manifest["files"]):
    errors.append("Private development documents in the public snapshot")
for canonical, translations in manifest["documents"].items():
    for entry in translations.values():
        snapshot = OUT / "doc-content" / entry["path"]
        path = entry["path"]
        source = CHART / path.removeprefix("advancechart/") if path.startswith("advancechart/") else SOURCE / path
        if not snapshot.exists() or snapshot.read_bytes() != source.read_bytes():
            errors.append("Markdown snapshot differs from upstream: " + entry["path"])
for name, doc in docs.items():
    for ref in doc.refs:
        u = urlparse(ref)
        if u.path == "guide.html":
            path = parse_qs(u.query).get("doc", [""])[0]
            if path not in manifest["documents"]: errors.append("Unknown reader document: " + ref)
for theme in ["win11","material3","macos","fluent","classic","xp"]:
    if not (OUT / "assets/images" / ("skin-" + theme + ".png")).exists():
        errors.append("Missing theme screenshot: " + theme)
for example in ["mail","files","music","message","calendar","recipes"]:
    if not (OUT / "assets/images" / ("modern-" + example + ".png")).exists():
        errors.append("Missing example screenshot: " + example)
if errors:
    print("\n".join(errors)); sys.exit(1)
print(f"PASS: {len(docs)} pages; {len(controls)} unique bilingual controls; assets, links, anchors, API paths, and project-relative URLs.")
