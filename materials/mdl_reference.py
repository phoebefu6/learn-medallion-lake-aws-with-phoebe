#!/usr/bin/env python3
"""Python twin of assets/mdl-live.js: the same ladder, written independently, from the same sample file.

Internal build script. Not linked from any audience-facing page.
Usage: python3 materials/mdl_reference.py > py.json
Then:  node materials/mdl-node.js > node.json && python3 materials/compare-ladder.py py.json node.json
"""
import json, os, re, sys
from datetime import date, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "..", "assets", "mdl-sample.js")).read()
S = json.loads(src[src.index("window.MDL_SAMPLE = ") + len("window.MDL_SAMPLE = "):].rstrip().rstrip(";"))
C = S["cols"]; N = len(C["oid"]); NM = len(S["months"])
JUNK = {j["i"]: j for j in S["junk"]}
BASE = date(2016, 9, 1)

def month_of(pd):
    d = BASE + timedelta(days=pd)
    return (d.year - 2016) * 12 + d.month - 9

DATE_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$"); NUM_RE = re.compile(r"^-?\d+(\.\d+)?$")
def valid_date(s):
    m = DATE_RE.match(s)
    if not m: return False
    y, mo, d = (int(g) for g in m.groups())
    return y >= 1900 and 1 <= mo <= 12 and 1 <= d <= 31

class Row(object):
    __slots__ = "i junk key type_ok st m dd ed ni val uf b k pd".split()

ROWS = []
for i in range(N):
    r = Row(); r.i = i; r.b = C["b"][i]
    if i in JUNK:
        j = JUNK[i]; num = bool(NUM_RE.match(j["value"]))
        r.junk = True; r.key = j["order_id"]; r.type_ok = valid_date(j["purchase"]) and num
        r.st = S["status"].index(j["status"]) if j["status"] in S["status"] else -1
        r.m = -1; r.dd = -1; r.ed = 0; r.ni = 0; r.uf = -1; r.k = 3; r.pd = -1
        r.val = int(round(float(j["value"]) * 100)) if num else 0
    else:
        r.junk = False; r.key = "ORD-%05d" % C["oid"][i]; r.type_ok = True
        r.st = C["st"][i]; r.pd = C["pd"][i]; r.m = month_of(r.pd); r.dd = C["dd"][i]; r.ed = C["ed"][i]
        r.ni = C["ni"][i]; r.val = C["val"][i]; r.uf = C["uf"][i]; r.k = C["k"][i]
    ROWS.append(r)

RUNGS = [("none", dict(type=0, dedupe=0, late=0, complete=0, strict=0)),
         ("type", dict(type=1, dedupe=0, late=0, complete=0, strict=0)),
         ("dedupe", dict(type=1, dedupe=1, late=0, complete=0, strict=0)),
         ("late", dict(type=1, dedupe=1, late=1, complete=0, strict=0)),
         ("complete", dict(type=1, dedupe=1, late=1, complete=1, strict=0)),
         ("strict", dict(type=1, dedupe=1, late=1, complete=1, strict=1))]

def dedupe(rows):
    best = {}                                  # insertion-ordered: first landing fixes the position
    for r in rows:
        cur = best.get(r.key)
        if cur is None or r.b > cur.b: best[r.key] = r
    return list(best.values())

def aggregate(rows):
    by = [dict(placed=0, delivered=0, late=0, value=0) for _ in range(NM)]
    unk = dict(placed=0, delivered=0, late=0, value=0)
    for r in rows:
        p = unk if r.m < 0 else by[r.m]
        p["placed"] += 1
        if r.st == 0:
            p["delivered"] += 1; p["value"] += r.val
            if r.dd >= 0 and r.dd > r.ed: p["late"] += 1
    t = {k: unk[k] + sum(p[k] for p in by) for k in unk}
    t["late_rate"] = t["late"] / t["delivered"] if t["delivered"] else 0
    return by, unk, t

ref_rows = [r for r in ROWS if r.k in (0, 4) and not (r.st == 0 and r.dd < 0)]
REF_BY, _, REF_T = aggregate(ref_rows)

def run(cfg, off):
    bronze = ROWS + ROWS if off else ROWS
    q = dict(type_check=0, complete_delivered_date=0, strict_all_fields=0); passed = []
    for r in bronze:
        if cfg["type"] and not r.type_ok: q["type_check"] += 1
        elif cfg["complete"] and not r.junk and r.st == 0 and r.dd < 0: q["complete_delivered_date"] += 1
        elif cfg["strict"] and not r.junk and (r.dd < 0 or r.ni == 0): q["strict_all_fields"] += 1
        else: passed.append(r)
    silver = dedupe(passed) if cfg["dedupe"] else passed
    cand = passed if cfg["late"] else [r for r in passed if r.junk or r.b == r.m]
    gold_in = dedupe(cand) if cfg["dedupe"] else cand
    by, unk, t = aggregate(gold_in)
    exact = total = 0
    for m in range(NM):
        a, b = by[m], REF_BY[m]
        if a["placed"] == 0 and b["placed"] == 0: continue
        total += 1
        if all(a[k] == b[k] for k in ("placed", "delivered", "late", "value")): exact += 1
    return dict(raw_rows=N, bronze_rows=len(bronze), quarantine=q, quarantined=sum(q.values()),
                collapsed=len(passed) - len(silver), silver_rows=len(silver), left_behind=len(passed) - len(cand),
                gold_rows_in=len(gold_in),
                gold=dict(placed=t["placed"], delivered=t["delivered"], late=t["late"], late_rate=t["late_rate"],
                          value=t["value"], unknown_placed=unk["placed"]),
                score=dict(months_exact=exact, months_total=total, placed_diff=t["placed"] - REF_T["placed"],
                           delivered_diff=t["delivered"] - REF_T["delivered"], late_diff=t["late"] - REF_T["late"],
                           value_diff=t["value"] - REF_T["value"], late_rate_diff=t["late_rate"] - REF_T["late_rate"])), silver

QUERIES = dict(month=dict(month="2018-03"), state=dict(state="SP"))
PKEYS = ["none", "month", "day", "state", "order_id"]
def partition(key, qn):
    silver = run(dict(RUNGS)["complete"], False)[1]; q = QUERIES[qn]
    qm = S["months"].index(q["month"]) if "month" in q else -1
    qs = S["states"].index(q["state"]) if "state" in q else -1
    parts = {}
    for r in silver:
        pk = {"none": "all", "month": "m%d" % r.m, "day": "d%d" % r.pd, "state": "s%d" % r.uf, "order_id": r.key}[key]
        p = parts.setdefault(pk, [0, False]); p[0] += 1
        prunable = qm >= 0 if key in ("month", "day") else (qs >= 0 if key == "state" else False)
        if not prunable: p[1] = True
        elif key in ("month", "day") and r.m == qm: p[1] = True
        elif key == "state" and r.uf == qs: p[1] = True
    read = sum(1 for p in parts.values() if p[1]); scanned = sum(p[0] for p in parts.values() if p[1])
    match = sum(1 for r in silver if (qm < 0 or (r.m == qm and r.st == 0)) and (qs < 0 or r.uf == qs))
    return dict(key=key, query=qn, rows_total=len(silver), partitions=len(parts), partitions_read=read,
                rows_scanned=scanned, share_scanned=scanned / len(silver), rows_per_file=len(silver) / len(parts),
                rows_matching=match)

out = dict(meta=S["meta"], months=NM, reference=dict(rows=len(ref_rows), total=REF_T),
           rungs={k: run(c, False)[0] for k, c in RUNGS}, rerun={k: run(c, True)[0] for k, c in RUNGS},
           partition={qn: {k: partition(k, qn) for k in PKEYS} for qn in QUERIES})
bc = [0] * NM
for r in ROWS: bc[r.b] += 1
out["batch_rows"] = bc
json.dump(out, sys.stdout, indent=1)
