"""Write window.MINDMAP_DATA into index.html with json.dumps (never string interpolation)."""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(HERE, "..", "index.html")
F = ["01-four-layers-four-promises.html", "02-raw-land-it-untouched.html", "03-bronze-glue-jobs-that-extract.html",
     "04-silver-clean-conform-dedupe.html", "05-gold-tables-people-query.html", "06-schedules-triggers-and-the-bench.html"]
S = [
    ("Four layers,\nfour promises", "#34D399", ["Promises and gates", "A path back to a file", "Three vocabularies"]),
    ("Raw: land it\nuntouched", "#34D399", ["Prefixes per source, date", "Immutability and replay", "The landing manifest"]),
    ("Bronze: Glue jobs\nthat extract", "#FBBF24", ["Anatomy of a Glue job", "DynamicFrame", "Job bookmarks"]),
    ("Silver: clean,\nconform, dedupe", "#FB923C", ["Dedupe key, latest wins", "DQDL rules", "Quarantine, not drop"]),
    ("Gold: tables\npeople query", "#FB923C", ["Partition keys", "Small files, compaction", "The Gold contract"]),
    ("Triggers and\nthe bench", "#F87171", ["Four trigger types", "Loud and quiet failures", "The promotion ladder"]),
]
data = {"title": "Medallion Lake\non AWS", "centerColor": "#5C3626", "sessions": [
    {"label": l, "href": "courses/" + f, "color": c, "concepts": [{"label": x, "href": "courses/" + f} for x in cs]}
    for f, (l, c, cs) in zip(F, S)]}
html = open(P).read()
block = "<script>\nwindow.MINDMAP_DATA = " + json.dumps(data, indent=1) + ";\n</script>"
html, n = re.subn(r"<script>\nwindow\.MINDMAP_DATA = .*?;\n</script>", lambda m: block, html, flags=re.S)
assert n == 1
open(P, "w").write(html)
print("ok")
