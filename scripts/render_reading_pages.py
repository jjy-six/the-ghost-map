from pathlib import Path
from html import escape
from urllib.parse import urlsplit, urlunsplit
import os
import markdown
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
PAGES = {
    "data/temporal/README.md": ("temporal-methods", "temporal"),
    "docs/PHASE_5E1_TEMPORAL_DATA_AUDIT.md": ("temporal-data-audit", "evidence"),
    "data/water/README.md": ("water-methods", "water"),
    "data/kde/README.md": ("kde-methods", "kde"),
    "data/README.md": ("snowdata-sources", "water"),
    "docs/PHASE_5D_PUMP_ANALYSIS_REPORT.md": ("water-analysis-report", "water"),
    "docs/PHASE_5D1_DOCUMENT_ENCODING_REPORT.md": ("document-encoding-report", "water"),
}


def render(source, name, section):
    destination = ROOT / "docs" / f"{name}.html"
    body = BeautifulSoup(markdown.markdown(source.read_text(encoding="utf-8"),
                         extensions=["tables", "fenced_code", "toc"]), "html.parser")
    for link in body.select("a[href]"):
        parts = urlsplit(link["href"])
        if parts.netloc == "127.0.0.1:8765" and parts.path == "/index.html":
            link["href"] = urlunsplit(("", "", "../index.html", parts.query, parts.fragment))
        elif not parts.scheme and not parts.netloc and parts.path:
            target = (source.parent / parts.path).resolve()
            page = PAGES.get(target.relative_to(ROOT).as_posix())
            if page:
                target = ROOT / "docs" / f"{page[0]}.html"
            path = Path(os.path.relpath(target, destination.parent)).as_posix()
            link["href"] = urlunsplit(("", "", path, parts.query, parts.fragment))
    for table in body.find_all("table"):
        table.wrap(body.new_tag("div", attrs={"class": "reading-table", "tabindex": "0",
                   "role": "region", "aria-label": "文档表格，可横向滚动"}))
        for cell in table.select("thead th"):
            cell["scope"] = "col"
    chapter = {"water": "Water Infrastructure", "kde": "Spatial Distribution", "evidence": "Evidence &amp; Conclusion", "temporal": "Temporal Patterns"}[section]
    related = ('<p><a href="water-analysis-report.html">Phase 5D 分析与测试报告</a></p>'
               if name == "water-methods" else "")
    destination.write_text(f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(body.h1.get_text())} | THE GHOST MAP</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="../css/map.css">
<link rel="stylesheet" href="../css/reading.css">
</head>
<body>
<header class="mast reading">
  <a class="brand" href="../index.html">THE GHOST MAP</a>
  <a href="../index.html#{section}">返回原网页章节</a>
</header>
<main class="reading">
  <p class="eyebrow" lang="en">{chapter}</p>
  <p class="control-note">从主网页打开后，切回原标签页即可继续使用原地图状态。</p>
  <article>
{body}
  </article>
{related}
</main>
</body>
</html>
""", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    for filename, (name, section) in PAGES.items():
        source = ROOT / filename
        if source.is_file():
            render(source, name, section)
