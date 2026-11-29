# Agent brief - shared by every fan-out page of learn-medallion-lake-aws-with-phoebe

Internal build document. Never link it from an audience page.

You are writing ONE static HTML session page. No servers, no npm. **If your target file already
exists on disk, do not write it; report that and stop.** Write the file, return its path and one
line of coverage. No HTML in your reply.

## Read first, in this order

1. The template page. Copy its structure, classes, SVG grammar and quiz markup EXACTLY, including
   four options per question:
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-medallion-lake-aws-with-phoebe/courses/01-four-layers-four-promises.html`
2. The source map: care notes, bench canon, per-session coverage, seams, not-covered list:
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-medallion-lake-aws-with-phoebe/materials/official-course-map.md`
3. The fact base with tiers and verbatim quotes. Use ONLY facts in these two files; never add an AWS
   fact from memory; if a fact is missing, teach the uncertainty or leave it out:
   `.../materials/facts-glue.md` (Glue jobs, DynamicFrame, bookmarks, workers, triggers, pricing) and
   `.../materials/facts-lake.md` (Data Quality and DQDL, S3, Athena, Prescriptive Guidance, Databricks, Iceberg)
   (same `materials/` folder as the map).
4. The stylesheet `:root` block for the palette tokens:
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-medallion-lake-aws-with-phoebe/assets/style.css`

## Page skeleton (keep every component)

toolbar (crumb EXACTLY `<a href="../index.html">learn-medallion-lake-aws-with-phoebe</a> / Session N of 6`,
#toggle-all, #zoom-toggle) · masthead (eyebrow "Learn Medallion Lake on AWS with Phoebe · Session N of 6",
h1 with one `<span class="accent">`, .sub, .chip-row with the level chip given in your outline, two
`.chip.audience`, `.chip.time` "45 min", .agenda a1-a4 with the same flex weights and times as the
template) · main.wrap · section#intro (Part 0: kicker h2 "Where we start", .lede that restates the one
question "for each row, which layer has it earned, and what check proves it?" and names the Constructed
Ironbark Freight example, the same four .legend pills, .callout.win "★ What you walk out with tonight.")
· 3 Parts, each `section.section#part-N` with section-kicker (klabel "Part N · covers ...", h2,
`.tag.concept "5 min live"`), a `.lede`, ONE figure, `details.card` accordions (summary: `.mode.live`
or `.mode.self`, title, `.mini`, `.caret ▶`), and one `.callout.example` with `span.ex-pill`
"Real world" · section#demo-1 Build-along (klabel "Build-along", h2, `.tag.demo "★ 22 min · everyone builds"`,
.lede, ONE figure, `.steps > .step`, each step a `<p>` then usually a `.prompt-box.good` carrying a
`span.label`; a closing `.callout.tip`) · section#exercise Homework (klabel "Homework", h2 "Before
session N+1", `.tag.exercise "30 min"`, ol of 4 items) · section#quiz (klabel "Check yourself", h2 "Three
questions", the line "Clear all three and session N gets stamped in your passport.", 3 x
`.quiz-q data-answer="0-based"` with `p.qtext`, four `button.qopt type="button"` "A · ..." to "D · ...",
`p.qwhy`; one `p.quiz-score` after the last; spread the correct answers over different letters) ·
section#official (klabel "Sources covered"), h2 EXACTLY "What this session teaches, and where it came
from", `.covered > .covered-row` (pill solid ✓ / light ◐ + name + note, 5 or 6 rows, the last one
"Ironbark Freight" constructed), then the `.mono` line EXACTLY "Every fact on this page, and its
verification tier, is recorded in the course's source map." · section.cheat#cheatsheet (h3 "Session N
cheat sheet <span>· pin this</span>", .grid-2 of six .cheat-item) · `.callout.next` with `.nx-pill`
"Next session" · footer.pagefoot · scripts.

Head: the template's social meta block with this page's own title, description and url (keep the
og:image lines as they are); `<title>Session N · <title> - learn medallion lake aws with phoebe</title>`;
`<link rel="stylesheet" href="../assets/style.css?v=1">`. Nothing else external.

Scripts at the end of body, in this order. Include the first two ONLY if your outline embeds a
`mdl-bench` widget:
`<script src="../assets/mdl-sample.js?v=1"></script>` `<script src="../assets/mdl-live.js?v=1"></script>`
`<script src="../assets/app.js?v=1"></script>`

First `details.card` in the FIRST Part is `open`; no other. Sentence case headings. Warm practitioner
voice, concrete, plain words first; define every AWS term the first time it appears (the reader knows SQL
and what S3 is, and has never written a Glue job). 450 to 650 lines is guidance about depth, never a
target: never collapse whitespace, dissolve a list into a paragraph, or drop a component to fit.
Inside prompt-boxes escape `&` `<` `>`.

## Hard rules (a violation is rework)

- NEVER an em dash or en dash, anywhere (prose, code, aria-labels, comments). Hyphen only.
- No cross marks anywhere (no ✗ ✘ ✕ ❌ ×). Say the state in words ("held", "not this one"). No
  tick-versus-cross pairs in figures. Write "by" or "x" never the multiplication sign.
- No meta text: never "this course", "in this course", "the course teaches". State the professional
  norm directly with its reason. The exact estate phrases in the skeleton are the only self-references;
  "session 5" cross-references are fine.
- Attribution "by Phoebe Fu". Never "built with" a tool.
- NEVER the words "lottery" or "lotteries". No betting or gambling language of any kind.
- English only. No Chinese terms.
- **The learner has NO AWS account.** Never write "log in", "open your console", "in your account", "run
  this". Console and CLI material is a walkthrough to READ: introduce it with words like "You are not
  running this; read it for ...". EVERY output block is labelled in its `span.label` as illustrative or
  constructed and "not run against AWS". Account ids are `111122223333`. Bucket names follow
  `ironbark-<layer>-apsoutheast1-111122223333-dev`.
- Running case: say "Constructed Ironbark Freight example" at least once in the intro lede and once in the
  build-along lede; label constructed scripts, JSON and tables "(constructed)". Never a real company as
  the case. Never Phoebe's own work, employers or clients.
- Every AWS fact comes from the two facts files. Tier words: facts marked [S] or [RAS] may be stated as
  read in the AWS docs on 2026-11-29; facts marked [R], [REP] or "German edition" descriptions are
  "reported". Obey the map's "Facts that need care" list to the letter (pricing has no Region; no
  minimum worker count; no run-history retention figure; no definition of ERROR vs FAILED; no recommended
  Athena file size; layer count is contested; nobody is named as having coined "medallion").
- Quotes: paraphrase the docs. At most three short verbatim phrases on the whole page, each under 15
  words, each attributed to its guide. Exact parameter names, API values and rule names are not quotes;
  use them freely in `<code>`.
- Every bench number comes from the map's canon tables, exactly as printed there. Never invent an output
  as if it had been run. For constructed data say "constructed" or "illustrative".
- Contested or missing evidence: teach the disagreement (number of layers, Raw vs Bronze as one layer,
  Iceberg vs plain Parquet, how long to wait for late rows); never resolve it.
- Titles, widget ids and class names must not collide with siblings. Do not reuse these sibling
  headings: "There are no folders, only keys", "CSV is read whole, Parquet is read by column",
  "Partitions skip folders; small files cost footers", "The catalog holds the description, S3 holds the
  bytes", "The meter counts bytes, not seconds", "The cleanup room", "When pipelines break". Use only
  the template's classes plus `mdl-bench` where your outline says so; invent no new class names.
- Do not teach what a sibling owns: S3 layout and Parquet internals, the Glue Data Catalog and crawlers,
  Athena pricing mechanics, Delta tables, Terraform, IAM, VPC, Lake Formation. One sentence and the
  absolute link from the list below, then move on.

## Figure grammar (hand-drawn, every figure)

Palette, ONLY these hexes (no invented greys): ink `#2B1D17` · muted `#6B5549` · copper `#986852` ·
deep copper `#5C3626` · copper tint `#FAF1EC` · soft copper `#E3C9BC` · medal gold `#E8B84A` ·
`#FFFFFF` · universal reds `#991B1B` `#FEF2F2` `#FCA5A5` only for a wrong-way item.

- `<figure class="zoomable">` > `<svg viewBox="0 0 880 H" xmlns="http://www.w3.org/2000/svg" role="img"
  aria-label="the data, not the shape">` > `<defs>` + `<style>` + content, then
  `<figcaption>🔍 Click to zoom - takeaway</figcaption>`. Grow H, never W. Four figures on the page.
- Prefix unique per figure, used for every class and id: `m<session><letter>`, for example session 3
  uses `m3a`, `m3b`, `m3c`, `m3d`. Filter id `m3aSk`, hachure `m3aHc`, arrow `m3aAr`.
- `<defs>` holds, with the figure prefix P: a wobble filter `id="PSk"` (copy it from the template,
  change only the `seed` integer), where needed a hachure pattern `id="PHc"` (7x7 userSpaceOnUse,
  rotate(-38), one copper line, opacity .5), and where needed an open arrowhead `id="PAr"` (copy from the
  template). ALL shapes sit inside ONE `<g filter="url(#PSk)" fill="none" stroke="#2B1D17"
  stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`; rects carry a tiny rotation (under 1
  degree). Fills: white, copper tint, soft copper, the hachure for "the pile" or "the data", and gold
  ONLY for the one thing the figure is about. Text on gold is ink `#2B1D17` (use a class like the
  template's `.m1aG`), never muted.
- ALL `<text>` outside the filtered group, Inter sans stack (monospace only for code), never below
  11px. Text classes as in the template: H 800 12px ink · L 600 or 700 12px ink · S 400 11px muted ·
  G 400 11px ink (on gold) · A 700 11px copper caption in capitals · R 800 11px `#991B1B` · N 400 12px
  muted note · V 800 20px deep copper for a value.
- Fit: max chars = (box width - 24) / 7 at 12px, 6.4px per char at 11px; a full-width note under 108
  chars; 40px between neighbouring point labels; bottom note 22px below the last row, H clears it by
  22px. When in doubt, shorten. Count characters for every label before you write it.
- No line, arrow or curve may cross a label, and no label may leave its box: the gate scans for both.
  Keep arrows in the gaps between boxes; put edge labels beside lines, 20px clear of them.
- Hand-stacked rects must not overlap as painted shapes. A white label plate inside a hachured box is the
  only allowed nesting; use it exactly as the template's second figure does.
- Draw the MECHANISM (which file a job reads, what a bookmark remembers, which rows a rule holds, which
  prefixes a query opens), never a metaphor literally, never decoration, no mascots.

## Voice and honesty

Every Part gets a real-world story: an AWS documentation fact with its guide named, or a bench number
from the canon. Constructed cases say "constructed" on the page. Fast-moving product: date the facts
("read 2026-11-29") in the covered rows.

## Cross-links (absolute URLs, each at most once or twice)

- S3 layout and Parquet: https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b1-s3-layout-and-parquet.html ("Learn AWS, deep dive 1")
- The Glue Data Catalog: https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b3-the-glue-catalog.html ("Learn AWS, deep dive 3")
- Athena pay per byte: https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b4-athena-pay-per-byte.html ("Learn AWS, deep dive 4")
- Learn Databricks: https://phoebefu6.github.io/learn-databricks-with-phoebe/
- Learn Data Pipelines, session 3: https://phoebefu6.github.io/learn-data-pipelines-with-phoebe/courses/03-the-cleanup-room.html · session 5: https://phoebefu6.github.io/learn-data-pipelines-with-phoebe/courses/05-when-pipelines-break.html
- Learn Terraform: https://phoebefu6.github.io/learn-terraform-with-phoebe/
- Hub: https://phoebefu6.github.io/learn-with-phoebe/
- Later courses in the series are NOT live: name them in words ("the AWS Foundation course that follows in
  this series", "Lake Formation and Athena governance, next in the series") with no link.

## Footer chain and session titles

Files and exact titles (sentence case):
1. `01-four-layers-four-promises.html` - Four layers, four promises
2. `02-raw-land-it-untouched.html` - Raw: land it untouched
3. `03-bronze-glue-jobs-that-extract.html` - Bronze: Glue jobs that extract
4. `04-silver-clean-conform-dedupe.html` - Silver: clean, conform, dedupe
5. `05-gold-tables-people-query.html` - Gold: tables people query
6. `06-schedules-triggers-and-the-bench.html` - Schedules, triggers and the bench

Footer left: `Session N of 6 · learn-medallion-lake-aws-with-phoebe · by Phoebe Fu &nbsp;·&nbsp; 📚 <a href="https://phoebefu6.github.io/learn-with-phoebe/">Learn with Phoebe ↗</a>`
Footer right: `<a href="PREV.html">← Prev: PREV TITLE</a> &nbsp;·&nbsp; <a href="NEXT.html">Next: NEXT TITLE →</a>`

## The widget (only where your outline says so)

`<div class="mdl-bench" data-mode="..."></div>` renders itself; write no JavaScript and no inline
styles for it. Modes: `rerun` (session 3), `full` with `data-rung="type"` (session 4), `partition`
(session 5). Place it inside the build-along, directly after the step paragraph that introduces it, as
a child of that `.step`. The numbers it prints are in the map's canon; quote only those.
