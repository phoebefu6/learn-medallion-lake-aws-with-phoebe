#!/usr/bin/env python3
"""Build assets/mdl-sample.js: the layer-promotion bench's rows.

Internal build script. Not linked from any audience-facing page.

Usage:  python3 materials/build_mdl_sample.py <dir-with-olist-csvs>
Fetch:  python3 -c "import kagglehub; print(kagglehub.dataset_download('olistbr/brazilian-ecommerce'))"

Source: Brazilian E-Commerce Public Dataset by Olist (Kaggle), CC BY-NC-SA 4.0.
Tables used: olist_orders_dataset.csv, olist_order_items_dataset.csv, olist_customers_dataset.csv.

What is REAL (from the public rows):
  one row per sampled order: status, purchase date, customer delivery date, estimated delivery
  date, number of item lines, item value (sum of item price, freight excluded), customer state.
  Timestamps are quantised to the calendar day. The 32-character order ids are replaced by
  running numbers. Real defects are kept as found: non-delivered orders with no delivery date,
  orders with no item lines, and delivered orders with no delivery date.
What is CONSTRUCTED (labelled on the widget):
  - the landing batch of every row (Olist has no arrival time): batch = purchase month
  - a seeded set of injected faults: exact duplicate rows, an earlier "shipped" version of some
    orders with the final version landing in the delivery month, rows that land one or two
    batches late, and junk lines (repeated header, test rows, column-shifted rows)
Sample: SEED-drawn N_ORDERS orders plus EVERY delivered order that has no delivery date (8 in the
full data), so the completeness gate has its real cases. That makes this defect more frequent in
the sample than in the full data; the widget says so.
"""
import json, os, random, sys
from datetime import date
import pandas as pd

SEED = 20261129
N_ORDERS = 4000
N_DUP, N_RESTATE, N_LATE, N_JUNK_EACH = 80, 120, 90, 8
BASE = date(2016, 9, 1)
STATUS = ["delivered", "shipped", "canceled", "unavailable", "invoiced", "processing", "created", "approved"]

src = sys.argv[1]
o = pd.read_csv(os.path.join(src, "olist_orders_dataset.csv"))
it = pd.read_csv(os.path.join(src, "olist_order_items_dataset.csv"))
cu = pd.read_csv(os.path.join(src, "olist_customers_dataset.csv"))
full_n = len(o)
agg = it.groupby("order_id").agg(ni=("order_item_id", "count"), val=("price", "sum"))
o = o.merge(agg, how="left", left_on="order_id", right_index=True).merge(cu[["customer_id", "customer_state"]], how="left", on="customer_id")
o["ni"] = o["ni"].fillna(0).astype(int)
o["val"] = (o["val"].fillna(0) * 100).round().astype(int)
o = o.sort_values("order_id").reset_index(drop=True)

forced = o.index[(o.order_status == "delivered") & o.order_delivered_customer_date.isna()].tolist()
rng = random.Random(SEED)
pool = [i for i in range(len(o)) if i not in set(forced)]
pick = sorted(rng.sample(pool, N_ORDERS) + forced)
s = o.loc[pick].reset_index(drop=True)

def day(x):
    if pd.isna(x): return None
    d = pd.Timestamp(x).date()
    return (d - BASE).days

def midx(pd_day):
    d = date.fromordinal(BASE.toordinal() + pd_day)
    return (d.year - 2016) * 12 + d.month - 9

states = sorted(s.customer_state.unique().tolist())
orders = []
for n, r in s.iterrows():
    pdv = day(r.order_purchase_timestamp); ddv = day(r.order_delivered_customer_date); edv = day(r.order_estimated_delivery_date)
    orders.append(dict(oid=n + 1, st=STATUS.index(r.order_status), pd=pdv, dd=-1 if ddv is None else ddv - pdv,
                       ed=edv - pdv, ni=int(r.ni), val=int(r.val), uf=states.index(r.customer_state), m=midx(pdv)))
n_months = max(x["m"] for x in orders) + 1
last_batch = n_months - 1

rows = []            # landed rows: dict + b (batch) + k (kind)
def land(x, b, k, **over):
    y = dict(x); y.update(over); y["b"] = b; y["k"] = k; rows.append(y)

def dmonth(x):       # month index of the delivery date
    return midx(x["pd"] + x["dd"])

cand_restate = [x for x in orders if x["st"] == 0 and x["dd"] >= 0 and dmonth(x) > x["m"] and dmonth(x) <= last_batch]
restate = set(x["oid"] for x in rng.sample(cand_restate, N_RESTATE))
cand_late = [x for x in orders if x["oid"] not in restate and x["m"] <= last_batch - 2]
late = set(x["oid"] for x in rng.sample(cand_late, N_LATE))
for x in orders:
    if x["oid"] in restate:
        land(x, x["m"], 2, st=1, dd=-1)            # injected earlier version: shipped, no delivery date yet
        land(x, dmonth(x), 4)                      # real final row, landing with its delivery month
    elif x["oid"] in late:
        land(x, x["m"] + rng.choice([1, 2]), 4)    # real row, injected late landing
    else:
        land(x, x["m"], 0)
plain = [y for y in rows if y["k"] == 0]
for y in rng.sample(plain, N_DUP):
    land(y, y["b"], 1)                             # injected exact duplicate, same batch
junk = []
def add_junk(order_id, status, purchase, value):
    b = rng.randrange(4, last_batch - 2)
    rows.append(dict(oid=0, st=9, pd=-1, dd=-1, ed=0, ni=0, val=0, uf=0, m=-1, b=b, k=3,
                     _junk=dict(order_id=order_id, status=status, purchase=purchase, value=value)))
for j in range(N_JUNK_EACH):
    add_junk("order_id", "order_status", "order_purchase_timestamp", "price")
    add_junk("TEST-%04d" % (j + 1), "delivered", "0000-00-00", "999.99")
    q = rng.choice(plain)
    add_junk("ORD-%05d" % q["oid"], "2018-03-07", "delivered", states[q["uf"]])

# landing order: by batch, shuffled inside a batch
rows = [(y["b"], rng.random(), y) for y in rows]
rows.sort(key=lambda t: (t[0], t[1]))
rows = [t[2] for t in rows]

cols = {c: [y[c] for y in rows] for c in ["oid", "st", "pd", "dd", "ed", "ni", "val", "uf", "b", "k"]}
junk = [dict(i=i, **y["_junk"]) for i, y in enumerate(rows) if y["k"] == 3]
months = []
for m in range(n_months):
    yy = 2016 + (8 + m) // 12; mm = (8 + m) % 12 + 1
    months.append("%04d-%02d" % (yy, mm))
out = dict(
    meta=dict(source="Brazilian E-Commerce Public Dataset by Olist (Kaggle)", licence="CC BY-NC-SA 4.0",
              full_orders=full_n, sampled_orders=len(orders), seeded_draw=N_ORDERS, forced_defect_rows=len(forced),
              seed=SEED, rows=len(rows), injected=dict(duplicate=N_DUP, earlier_version=N_RESTATE,
              late_landing=N_LATE + N_RESTATE, junk=3 * N_JUNK_EACH)),
    base="2016-09-01", status=STATUS, states=states, months=months, cols=cols, junk=junk)
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "mdl-sample.js")
with open(dst, "w") as f:
    f.write("/* Layer-promotion bench rows. Real rows: Brazilian E-Commerce Public Dataset by Olist, CC BY-NC-SA 4.0.\n"
            "   Landing batches and injected faults are constructed. Generated by materials/build_mdl_sample.py (json.dumps). */\n")
    f.write("window.MDL_SAMPLE = " + json.dumps(out, separators=(",", ":")) + ";\n")
print("rows", len(rows), "orders", len(orders), "months", n_months, "bytes", os.path.getsize(dst))
print("kinds", {k: cols["k"].count(k) for k in sorted(set(cols["k"]))})
print("real defects: delivered no date", sum(1 for x in orders if x["st"] == 0 and x["dd"] < 0),
      "no items", sum(1 for x in orders if x["ni"] == 0),
      "non-delivered", sum(1 for x in orders if x["st"] != 0))
