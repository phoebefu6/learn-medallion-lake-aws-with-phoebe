# Source map - learn-medallion-lake-aws-with-phoebe

Internal build document. Never linked from an audience page. Written 2026-11-29.
**Fast-moving product: re-verify the AWS docs and both pricing pages before delivery.** Glue versions,
worker types, DQDL rule lists and prices changed during 2026.

Angle: a medallion lake is four S3 layers (Raw, Bronze, Silver, Gold), each making a promise the next
relies on. Question across all six sessions: for each row, which layer has it earned, and what check
proves it? Course 1 of a 7-course AWS data platform series.

Running case: **Ironbark Freight**, a constructed regional parcel carrier (orders and shipments in a
Redshift warehouse, exported into an S3 lake). Label it "Constructed Ironbark Freight example" every time.
Account ids on pages are documentation ids (111122223333). Learners have NO AWS account: every console or
CLI block is a walkthrough read on the page, and every output block is labelled illustrative.

## Evidence tiers

- **[S] read at source 2026-11-29**: the page was fetched and the sentence seen. Full list with verbatim
  quotes: `materials/facts-glue.md` (Glue jobs, DynamicFrame, bookmarks, workers, triggers, workflows,
  monitoring, pricing) and `materials/facts-lake.md` (Glue Data Quality and DQDL, S3, Athena, AWS
  Prescriptive Guidance, Databricks, Iceberg). Those two files ARE the fact base: use only facts in them.
- **[R] reported**: seen in a search snippet or a translated edition only. Say "reported" on the page.
- **Computed**: a bench number, printed by the widget and matched by the Python twin (canon below).
- **Constructed**: Ironbark Freight, its files, bucket names, scripts, outputs.

## Facts that need care (read before writing any page)

1. **Layer count is contested.** AWS Prescriptive Guidance names three layers: raw, stage, analytics,
   plus an optional landing zone BEFORE raw, used for masking sensitive data. Databricks names three:
   bronze, silver, gold, with bronze as the landing point and no separate raw layer. This course uses four
   (Raw, Bronze, Silver, Gold) because it separates "the bytes as they arrived" from "the same rows in a
   queryable format". Teach it as a choice: many teams fold Raw and Bronze into one layer. Never say one
   count is correct. The mapping raw=Raw+Bronze, stage=Silver, analytics=Gold is THIS COURSE'S reading,
   not an AWS table: say so.
2. **Prescriptive Guidance English pages returned 404 on 2026-11-29.** Layer names and S3 path strings
   are literal from the German edition; descriptions are back-translated. Tier: layer names and path
   strings [S, German edition]; descriptions "reported". Do not print the descriptions as quotes.
3. **Where "medallion" comes from.** The Databricks glossary and docs describe the medallion architecture
   ("a data design pattern used to logically organize data in a lakehouse"); neither page claims to have
   coined the term or names a person or date. Say: "the name is the one Databricks uses for its
   bronze, silver and gold layers and is widely associated with it; neither Databricks page says who
   coined it". Databricks quotes passed through a fetch summariser: paraphrase, do not pull-quote, except
   the two short definitions above and "a recommended best practice but not a requirement".
4. **Pricing: no Region could be read.** Both pricing pages render the rate table dynamically. The only
   static figures are in AWS's own worked examples: Glue "The price of 1 DPU-hour is $0.44", Flex $0.29,
   Athena "3 * $5/TB = $15". No Region is attached. Write "the rate AWS uses in its worked example, read
   2026-11-29, Region not stated; check the pricing page for yours". Third-party blogs report lower Glue 6.0
   rates ($0.308, $0.203): reported, unconfirmed, mention only as a reason to check. Billing rules are [S]:
   per second, 1-minute minimum on Glue 2.0 and later; Athena bytes scanned rounded up to the megabyte with a
   10 MB minimum per query; DDL and failed queries are not charged.
5. **S3 request rate.** The S3 User Guide now says "at least 3,500 PUT/COPY/POST/DELETE or 11,000
   GET/HEAD requests per second per partitioned prefix". The Athena tuning page still says 5,500. AWS's
   own pages disagree on 2026-11-29: quote the S3 guide and say the Athena page carries the older figure.
6. **Job bookmark default is Disable.** [S] A new job does NOT track processed data until you enable it.
7. **Bookmarks track sources only.** [S] "Only source files are tracked with job bookmarks"; resetting a
   bookmark does not clean the target. A reset plus rerun appends everything again.
8. **S3 bookmark logic uses last modified time, not file names.** [S] A modified file is reprocessed.
9. **Triggers: "three types" vs four.** The concepts page says three (scheduled, conditional, on-demand);
   the API lists four Type values (SCHEDULED, CONDITIONAL, ON_DEMAND, EVENT) and workflows can start on an
   EventBridge event. Teach four, say the concepts page counts three.
10. **Conditional trigger logic** is "any or all" in prose; the API value is `AND` | `ANY`. Watched job
    states: SUCCEEDED, STOPPED, FAILED, TIMEOUT.
11. **Cron**: six fields, UTC, "minimum precision for a schedule is 5 minutes".
12. **Job timeout default** depends on version: 2,880 minutes for Glue 4.0 and earlier, 480 minutes for
    Glue 5.0 and later; maximum 7 days. "Jobs that reach the timeout limit are not restarted."
13. **Job run states** (API list): STARTING, RUNNING, STOPPING, STOPPED, SUCCEEDED, FAILED, TIMEOUT, ERROR,
    WAITING, EXPIRED. Per-state meanings could NOT be read (page redirects): do not define ERROR vs FAILED.
14. **Run history retention**: the API page contradicts itself (90 days and 365 days). Do not state a number.
15. **Minimum and default worker counts** were not on the pages read: do not state them.
16. **DQDL**: `ColumnDataType`, `ColumnExists`, `ColumnCount`, `RowCount` are dataset-level (no row-level
    result). Row-level outcomes exist only in ETL jobs, not the Data Catalog path. The row-level columns
    are DataQualityRulesPass, DataQualityRulesFail, DataQualityRulesSkip, DataQualityEvaluationResult.
    The PySpark `SelectFromCollection` quarantine snippet is [R]: label it "pattern as reported; check the
    notebook docs page" or keep the routing in prose plus an illustrative script.
17. **Data quality score** is the share of RULES that pass, not the share of rows.
18. **Athena file size**: the tuning page gives no recommended file size in MB. Say so. It does say many
    small files hurt, "more than 1000 files in a partition" causes further issues, and Parquet row groups
    default to 128 MB. The 512 MB figure is the Iceberg compaction target default, a different thing.
19. **Iceberg vs plain Parquet** is an open design choice. Plain Parquet: per-key atomic writes only, the
    writer compacts. Iceberg: row-level changes, time travel, OPTIMIZE and managed compaction, at the cost
    of maintenance. Teach both; do not pick.
20. **Glue version**: the docs table read on 2026-11-29 lists 6.0 (Spark 4.1.1, Python 3.13), 5.1, 5.0, 4.0,
    3.0, and says new jobs default to 6.0. Fast-moving: date it on the page.

## Bench canon (session 6) - computed; python and node agree by value

Data: 4,008 orders from the public Olist dataset (99,441 orders in full; CC BY-NC-SA 4.0): a seeded draw of
4,000 (seed 20261129) plus all 8 delivered orders that have no delivery date. 4,232 landed rows after the
labelled injected faults: 80 duplicate rows, 120 earlier "shipped" versions, 210 late landings (the 120
final rows of restated orders plus 90 other rows), 24 junk lines. Real defects kept: 8 delivered orders with
no delivery date, 33 orders with no item lines, 122 orders not delivered. Dates quantised to the day.
Landing batches are constructed (batch = purchase month). 22 months hold orders.

Reference (every order once, final state, minus the 8): **4,000 orders placed, 3,878 delivered, 270 late,
late rate 7.0% (0.069624), delivered item value R$530,959**.

| Rung | Bronze | Held: type | Held: completeness | Held: strict | Collapsed | Silver | Left behind | Gold placed (diff) | Delivered (diff) | Late | Late rate | Value R$ | Months exact |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 no checks | 4,232 | 0 | 0 | 0 | 0 | 4,232 | 210 | 4,022 (+22), 24 in a no-month partition | 3,763 (-115) | 245 | 6.5% | 519,818 | 2 of 22 |
| 2 + type check | 4,232 | 24 | 0 | 0 | 0 | 4,208 | 210 | 3,998 (-2) | 3,755 (-123) | 245 | 6.5% | 511,818 | 2 of 22 |
| 3 + dedupe key | 4,232 | 24 | 0 | 0 | 200 | 4,008 | 210 | 3,918 (-82) | 3,677 (-201) | 240 | 6.5% | 501,260 | 3 of 22 |
| 4 + late rows | 4,232 | 24 | 0 | 0 | 200 | 4,008 | 0 | 4,008 (+8) | 3,886 (+8) | 270 | 6.9% | 532,209 | 18 of 22 |
| 5 + completeness | 4,232 | 24 | 8 | 0 | 200 | 4,000 | 0 | 4,000 (0) | 3,878 (0) | 270 | 7.0% | 530,959 | 22 of 22 |
| Trap: over-strict | 4,232 | 24 | 8 | 244 | 78 | 3,878 | 0 | 3,878 (-122) | 3,878 (0) | 270 | 7.0% | 530,959 | 0 of 22 |

Teaching points the numbers carry: rung 2 is off by only 2 orders in total while 20 of 22 months are wrong
(over-count and under-count cancel: the total is a weak check, the per-month counter is the hard one).
Rung 3 looks WORSE in total than rung 2 (-82) because removing duplicates exposes the missing late rows.
The trap leaves delivered and late rate exact and silently removes 122 real orders: 0 of 22 months match.

Break (rerun Bronze, bookmarks off): Bronze 8,464 rows for 4,232 landed. Rungs 1 and 2 (no key): Gold
exactly doubles (8,044 and 7,996 orders placed). Rungs 3 to 5: the dedupe key collapses the second copy
(4,408, 4,408, 4,400 rows collapsed) and Gold is unchanged.

Partition exercise (session 5; Silver = 4,000 rows; rows scanned stand in for bytes; one file per partition):

| Key | Partitions | Query "delivered, purchased 2018-03" (253 rows): files opened, rows scanned | Query "shipped to SP" (1,725 rows): files opened, rows scanned | Rows per file |
|---|---|---|---|---|
| none | 1 | 1, 4,000 (100%) | 1, 4,000 (100%) | 4,000 |
| purchase month | 22 | 1, 266 (6.7%) | 22, 4,000 (100%) | 181.8 |
| purchase day | 594 | 31, 266 (6.7%) | 594, 4,000 (100%) | 6.7 |
| customer state | 27 | 27, 4,000 (100%) | 1, 1,725 (43.1%) | 148.1 |
| order_id | 4,000 | 4,000, 4,000 (100%) | 4,000, 4,000 (100%) | 1.0 |

Rerun exercise (session 3) starts with 6 batches landed (122 rows): bookmark enabled, run twice = 122 then
122 (the second run reads 0 batches, 0 rows); disabled, run twice = 122 then 244 ("122 rows loaded more than
once"). "Land the next month's batch" adds batch 2017-03 with 93 rows (Raw 215): enabled, the next run reads 1
batch, 93 rows. These are the only rerun numbers a page may quote.

Verification: `python3 materials/mdl_reference.py > py.json; node materials/mdl-node.js > node.json;
python3 materials/compare-ladder.py py.json node.json` prints MATCH (exit 0); `--plant` (0.1% on one value)
prints MISMATCH (exit 1). `node materials/mdl-node.js --selftest`: clean ok, planted "leak" fails
conservation at 10 gate runs.

## Per-session coverage

1. **Four layers, four promises** (green). Parts: what each layer promises (Raw: bytes as they arrived;
   Bronze: every landed row, queryable, with load metadata; Silver: one typed row per business key, checks
   passed, failures quarantined; Gold: tables with a published schema, freshness and owner); why layers
   beat one big folder (replay, blame, separate access and lifecycle, per the Prescriptive Guidance reasons
   for separate buckets); where the name comes from and the layer-count disagreement (care notes 1 to 3).
   Build-along: sort 12 constructed Ironbark files (widget mode sort).
2. **Raw: land it untouched** (green). S3 keys and prefixes (flat namespace, folders are a console idea),
   strong read-after-write consistency, versioning and Object Lock for immutability, prefix layout per
   source and date (Prescriptive Guidance path strings), the landing manifest (constructed: file, rows,
   checksum, source extract time), replay. Build-along: design the landing layout for 3 sources. Seam:
   S3 layout and Parquet basics are learn-aws b1; link, do not reteach.
3. **Bronze: Glue jobs that extract** (yellow). Job anatomy (script, GlueContext, getResolvedOptions,
   job.init, job.commit), DynamicFrame (self-describing records, choice type, resolveChoice,
   apply_mapping), job parameters, workers and DPU, job bookmarks (three options, default Disable,
   transformation_ctx, last modified time, sources only, concurrency caveat), idempotency. Build-along:
   read a constructed Glue PySpark script line by line, then predict the rerun (widget mode rerun).
4. **Silver: clean, conform, dedupe** (orange). Casting types, the dedupe key and "latest wins", late
   rows and restated orders, Glue Data Quality and DQDL (rule shape, row-level vs dataset-level, score is
   share of rules), EvaluateDataQuality outputs, quarantine instead of silent drop. Build-along: write 5
   DQDL rules for the Ironbark orders table.
5. **Gold: tables people query** (orange). Aggregates, partitioning for Athena (Hive-style keys, pruning,
   over-partitioning, MSCK REPAIR vs ADD PARTITION vs projection), small files and compaction, Iceberg vs
   plain Parquet as an open choice, the contract Gold publishes (schema, freshness, owner). Build-along:
   pick the partition key (widget mode partition). Seam: Athena pay per byte is learn-aws b4.
6. **Schedules, triggers and the bench** (red). Trigger types, cron in UTC, conditional logic, workflows,
   job states, EventBridge "Glue Job State Change", retries and timeouts, who finds out at 3am; then the
   layer-promotion bench, its trap and its break button.

## Seams (absolute links, never reteach)

- S3 layout and Parquet basics: https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b1-s3-layout-and-parquet.html
- The Glue Data Catalog: https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b3-the-glue-catalog.html
- Athena pay per byte: https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b4-athena-pay-per-byte.html
- Delta tables and the lakehouse on Databricks: https://phoebefu6.github.io/learn-databricks-with-phoebe/
- Raw-to-ready and pipeline breakage, tool-free: https://phoebefu6.github.io/learn-data-pipelines-with-phoebe/courses/03-the-cleanup-room.html and .../courses/05-when-pipelines-break.html
- Infrastructure as code: https://phoebefu6.github.io/learn-terraform-with-phoebe/ (link once; pages show console and CLI)
- Next in the series, named without links (not live): Lake Formation and Athena governance; cross-account
  sharing from Redshift; GitLab and Scalr deploys; AWS Foundation (VPC, IAM roles, ECR, CloudWatch); a data
  app; an agent-ready platform.

## Not covered (say so where it would be expected)

- IAM roles and policies for Glue jobs, VPC networking, KMS keys: named, owned by the AWS Foundation course.
- Lake Formation permissions, row and column filters, cross-account sharing.
- Crawlers and the Data Catalog in depth (learn-aws b3); Athena SQL and cost in depth (learn-aws b4).
- Streaming jobs, Ray jobs, Python shell jobs beyond one line each; Glue Studio visual editor; notebooks.
- Iceberg, Hudi and Delta table internals; Redshift Spectrum; EMR.
- Terraform or CloudFormation for any of it; CI/CD for job scripts.
- Per-Region prices (not readable at source on 2026-11-29).
- Real AWS output: no block on any page was run against an AWS account; all are illustrative.

## Corrections to the brief

- S3 GET/HEAD rate per partitioned prefix is 11,000 in the S3 User Guide today, not 5,500.
- AWS Prescriptive Guidance names three layers (raw, stage, analytics) plus an optional landing zone that
  sits before raw; it does not use bronze, silver or gold. English pages 404 on 2026-11-29.
- Neither Databricks page claims to have coined or popularised "medallion"; "popularised" is this course's
  wording, stated as association, not as a sourced fact.
- Glue pricing by Region was not readable; only worked-example rates.
- The reference must exclude the 8 incomplete delivered orders, so the final rung equals the reference
  with 8 rows visibly held, not with every landed order in Gold.
- With a dedupe key in Silver, the bookmarks-off rerun does NOT inflate Gold: the key absorbs it. Gold
  doubles only on the rungs without a key. The widget prints both outcomes and names the cause.

## Citation appendix (form to use on pages)

Short form on pages: "AWS Glue Developer Guide, <page title>, read 2026-11-29". Full URLs: the citation
appendices at the end of `materials/facts-glue.md` and `materials/facts-lake.md`.
- AWS Glue Developer Guide (docs.aws.amazon.com/glue/latest/dg/): job properties, job parameters, job
  bookmarks, DynamicFrame class, GlueContext class, triggers, time-based schedules, workflows, EventBridge
  automation, auto scaling, S3 connections, troubleshooting, Data Quality, DQDL reference and rule types.
- Amazon S3 User Guide: What is Amazon S3, prefixes, folders, Versioning, delete markers, Object Lock,
  performance design patterns, Event Notifications.
- Amazon Athena User Guide: Partition your data, partition projection, Optimize data, Iceberg tables,
  ACID transactions. Pricing pages: aws.amazon.com/glue/pricing, aws.amazon.com/athena/pricing.
- AWS Prescriptive Guidance: Defining S3 bucket and path names for data lake layers on the AWS Cloud
  (German edition read; English 404).
- Databricks: "What is a Medallion Architecture?" (glossary); "What is the medallion lakehouse
  architecture?" (docs).
- Data: Brazilian E-Commerce Public Dataset by Olist, Kaggle, CC BY-NC-SA 4.0.
