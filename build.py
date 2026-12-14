"""Builds index.html from the files in src/.  Run:  python build.py"""
from pathlib import Path
src = Path(__file__).parent / "src"
js = "".join((src / f).read_text(encoding="utf-8") for f in
             ["0-config.js", "2-scene.js", "3-words.js", "4-game.js", "5-flow.js"])
html = (src / "1-head.html").read_text(encoding="utf-8") + "<script>\n" + js + "</script>\n</body></html>\n"
(Path(__file__).parent / "index.html").write_text(html, encoding="utf-8")
print("index.html built")
