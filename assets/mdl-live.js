/* mdl-live.js - the layer-promotion bench (Learn Medallion Lake on AWS with Phoebe).
   A real pipeline over real rows: Raw -> Bronze -> Silver -> Gold, computed in the browser.
   Rows: assets/mdl-sample.js (public Olist orders standing in for Ironbark Freight; landing batches and
   a small labelled set of injected faults are constructed). Python twin: materials/mdl_reference.py.
   Nothing here calls AWS; the gates are plain JavaScript that does what the Glue jobs in the sessions do. */
(function () {
  "use strict";
  var S = window.MDL_SAMPLE;
  if (!S) { return; }
  var C = S.cols, N = C.oid.length, NM = S.months.length;
  var JUNK = {};
  S.junk.forEach(function (j) { JUNK[j.i] = j; });
  var BASE = Date.UTC(2016, 8, 1), DAY = 86400000;

  function monthOf(pd) {
    var d = new Date(BASE + pd * DAY);
    return (d.getUTCFullYear() - 2016) * 12 + d.getUTCMonth() - 8;
  }
  function isoDay(pd) { return new Date(BASE + pd * DAY).toISOString().slice(0, 10); }
  function pad5(n) { var s = String(n); while (s.length < 5) { s = "0" + s; } return s; }

  /* One landed row as the jobs see it: strings parsed where they can be. */
  function validDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) { return false; }
    var y = +m[1], mo = +m[2], d = +m[3];
    return y >= 1900 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31;
  }
  function isNumber(s) { return /^-?\d+(\.\d+)?$/.test(s); }
  var ROWS = [];
  (function () {
    for (var i = 0; i < N; i++) {
      var j = JUNK[i], r;
      if (j) {
        r = { i: i, junk: true, key: j.order_id, typeOk: validDate(j.purchase) && isNumber(j.value),
              st: S.status.indexOf(j.status), m: -1, dd: -1, ed: 0, ni: 0,
              val: isNumber(j.value) ? Math.round(parseFloat(j.value) * 100) : 0, uf: -1, b: C.b[i], k: 3, pd: -1 };
      } else {
        r = { i: i, junk: false, key: "ORD-" + pad5(C.oid[i]), typeOk: true, st: C.st[i], m: monthOf(C.pd[i]),
              dd: C.dd[i], ed: C.ed[i], ni: C.ni[i], val: C.val[i], uf: C.uf[i], b: C.b[i], k: C.k[i], pd: C.pd[i] };
      }
      ROWS.push(r);
    }
  })();

  var RUNGS = [
    { id: "none",     label: "1 · No checks",        cfg: { type: false, dedupe: false, late: false, complete: false, strict: false } },
    { id: "type",     label: "2 · + type check",     cfg: { type: true,  dedupe: false, late: false, complete: false, strict: false } },
    { id: "dedupe",   label: "3 · + dedupe key",     cfg: { type: true,  dedupe: true,  late: false, complete: false, strict: false } },
    { id: "late",     label: "4 · + late rows",      cfg: { type: true,  dedupe: true,  late: true,  complete: false, strict: false } },
    { id: "complete", label: "5 · + completeness",   cfg: { type: true,  dedupe: true,  late: true,  complete: true,  strict: false } },
    { id: "strict",   label: "Trap · over-strict rule", cfg: { type: true, dedupe: true, late: true, complete: true, strict: true }, trap: true }
  ];
  function rung(id) { for (var i = 0; i < RUNGS.length; i++) { if (RUNGS[i].id === id) { return RUNGS[i]; } } return RUNGS[0]; }

  function dedupe(rows) {
    var best = {}, order = [];
    rows.forEach(function (r) {
      var cur = best[r.key];
      if (cur === undefined) { best[r.key] = r; order.push(r.key); }
      else if (r.b > cur.b) { best[r.key] = r; }
    });
    return order.map(function (k) { return best[k]; });
  }

  function aggregate(rows) {
    var by = [], unk = { placed: 0, delivered: 0, late: 0, value: 0 }, m;
    for (m = 0; m < NM; m++) { by.push({ placed: 0, delivered: 0, late: 0, value: 0 }); }
    rows.forEach(function (r) {
      var p = r.m < 0 ? unk : by[r.m];
      p.placed += 1;
      if (r.st === 0) {
        p.delivered += 1; p.value += r.val;
        if (r.dd >= 0 && r.dd > r.ed) { p.late += 1; }
      }
    });
    var t = { placed: unk.placed, delivered: unk.delivered, late: unk.late, value: unk.value };
    by.forEach(function (p) { t.placed += p.placed; t.delivered += p.delivered; t.late += p.late; t.value += p.value; });
    t.late_rate = t.delivered ? t.late / t.delivered : 0;
    return { byMonth: by, unknown: unk, total: t };
  }

  var REF = null;
  function reference() {
    if (REF) { return REF; }
    var rows = ROWS.filter(function (r) { return (r.k === 0 || r.k === 4) && !(r.st === 0 && r.dd < 0); });
    REF = aggregate(rows); REF.rows = rows.length;
    return REF;
  }

  /* cfg: type, dedupe, late, complete, strict (booleans); bookmarkOff: the Bronze job is rerun with job
     bookmarks disabled, so every landed row is loaded a second time. plant: a deliberate bug for selfTest. */
  function run(cfg, bookmarkOff, plant) {
    var bronze = bookmarkOff ? ROWS.concat(ROWS) : ROWS;
    var q = { type_check: 0, complete_delivered_date: 0, strict_all_fields: 0 }, held = [], pass = [];
    bronze.forEach(function (r) {
      var why = null;
      if (cfg.type && !r.typeOk) { why = "type_check"; }
      else if (cfg.complete && !r.junk && r.st === 0 && r.dd < 0) { why = "complete_delivered_date"; }
      else if (cfg.strict && !r.junk && (r.dd < 0 || r.ni === 0)) { why = "strict_all_fields"; }
      if (why) { q[why] += 1; if (held.length < 400) { held.push({ r: r, why: why }); } }
      else { pass.push(r); }
    });
    if (plant === "leak" && q.type_check > 0) { q.type_check -= 1; }      /* planted fault: one held row goes uncounted */
    var silver = cfg.dedupe ? dedupe(pass) : pass;
    var collapsed = pass.length - silver.length;
    var cand = cfg.late ? pass : pass.filter(function (r) { return r.junk || r.b === r.m; });
    var left = pass.length - cand.length;
    var goldIn = cfg.dedupe ? dedupe(cand) : cand;
    var g = aggregate(goldIn), ref = reference(), exact = 0, total = 0, m;
    for (m = 0; m < NM; m++) {
      var a = g.byMonth[m], b = ref.byMonth[m];
      if (b.placed === 0 && a.placed === 0) { continue; }
      total += 1;
      if (a.placed === b.placed && a.delivered === b.delivered && a.late === b.late && a.value === b.value) { exact += 1; }
    }
    var quarantined = q.type_check + q.complete_delivered_date + q.strict_all_fields;
    return {
      raw_rows: N, bronze_rows: bronze.length, quarantine: q, quarantined: quarantined, collapsed: collapsed,
      silver_rows: silver.length, left_behind: left, gold_rows_in: goldIn.length,
      gold: { placed: g.total.placed, delivered: g.total.delivered, late: g.total.late, late_rate: g.total.late_rate,
              value: g.total.value, unknown_placed: g.unknown.placed },
      score: { months_exact: exact, months_total: total,
               placed_diff: g.total.placed - ref.total.placed, delivered_diff: g.total.delivered - ref.total.delivered,
               late_diff: g.total.late - ref.total.late, value_diff: g.total.value - ref.total.value,
               late_rate_diff: g.total.late_rate - ref.total.late_rate },
      byMonth: g.byMonth, unknown: g.unknown, held: held, silver: silver
    };
  }
  function slim(res) {
    return { raw_rows: res.raw_rows, bronze_rows: res.bronze_rows, quarantine: res.quarantine, quarantined: res.quarantined,
             collapsed: res.collapsed, silver_rows: res.silver_rows, left_behind: res.left_behind,
             gold_rows_in: res.gold_rows_in, gold: res.gold, score: res.score };
  }

  /* Session 5 exercise: lay the Silver rows out under one partition key and count what a query has to open.
     Rows scanned stands in for bytes scanned; one file per partition is a simplification, said on the widget. */
  var PKEYS = ["none", "month", "day", "state", "order_id"];
  var QUERIES = { month: { label: "Delivered orders purchased in 2018-03", month: "2018-03" },
                  state: { label: "All orders shipped to SP", state: "SP" } };
  function partition(key, query) {
    var silver = run(rung("complete").cfg, false).silver, q = QUERIES[query];
    var qm = q.month ? S.months.indexOf(q.month) : -1, qs = q.state ? S.states.indexOf(q.state) : -1;
    var parts = {}, read = 0, scanned = 0, nparts = 0, k;
    silver.forEach(function (r) {
      var pk = key === "none" ? "all" : key === "month" ? "m" + r.m : key === "day" ? "d" + r.pd : key === "state" ? "s" + r.uf : r.key;
      var p = parts[pk];
      if (!p) { p = parts[pk] = { rows: 0, hit: false }; nparts += 1; }
      p.rows += 1;
      var prunable = (key === "month" || key === "day") ? qm >= 0 : key === "state" ? qs >= 0 : false;
      if (!prunable) { p.hit = true; }
      else if ((key === "month" || key === "day") && r.m === qm) { p.hit = true; }
      else if (key === "state" && r.uf === qs) { p.hit = true; }
    });
    for (k in parts) { if (parts[k].hit) { read += 1; scanned += parts[k].rows; } }
    var match = silver.filter(function (r) { return (qm < 0 || (r.m === qm && r.st === 0)) && (qs < 0 || r.uf === qs); }).length;
    return { key: key, query: query, rows_total: silver.length, partitions: nparts, partitions_read: read,
             rows_scanned: scanned, share_scanned: scanned / silver.length, rows_per_file: silver.length / nparts,
             rows_matching: match };
  }

  function batchCounts() {
    var c = [], m;
    for (m = 0; m < NM; m++) { c.push(0); }
    ROWS.forEach(function (r) { c[r.b] += 1; });
    return c;
  }

  function selfTest(plant) {
    var fails = [], ref = reference();
    RUNGS.forEach(function (R) {
      [false, true].forEach(function (off) {
        var x = run(R.cfg, off, plant);
        if (x.bronze_rows !== x.quarantined + x.collapsed + x.silver_rows) { fails.push("conservation at " + R.id + (off ? " (rerun)" : "")); }
      });
    });
    var full = run(rung("complete").cfg, false, plant);
    if (full.score.months_exact !== full.score.months_total || full.score.placed_diff !== 0 || full.score.value_diff !== 0) { fails.push("full ladder does not equal the reference"); }
    if (full.gold.placed !== ref.rows) { fails.push("gold rows differ from reference rows"); }
    var none = run(rung("none").cfg, false, plant), dbl = run(rung("none").cfg, true, plant);
    if (dbl.gold.placed !== 2 * none.gold.placed || dbl.gold.value !== 2 * none.gold.value) { fails.push("rerun without bookmarks does not double an unkeyed Gold"); }
    var strict = run(rung("strict").cfg, false, plant);
    if (!(strict.gold.placed < full.gold.placed)) { fails.push("over-strict rule does not lower orders placed"); }
    return { ok: fails.length === 0, fails: fails };
  }

  function canon() {
    var out = { meta: S.meta, months: NM, reference: { rows: reference().rows, total: reference().total }, rungs: {}, rerun: {}, partition: {} };
    RUNGS.forEach(function (R) { out.rungs[R.id] = slim(run(R.cfg, false)); out.rerun[R.id] = slim(run(R.cfg, true)); });
    Object.keys(QUERIES).forEach(function (qn) {
      out.partition[qn] = {};
      PKEYS.forEach(function (k) { out.partition[qn][k] = partition(k, qn); });
    });
    out.batch_rows = batchCounts();
    return out;
  }

  window.MDL_ENGINE = { RUNGS: RUNGS, rung: rung, run: run, reference: reference, partition: partition, PKEYS: PKEYS,
                        QUERIES: QUERIES, batchCounts: batchCounts, selfTest: selfTest, canon: canon, rows: ROWS,
                        isoDay: isoDay };

  /* ------------------------------------------------------------------ widget ------------------------------------------------------------------ */
  if (typeof document === "undefined" || !document) { return; }

  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (txt != null) { n.textContent = txt; } return n; }
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }
  function pct(x) { return (x * 100).toFixed(1) + "%"; }
  function money(c) { return "R$" + fmt(c / 100); }
  function signed(n) { return n === 0 ? "0" : (n > 0 ? "+" : "-") + fmt(Math.abs(n)); }
  function table(head, rows, cls) {
    var w = el("div", "mdl-tablewrap"), t = el("table", "clean mdl-table" + (cls ? " " + cls : "")), tr = el("tr");
    head.forEach(function (h) { tr.appendChild(el("th", null, h)); });
    t.appendChild(tr);
    rows.forEach(function (r) {
      var x = el("tr");
      r.forEach(function (c) {
        var td = el("td");
        if (c && typeof c === "object") { td.textContent = c.t; if (c.c) { td.className = c.c; } } else { td.textContent = c; }
        x.appendChild(td);
      });
      t.appendChild(x);
    });
    w.appendChild(t); return w;
  }
  var RAIL = "Real rows: " + fmt(S.meta.sampled_orders) + " orders from the public Olist dataset (CC BY-NC-SA 4.0), standing in for " +
    "Ironbark Freight's orders (constructed case). Constructed and labelled injected: the landing batch of every row, " +
    S.meta.injected.duplicate + " duplicate rows, " + S.meta.injected.earlier_version + " earlier versions, " +
    S.meta.injected.late_landing + " late landings and " + S.meta.injected.junk + " junk lines. Every count is computed in your browser; nothing calls AWS.";
  var WHY = {
    none: "Everything flows. Junk lines land in a partition with no month, duplicates and earlier versions are counted as extra orders, and rows that landed after their month closed are left out. Gold has a number in every cell and no way to tell you which are wrong.",
    type: "The type check holds back the 24 lines whose purchase date is not a date. The no-month partition disappears. Duplicates and late rows are still wrong, in opposite directions, so the total can look closer than it is.",
    dedupe: "One row per order_id, latest landing wins. The extra orders are gone. What remains is an undercount: orders whose final row landed after their month's partition was written.",
    late: "The Gold job now rebuilds every month a batch touches, not only the newest one. Late rows and restated orders reach their month. One defect is left, and it came with the source data.",
    complete: "Delivered orders with no delivery date are held in quarantine with the rule that caught them. Every month now equals the reference, and the 8 held rows are listed for the source team instead of silently counted as on time.",
    strict: "The rule 'every column must be filled' sounds careful. It quarantines every order that has not been delivered yet and every order with no item lines: real orders. Gold looks clean and undercounts orders placed."
  };
  var RULE = { type_check: "type check: purchase date is a date, value is a number",
               complete_delivered_date: "completeness: a delivered order carries a delivery date",
               strict_all_fields: "over-strict: every column filled, at least one item line" };
  var KIND = { 0: "real row", 1: "injected duplicate", 2: "injected earlier version", 3: "injected junk line", 4: "real row, injected late landing" };

  function rowText(r) {
    if (r.junk) { var j = JUNK[r.i]; return j.order_id + " | " + j.status + " | " + j.purchase + " | " + j.value; }
    return r.key + " | " + S.status[r.st] + " | " + isoDay(r.pd) + " | delivered " + (r.dd < 0 ? "(empty)" : isoDay(r.pd + r.dd)) + " | items " + r.ni;
  }

  function renderFull(node) {
    var state = { rung: node.getAttribute("data-rung") || "none", off: false };
    node.innerHTML = "";
    var head = el("div", "mdl-head"); head.appendChild(el("p", "mdl-head-t", "The layer-promotion bench")); node.appendChild(head);
    node.appendChild(el("p", "mdl-rail", RAIL));
    var presets = el("div", "mdl-presets"); node.appendChild(presets);
    var out = el("div", "mdl-out"); node.appendChild(out);
    RUNGS.forEach(function (R) {
      var b = el("button", "mdl-preset" + (R.trap ? " mdl-trap" : ""), R.label); b.type = "button"; b.setAttribute("data-rung", R.id);
      b.addEventListener("click", function () { state.rung = R.id; draw(); });
      presets.appendChild(b);
    });
    var brk = el("button", "mdl-preset mdl-trap mdl-break", "Break · rerun Bronze, bookmarks off"); brk.type = "button";
    brk.addEventListener("click", function () { state.off = !state.off; draw(); });
    presets.appendChild(brk);

    function draw() {
      var R = rung(state.rung), res = run(R.cfg, state.off), ref = reference(), g = res.gold, sc = res.score;
      Array.prototype.forEach.call(presets.querySelectorAll(".mdl-preset"), function (b) {
        b.classList.toggle("is-on", b.getAttribute("data-rung") === state.rung || (b === brk && state.off));
      });
      out.innerHTML = "";
      var hl = el("div", "mdl-headline"), big = el("p", "mdl-big");
      big.appendChild(el("b", null, fmt(g.placed))); big.appendChild(el("span", null, "orders placed in Gold · the reference says " + fmt(ref.total.placed) + " (" + signed(sc.placed_diff) + ")"));
      hl.appendChild(big);
      var two = el("div", "mdl-two");
      function stat(txt, bad) { two.appendChild(el("span", "mdl-stat" + (bad ? " is-bad" : ""), txt)); }
      stat("months equal to the reference: " + sc.months_exact + " of " + sc.months_total, sc.months_exact !== sc.months_total);
      stat("delivered: " + fmt(g.delivered) + " (" + signed(sc.delivered_diff) + ")", sc.delivered_diff !== 0);
      stat("late rate: " + pct(g.late_rate) + " (reference " + pct(ref.total.late_rate) + ")", sc.late_diff !== 0 || sc.delivered_diff !== 0);
      stat("delivered item value: " + money(g.value) + " (" + signed(Math.round(sc.value_diff / 100)) + ")", sc.value_diff !== 0);
      if (g.unknown_placed) { stat("rows in a partition with no month: " + g.unknown_placed, true); }
      hl.appendChild(two); out.appendChild(hl);
      out.appendChild(el("p", "mdl-why", WHY[R.id]));
      if (state.off) {
        out.appendChild(el("p", "mdl-pair", R.cfg.dedupe
          ? "Break: the Bronze job ran twice with job bookmarks disabled, so Bronze holds " + fmt(res.bronze_rows) + " rows for " + fmt(res.raw_rows) + " landed. The dedupe key collapsed the second copy (" + fmt(res.collapsed) + " rows), so Gold did not move. You still paid to load, store and scan every row twice."
          : "Break: the Bronze job ran twice with job bookmarks disabled, so Bronze holds " + fmt(res.bronze_rows) + " rows for " + fmt(res.raw_rows) + " landed. Nothing downstream has a key, so every Gold count is exactly doubled. Cause: the rerun reprocessed files it had already loaded."));
      }
      var q = res.quarantine, heldTxt = [];
      if (q.type_check) { heldTxt.push(q.type_check + " held: type check"); }
      if (q.complete_delivered_date) { heldTxt.push(q.complete_delivered_date + " held: completeness"); }
      if (q.strict_all_fields) { heldTxt.push(q.strict_all_fields + " held: over-strict rule"); }
      if (res.collapsed) { heldTxt.push(fmt(res.collapsed) + " collapsed: dedupe key"); }
      out.appendChild(table(["Gate", "Rows in", "Promoted", "Held back, and why"], [
        ["Raw to Bronze", fmt(res.raw_rows), fmt(res.bronze_rows), state.off ? { t: fmt(res.bronze_rows - res.raw_rows) + " loaded a second time: no bookmark", c: "mdl-k-bad" } : "none: Bronze keeps every landed row"],
        ["Bronze to Silver", fmt(res.bronze_rows), fmt(res.silver_rows), heldTxt.length ? heldTxt.join(" · ") : { t: "none: no rule is switched on", c: R.id === "none" || R.id === "type" ? "mdl-k-bad" : "" }],
        ["Silver to Gold", fmt(res.silver_rows), fmt(res.gold_rows_in), res.left_behind ? { t: fmt(res.left_behind) + " left behind: landed after their month's partition was written", c: "mdl-k-bad" } : "none: every touched month is rebuilt"]
      ]));
      out.appendChild(table(["Gold total", "Gold", "Reference", "Difference"], [
        ["Orders placed", fmt(g.placed), fmt(ref.total.placed), { t: signed(sc.placed_diff), c: sc.placed_diff ? "mdl-k-bad" : "" }],
        ["Delivered orders", fmt(g.delivered), fmt(ref.total.delivered), { t: signed(sc.delivered_diff), c: sc.delivered_diff ? "mdl-k-bad" : "" }],
        ["Late deliveries", fmt(g.late), fmt(ref.total.late), { t: signed(sc.late_diff), c: sc.late_diff ? "mdl-k-bad" : "" }],
        ["Late rate", pct(g.late_rate), pct(ref.total.late_rate), { t: (sc.late_rate_diff * 100).toFixed(2) + " points", c: Math.abs(sc.late_rate_diff) > 1e-12 ? "mdl-k-bad" : "" }],
        ["Delivered item value", money(g.value), money(ref.total.value), { t: signed(Math.round(sc.value_diff / 100)), c: sc.value_diff ? "mdl-k-bad" : "" }]
      ]));
      if (res.held.length) {
        var d = el("details", "mdl-more"), s = el("summary", null, "Quarantine: the first " + Math.min(8, res.held.length) + " of " + fmt(res.quarantined) + " held rows, with the rule that held each");
        d.appendChild(s);
        d.appendChild(table(["Row as landed", "Rule", "Origin"], res.held.slice(0, 8).map(function (h) { return [rowText(h.r), RULE[h.why], KIND[h.r.k]]; }), "mdl-rows"));
        out.appendChild(d);
      }
      var d2 = el("details", "mdl-more"); d2.appendChild(el("summary", null, "Gold by month: orders placed, against the reference"));
      var mrows = [];
      for (var m = 0; m < NM; m++) {
        var a = res.byMonth[m], b = ref.byMonth[m];
        if (!a.placed && !b.placed) { continue; }
        mrows.push([S.months[m], fmt(a.placed), fmt(b.placed), { t: signed(a.placed - b.placed), c: a.placed !== b.placed ? "mdl-k-bad" : "" }, fmt(a.delivered), fmt(b.delivered)]);
      }
      if (res.unknown.placed) { mrows.push([{ t: "(no month)", c: "mdl-k-bad" }, fmt(res.unknown.placed), "0", { t: signed(res.unknown.placed), c: "mdl-k-bad" }, fmt(res.unknown.delivered), "0"]); }
      d2.appendChild(table(["Month", "Placed", "Reference", "Difference", "Delivered", "Reference"], mrows));
      out.appendChild(d2);
      var lad = RUNGS.map(function (X) {
        var y = run(X.cfg, state.off);
        return [X.label, fmt(y.gold.placed), signed(y.score.placed_diff), fmt(y.gold.delivered), pct(y.gold.late_rate), y.score.months_exact + " of " + y.score.months_total];
      });
      out.appendChild(el("p", "mdl-note", "Scorecard: every rung, same rows" + (state.off ? ", Bronze loaded twice" : "") + "."));
      out.appendChild(table(["Rung", "Orders placed", "vs reference", "Delivered", "Late rate", "Months exact"], lad));
      out.appendChild(el("p", "mdl-foot", "Reference: every sampled order once, in its final state, without the 8 delivered orders that carry no delivery date. Those 8 are every such order in the full data, added to a seeded draw of 4,000, so this defect is more frequent here than in the full dataset. Dates are quantised to the day. A delivery is late when its delivery day is after the estimated day."));
    }
    node.MDL = { setRung: function (id) { state.rung = id; draw(); }, setBreak: function (v) { state.off = !!v; draw(); } };
    draw();
  }

  /* Session 3: predict the rerun. Land batches, run the Bronze job, with the bookmark on or off. */
  function renderRerun(node) {
    var counts = batchCounts(), st;
    function reset() { st = { landed: 6, done: 0, bronze: 0, on: true, runs: 0, log: [] }; }
    reset();
    node.innerHTML = "";
    node.appendChild(el("p", "mdl-head-t", "Predict the rerun"));
    node.appendChild(el("p", "mdl-rail", "Row counts per landed batch are computed from the sample (public Olist orders standing in for Ironbark Freight, plus the labelled injected rows). The job is a JavaScript stand-in for the Glue script above: it appends what it reads to Bronze."));
    var bar = el("div", "mdl-presets"), out = el("div", "mdl-out"); node.appendChild(bar); node.appendChild(out);
    function btn(txt, fn, cls) { var b = el("button", "mdl-preset" + (cls ? " " + cls : ""), txt); b.type = "button"; b.addEventListener("click", function () { fn(); draw(); }); bar.appendChild(b); return b; }
    function rawRows() { var s = 0; for (var i = 0; i < st.landed; i++) { s += counts[i]; } return s; }
    var tog = btn("Job bookmark: enabled", function () { st.on = !st.on; });
    btn("Run the Bronze job", function () {
      var from = st.on ? st.done : 0, read = 0;
      for (var i = from; i < st.landed; i++) { read += counts[i]; }
      st.bronze += read; st.runs += 1;
      st.log.push("Run " + st.runs + " (bookmark " + (st.on ? "enabled" : "disabled") + "): read " + (st.landed - from) + " batch" + (st.landed - from === 1 ? "" : "es") + ", " + fmt(read) + " rows. Bronze now holds " + fmt(st.bronze) + ".");
      st.done = st.landed;
    });
    btn("Land the next month's batch", function () { if (st.landed < NM) { st.landed += 1; st.log.push("Batch " + S.months[st.landed - 1] + " landed in Raw: " + fmt(counts[st.landed - 1]) + " rows."); } });
    btn("Start again", function () { reset(); });
    function draw() {
      tog.textContent = "Job bookmark: " + (st.on ? "enabled" : "disabled"); tog.classList.toggle("is-on", st.on); tog.classList.toggle("mdl-trap", !st.on);
      out.innerHTML = "";
      var raw = rawRows(), hl = el("div", "mdl-headline"), big = el("p", "mdl-big");
      big.appendChild(el("b", null, fmt(st.bronze))); big.appendChild(el("span", null, "rows in Bronze · " + fmt(raw) + " rows landed in Raw (" + st.landed + " batches)"));
      hl.appendChild(big);
      var two = el("div", "mdl-two"), extra = st.bronze - raw;
      two.appendChild(el("span", "mdl-stat" + (extra > 0 ? " is-bad" : ""), st.runs === 0 ? "the job has not run yet" : extra > 0 ? fmt(extra) + " rows loaded more than once" : extra < 0 ? fmt(-extra) + " landed rows not loaded yet" : "Bronze equals Raw, row for row"));
      hl.appendChild(two); out.appendChild(hl);
      var ol = el("ol", "mdl-log"); st.log.slice(-6).forEach(function (l) { ol.appendChild(el("li", null, l)); }); out.appendChild(ol);
    }
    draw();
  }

  /* Session 5: pick the partition key. */
  function renderPartition(node) {
    var st = { q: "month" };
    node.innerHTML = "";
    node.appendChild(el("p", "mdl-head-t", "Pick the partition key"));
    node.appendChild(el("p", "mdl-rail", "The table is the bench's Silver layer: " + fmt(reference().rows) + " real orders from the public Olist dataset (CC BY-NC-SA 4.0), standing in for Ironbark Freight. Rows scanned are counted for real. Modelled: one file per partition, and rows standing in for bytes; real Parquet also skips columns and row groups."));
    var bar = el("div", "mdl-presets"), out = el("div", "mdl-out"); node.appendChild(bar); node.appendChild(out);
    Object.keys(QUERIES).forEach(function (qn) {
      var b = el("button", "mdl-preset", "Query: " + QUERIES[qn].label); b.type = "button"; b.setAttribute("data-q", qn);
      b.addEventListener("click", function () { st.q = qn; draw(); }); bar.appendChild(b);
    });
    var NAMES = { none: "No partition key", month: "purchase month", day: "purchase day", state: "customer state", order_id: "order_id" };
    function draw() {
      Array.prototype.forEach.call(bar.querySelectorAll(".mdl-preset"), function (b) { b.classList.toggle("is-on", b.getAttribute("data-q") === st.q); });
      out.innerHTML = "";
      var rows = PKEYS.map(function (k) {
        var p = partition(k, st.q), small = p.rows_per_file < 50 && k !== "none";
        return [NAMES[k], fmt(p.partitions), fmt(p.partitions_read), fmt(p.rows_scanned), { t: pct(p.share_scanned), c: p.share_scanned > 0.5 ? "mdl-k-bad" : "" },
                { t: p.rows_per_file.toFixed(1) + (small ? " · small files" : ""), c: small ? "mdl-k-bad" : "" }];
      });
      out.appendChild(table(["Partition key", "Partitions (files)", "Files opened", "Rows scanned", "Share of table", "Rows per file"], rows));
      out.appendChild(el("p", "mdl-foot", "The query returns " + fmt(partition("none", st.q).rows_matching) + " rows whichever key you pick; the key only changes how much is opened to find them. 'Small files' flags fewer than 50 rows per file, a threshold chosen for this sample, not an AWS number."));
    }
    draw();
  }

  /* Session 1: sort twelve constructed Ironbark files into the layer each has earned. */
  var FILES = [
    ["raw/redshift/orders/2026/11/03/export_0001.csv.gz", 0, "Raw. An export as it left the source, compressed, untouched."],
    ["raw/carrier_api/scans/2026/11/03/scans_0412.json", 0, "Raw. An API response saved exactly as received."],
    ["raw/redshift/orders/2026/11/03/_manifest.json", 0, "Raw. The manifest belongs beside the files it lists."],
    ["bronze/orders/ingest_date=2026-11-03/part-0000.parquet", 1, "Bronze. Same rows as the export, now Parquet with load metadata. No row removed."],
    ["bronze/scans/ingest_date=2026-11-03/part-0000.parquet", 1, "Bronze. Typed columns where they parse, every row kept, the source file recorded."],
    ["silver/orders/purchase_month=2026-11/part-0000.parquet", 2, "Silver. One row per order_id, types cast, checks passed."],
    ["silver/_quarantine/orders/rule=type_check/part-0000.parquet", 2, "Silver's quarantine. Held rows live beside the layer that refused them."],
    ["silver/shipments/ship_month=2026-11/part-0000.parquet", 2, "Silver. Conformed shipment rows, one per shipment."],
    ["gold/daily_delivery_summary/delivery_date=2026-11-03/part-0000.parquet", 3, "Gold. An aggregate with an owner and a published schema."],
    ["gold/late_rate_by_depot/month=2026-11/part-0000.parquet", 3, "Gold. A metric table people query directly."],
    ["orders_FINAL_v2_fixed.xlsx", -1, "None yet. A hand-edited file with no source and no date has not earned a layer; land it in Raw with a manifest or leave it out."],
    ["bronze/orders/ingest_date=2026-11-03/part-0000 (copy).parquet", -1, "None. A manual copy inside Bronze breaks the promise that Bronze equals what landed; delete it and rerun the job."]
  ];
  var LAYERS = ["Raw", "Bronze", "Silver", "Gold"];
  function renderSort(node) {
    node.innerHTML = "";
    node.appendChild(el("p", "mdl-head-t", "Which layer has each file earned?"));
    node.appendChild(el("p", "mdl-rail", "Constructed Ironbark Freight example: twelve object paths from an invented lake, written layer first. Pick a layer for each, then check. Two of them have earned no layer at all."));
    var list = el("div", "mdl-sort"), sels = [];
    FILES.forEach(function (f, i) {
      var row = el("div", "mdl-sortrow"), key = el("code", "mdl-key", f[0]), sel = el("select", "mdl-select"), why = el("p", "mdl-sortwhy");
      sel.setAttribute("aria-label", "Layer for file " + (i + 1));
      [["", "choose a layer"], ["0", "Raw"], ["1", "Bronze"], ["2", "Silver"], ["3", "Gold"], ["-1", "No layer yet"]].forEach(function (o) { var op = el("option", null, o[1]); op.value = o[0]; sel.appendChild(op); });
      row.appendChild(key); row.appendChild(sel); row.appendChild(why); list.appendChild(row); sels.push([sel, why, row]);
    });
    node.appendChild(list);
    var b = el("button", "mdl-preset is-on", "Check my sorting"); b.type = "button"; node.appendChild(b);
    var score = el("p", "mdl-big mdl-sortscore"); node.appendChild(score);
    b.addEventListener("click", function () {
      var right = 0, answered = 0;
      sels.forEach(function (s, i) {
        var v = s[0].value, f = FILES[i];
        if (v === "") { s[1].textContent = ""; s[2].className = "mdl-sortrow"; return; }
        answered += 1;
        var ok = +v === f[1]; if (ok) { right += 1; }
        s[2].className = "mdl-sortrow " + (ok ? "is-right" : "is-wrong");
        s[1].textContent = (ok ? "Yes. " : "Not this one. ") + f[2];
      });
      score.textContent = right + " of 12 in the layer they have earned" + (answered < 12 ? " (" + (12 - answered) + " not answered yet)" : "");
    });
  }
  window.MDL_FILES = { files: FILES, layers: LAYERS };

  function boot() {
    Array.prototype.forEach.call(document.querySelectorAll(".mdl-bench"), function (node) {
      var mode = node.getAttribute("data-mode") || "full";
      if (mode === "rerun") { renderRerun(node); } else if (mode === "partition") { renderPartition(node); } else if (mode === "sort") { renderSort(node); } else { renderFull(node); }
    });
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", boot); } else { boot(); }
})();
