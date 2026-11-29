# Facts file - medallion data lake on AWS (S3 + Glue + Athena)

Research date: 2026-11-29. Tier labels: **[RAS]** = read at source 2026-11-29 (page fetched and seen); **[REP]** = reported (search snippet or secondary page only). Quotes are verbatim and under 25 words. Hyphens only.

Three things that differ from the brief - read these first:
- S3 request rate: the S3 User Guide now says **11,000** GET/HEAD per second per partitioned prefix, not 5,500 (see 2.5). The Athena guide still says 5,500 (see 3.9).
- AWS Prescriptive Guidance layer guide: every English URL returned HTTP 404 today; facts in section 4 come from the German machine-translated edition of the same guide.
- Athena price per TB is rendered dynamically on the pricing page; only the worked example shows $5/TB (see 3.12).

---

## 1. AWS Glue Data Quality and DQDL

### 1.1 What it is
- Built on Deequ: "Built on top of the open-source DeeQu framework, AWS Glue Data Quality provides a managed, serverless experience." [RAS] https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html
- DQDL: "a domain specific language that you use to define rules for AWS Glue Data Quality." [RAS] https://docs.aws.amazon.com/glue/latest/dg/dqdl.html
- Two entry points: "the AWS Glue Data Catalog and AWS Glue ETL jobs." Catalog = data at rest; ETL = data in transit. [RAS] https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html
- ETL jobs are the proactive path: "help you identify and filter out bad data *before* you load a data set into your data lake." [RAS] same page
- Feature comparison table: "Identifying records that failed data quality checks" is **Not supported** for the Data Catalog and **Supported** for ETL jobs. Rule recommendations are the reverse (Catalog supported, ETL not supported). [RAS] same page
- Quarantine wording from AWS itself: "helps you identify the exact records that caused your quality scores to go down. Easily identify them, quarantine and fix them." [RAS] same page
- Page claims "25+ out-of-the-box DQ rules". [RAS] same page
- Limitation: "Data quality rules can't evaluate nested or list-type data sources." [RAS] same page
- Limits: 2,000 rules per ruleset; ruleset size 65KB; 100,000 statistics per account, retained up to two years, no storage cost. [RAS] same page

### 1.2 Ruleset syntax
- "A DQDL document is case sensitive and contains a *ruleset*". The list must be named `Rules` (capitalized), in square brackets, rules comma-separated. [RAS] https://docs.aws.amazon.com/glue/latest/dg/dqdl.html

```
Rules = [
   IsComplete "order-id",
   IsUnique "order-id"
]
```
- General rule shape: `<RuleType> <Parameter> <Parameter> <Expression>`. Rule type names are case-sensitive. [RAS] same page
- Rules that do not return a Boolean need an expression, e.g. `Mean "colA" between 80 and 100`. `IsUnique` and `IsComplete` already return a Boolean. [RAS] same page
- Expressions documented: `=`, `!=`, `>`, `<`, `>=`, `<=`, `between x and y` (documented as exclusive), `not between`, `in [...]`, `not in [...]`, `matches`, `not matches`, `now()` (ColumnValues only), `with threshold`. [RAS] same page
- Comments use `#`. [RAS] same page
- Keywords `NULL`, `EMPTY`, `WHITESPACES_ONLY` work with ColumnValues. [RAS] same page

### 1.3 "with threshold"
- "Specifies the percentage of values that match the rule conditions. Works only with the ColumnValues, ColumnDataType, and CustomSQL rule types." [RAS] https://docs.aws.amazon.com/glue/latest/dg/dqdl.html

```
ColumnValues "colA" in ["A", "B"] with threshold > 0.8
ColumnValues "colA" matches "[a-zA-Z]*" with threshold between 0.2 and 0.9
ColumnDataType "colA" = "Timestamp" with threshold > 0.9
```

### 1.4 Where clause
- Syntax: `<DQDL Rule> where "<valid SparkSQL where clause>"`; with a threshold the where clause goes first. Note says "Where Clause is only supported in AWS Glue 4.0." [RAS] same page
- Example: `ColumnValues "colB" in ["A", "B"] where "colC is not null" with threshold > 0.9` [RAS] same page
- Rows filtered out by a where clause are labelled `Passed` in row-level results by default; set `"rowLevelConfiguration.filteredRowLabel":"SKIPPED"` to label them SKIPPED. [RAS] same page

### 1.5 Composite rules (and / or)
- "Each rule that you connect with the `and` operator must be surrounded by parentheses." Same for `or`. [RAS] https://docs.aws.amazon.com/glue/latest/dg/dqdl.html

```
(IsComplete "id") and (IsUnique "id")
(RowCount "id" > 100) or (IsPrimaryKey "id")
(RowCount > 0) or ((IsComplete "colA") and (IsUnique "colA"))
```
- Default evaluation is column-wide, not row-wise: "it evaluates the entire column first and then applies the operator." For SQL-like per-row behaviour set `"compositeRuleEvaluation.method":"ROW"` in `additionalOptions`. [RAS] same page
- Not supported in ROW mode: Completeness, DatasetMatch, ReferentialIntegrity, Uniqueness (ratio rules), and ColumnDataType / ColumnValues / CustomSQL when they use `with threshold`. [RAS] same page

### 1.6 Rule types - exact names, syntax, documented example
Each row read at its own page: https://docs.aws.amazon.com/glue/latest/dg/dqdl-rule-types-<Name>.html [RAS]. "Row-level?" column is from the reference table at https://docs.aws.amazon.com/glue/latest/dg/dqdl-rule-types.html [RAS].

| Rule | Syntax | Documented example | Row-level? |
|---|---|---|---|
| IsComplete | `IsComplete <COL_NAME>` | `IsComplete "email"` | Yes |
| Completeness | `Completeness <COL_NAME> <EXPRESSION>` | `Completeness "First_Name" > 0.95` | Yes |
| IsUnique | `IsUnique <COL_NAME>` | `IsUnique "email"` | Yes |
| Uniqueness | `Uniqueness <COL_NAME> <EXPRESSION>` | `Uniqueness "email" = 1.0` | Yes |
| IsPrimaryKey | `IsPrimaryKey <COL_NAME>` | `IsPrimaryKey "Customer_ID"`; multi-column `IsPrimaryKey "colA" "colB"` | Yes |
| ColumnValues | `ColumnValues <COL_NAME> <EXPRESSION>` | `ColumnValues "Country" in [ "US", "CA", "UK", NULL, EMPTY, WHITESPACES_ONLY ]`; `ColumnValues "Customer_ID" between 1 and 2000` | Yes, "when row-level threshold provided" |
| ColumnDataType | `ColumnDataType <COL_NAME> = <EXPECTED_TYPE>` | `ColumnDataType "colA" = "INTEGER"`; `... with threshold > 0.9` | No (per table) |
| ColumnExists | `ColumnExists <COL_NAME>` | `ColumnExists "Middle_Name"` | No |
| ColumnCount | `ColumnCount <EXPRESSION>` | `ColumnCount between 10 and 20` | No |
| RowCount | `RowCount <EXPRESSION>` | `RowCount between 10 and 100` | No |
| DataFreshness | `DataFreshness <COL_NAME> <EXPRESSION>` | `DataFreshness "Order_Date" <= 24 hours`; `DataFreshness "Order_Date" between 2 days and 5 days` | Yes |
| ReferentialIntegrity | `ReferentialIntegrity <PRIMARY_COLS> <REFERENCE_DATASET_COLS> <EXPRESSION>` | `ReferentialIntegrity "zipcode" "reference.zipcode" >= 0.9`; `ReferentialIntegrity "city,state" "reference.{ref_city,ref_state}" = 1.0` | Yes |
| CustomSql | `CustomSql <SQL_STATEMENT> <EXPRESSION>` | `CustomSql "select count(*) from primary" between 10 and 20` | Yes, "when row-level threshold provided" |
| ColumnLength | `ColumnLength <COL_NAME><EXPRESSION>` | `ColumnLength "Postal_Code" = 5` | Yes, "when row-level threshold provided" |
| DistinctValuesCount | `DistinctValuesCount <COL_NAME> <EXPRESSION>` | `DistinctValuesCount "State" > 3` | Yes |

Notes worth teaching, all [RAS] from the individual rule pages:
- Naming wrinkle: the page title and topic list spell it **CustomSQL**, the syntax block spells it **CustomSql**, and both spellings appear in AWS examples. https://docs.aws.amazon.com/glue/latest/dg/dqdl-rule-types-CustomSql.html
- CustomSql alias: "The `primary` alias stands in for the name of the data set that you want to evaluate." Row-level form: `CustomSql "select id from primary where age < 100"` - returned records count as passed, records not returned count as failed.
- IsPrimaryKey definition: "all of the values in the column are unique and complete (non-null)."
- Uniqueness definition: "Unique values occur exactly once."
- ColumnValues nulls: "For all `ColumnValues` rules (other than `!=` and `NOT IN`), `NULL` rows will fail the rule." Allow nulls with `(ColumnValues "Age" > 21) OR (ColumnValues "Age" = NULL)`.
- ColumnLength nulls: "The `ColumnLength` rule treats `NULL`s as 0 length strings."
- DataFreshness: "You must specify the time unit in your expression." (hours or days). Rows with NULL fail. S3 file-time variant uses `_metadata.file_modification_time`.
- ColumnDataType checks whether string values "can be cast in Apache Spark to the provided type." Supported expected types: Boolean, Date, Timestamp, Integer, Double, Float, Long.
- CSV blank-row trap (IsComplete / Completeness): a blank in a `String` column is an empty string and does not fail; in an `Int` column it is `NULL` and fails.
- Full rule-type list on the reference page (32 topics): AggregateMatch, ColumnCorrelation, ColumnCount, ColumnDataType, ColumnExists, ColumnLength, ColumnNamesMatchPattern, ColumnValues, Completeness, CustomSQL, DataFreshness, DatasetMatch, DistinctValuesCount, Distribution, Entropy, IsComplete, IsPrimaryKey, IsUnique, Mean, ReferentialIntegrity, RowCount, RowCountMatch, StandardDeviation, Sum, SchemaMatch, Uniqueness, UniqueValueRatio, DetectAnomalies, FileFreshness, FileMatch, FileUniqueness, FileSize. [RAS] https://docs.aws.amazon.com/glue/latest/dg/dqdl-rule-types.html

### 1.7 EvaluateDataQuality transform and its outputs (the quarantine mechanism)
All [RAS] https://docs.aws.amazon.com/glue/latest/dg/tutorial-data-quality.html unless stated.
- Output option "Original data": "a new child node "rowLevelOutcomes" is added to the job. The schema matches the schema of the primary dataset".
- Ticking "Add new columns to indicate data quality errors": "This action adds four new columns to the schema of the "rowLevelOutcomes" transform."
  - `DataQualityRulesPass` (string array) - "Provides an array of rules that passed data quality checks."
  - `DataQualityRulesFail` (string array) - "Provides an array of rules that failed data quality checks."
  - `DataQualityRulesSkip` (string array) - "Provides an array of rules that were skipped."
  - `DataQualityEvaluationResult` - "Provides "Passed" or "Failed" status at the row level."
- Rules that land in Skip because they are dataset-level and "cannot identify error records": AggregateMatch, ColumnCount, ColumnExists, ColumnNamesMatchPattern, CustomSql, RowCount, RowCountMatch, StandardDeviation, Mean, ColumnCorrelation.
- Row verdict and job verdict can differ: "your overall results can be FAIL, but a certain record might pass."
- Output option "Data quality results" outputs "configured rules and their pass or fail status"; in scripts this collection key is `ruleOutcomes`. Script access shown as `EvaluateDataQuality_node(...)("rowLevelOutcomes")` and `("ruleOutcomes")` (Scala), with a third key `aggregatedMetrics` when `"publishAggregatedMetrics.status": "ENABLED"`.
- ruleOutcomes record fields in the sample: `Rule`, `Outcome`, `FailureReason`, `EvaluatedMetrics`, `EvaluatedRule` (plus `PassedCount`, `FailedCount`, `SkippedCount`, `TotalCount` when aggregated metrics are enabled).
- Python entry point shown: `EvaluateDataQuality().process_rows(frame=..., ruleset=..., publishing_options={...}, additional_options={...})`. Scala: `EvaluateDataQuality.processRows(...)`.
- Actions "On ruleset failure": **None** (default, job continues), **Fail job after loading data to target**, **Fail job without loading to target data**.
- Odd wording to be careful with: for "Fail job after loading data to target" the page says "The job fails and no data is saved." Quote it rather than paraphrase.
- Multiple inputs: rules that take a reference dataset are ReferentialIntegrity, DatasetMatch, SchemaMatch, RowCountMatch, AggregateMatch; you pick one "primary" input and alias the rest.
- Auto-enabled rule: a Glue ETL job with an S3 target "automatically enables a Data Quality rule that checks if the data being loaded has at least one column."
- AWS blog confirms the routing use: "You can use these column values to filter rows and take action as per your requirements." (AWS Big Data Blog, 16 DEC 2022) [RAS, raw page text] https://aws.amazon.com/blogs/big-data/getting-started-with-aws-glue-data-quality-for-etl-pipelines/
- PySpark pattern `SelectFromCollection.apply(dfc=EvaluateDataQualityMultiframe, key="rowLevelOutcomes", transformation_ctx="rowLevelOutcomes")` then filter on `DataQualityEvaluationResult`. [REP] search snippet, source page not opened: https://docs.aws.amazon.com/glue/latest/dg/data-quality-gs-studio-notebooks.html

### 1.8 Analyzers
All [RAS] https://docs.aws.amazon.com/glue/latest/dg/dqdl.html
- "DQDL rules use functions called *analyzers* to gather information about your data."
- Analyzers gather statistics but cannot assert a condition or stop a job; rules can.
- "Analyzers are not supported in AWS Glue Data Catalog."
- Example:

```
Rules = [
   RowCount > avg(last(3))
]
Analyzers = [
   DistinctValuesCount "Name",
   ColumnLength "Name"
]
```
- Analyzer names listed: RowCount, Completeness, Uniqueness, Mean, Sum, StandardDeviation, Entropy, DistinctValuesCount, Distribution, UniqueValueRatio, ColumnCount, ColumnLength, ColumnValues, ColumnCorrelation, CustomSql, AllStatistics.

### 1.9 Dynamic rules and anomaly detection
- Dynamic rules compare with history via `last()`: "`RowCount > last()` will succeed when the number of rows in the current run is greater than the most recent prior row count". Aggregations: avg, median, max, min, sum, std, abs, index. Example `RowCount > avg(last(5))`. [RAS] https://docs.aws.amazon.com/glue/latest/dg/dqdl.html
- The DQDL page notes dynamic rules are "only supported in AWS Glue ETL"; the overview comparison table marks dynamic rules "Supported" for both. The two AWS pages disagree - do not state either as settled. [RAS] both pages
- DetectAnomalies: "Detects anomalies for a given data quality rule." Syntax `DetectAnomalies <RULE_NAME> <RULE_PARAMETERS>`; examples `DetectAnomalies "RowCount"` and `DetectAnomalies "ColumnLength" "id"`. "DetectAnomalies rule fails when anomaly is detected." [RAS] https://docs.aws.amazon.com/glue/latest/dg/dqdl-rule-types-DetectAnomalies.html
- Release notes: ML anomaly detection preview Nov 27, 2023; "Anomaly Detection and Dynamic Rules are now generally available" on August 7, 2024; anomaly detection for the Data Catalog added July 27, 2026. [RAS] https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html
- Observation: "An unconfirmed insight generated by AWS Glue by analyzing data statistics gathered from rules and analyzers over time." [RAS] same page

### 1.10 Data quality score
- "The percentage of data quality rules that pass (result in true) when you evaluate a ruleset with AWS Glue Data Quality." It is a share of rules, not a share of rows. [RAS] https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html
- API sample shows `"Score": 0.6666666666666666` for 2 of 3 rules passing. [RAS] https://docs.aws.amazon.com/glue/latest/dg/dqdl.html

### 1.11 Pricing unit
All [RAS via WebFetch summary, not raw text] https://aws.amazon.com/glue/pricing/
- Unit is the DPU-hour. The Data Quality section has no standalone price line; its worked examples use $0.44 per DPU-hour (and $0.29 for Flex). No region is named next to those figures.
- Data Quality tasks: "minimum of 2 DPUs with a 1 minute minimum billing duration".
- Anomaly detection in the Data Catalog is billed at 1 DPU per statistic for detection time; inside ETL jobs there is no additional charge.

---

## 2. Amazon S3

### 2.1 Prefixes, keys, delimiter, folders
- "A prefix is a string of characters at the beginning of the object key name." Max key length 1,024 bytes. [RAS] https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-prefixes.html
- "You can think of prefixes as a way to organize your data in a similar way to directories. However, prefixes are not directories." [RAS] same page
- "There is nothing unique about the slash (/) character, but it is a very common prefix delimiter." [RAS] same page
- Flat namespace: "Amazon S3 general purpose buckets have a flat structure instead of a hierarchy like you would see in a file system." [RAS] https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-folders.html
- Folders are a console idea: "the Amazon S3 console supports the *folder* concept as a means of grouping objects." It does so "by using a shared name *prefix*". [RAS] same page
- Console folder creation: "When you create a folder in Amazon S3 console, S3 creates a 0-byte object." Key = folder name plus trailing `/`. [RAS] same page
- Key: "An *object key* (or *key name*) is the unique identifier for an object within a bucket." S3 is "a basic data map between "bucket + key + version" and the object itself." [RAS] https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html
- Performance page repeats it: "Amazon S3 does not treat the forward slash (`/`) as a special character, and a prefix does not need to end in `/`". [RAS] https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html

### 2.2 Consistency
- "Amazon S3 provides strong read-after-write consistency for PUT and DELETE requests of objects in your Amazon S3 bucket in all AWS Regions." [RAS] https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html
- Covers overwrites and LIST: "A process writes a new object to Amazon S3 and immediately lists keys within its bucket. The new object appears in the list." [RAS] same page
- "Updates to a single key are atomic." But "There is no way to make atomic updates across keys." (This is the gap a table format fills.) [RAS] same page
- Concurrent writers: "If two PUT requests are simultaneously made to the same key, the request with the latest timestamp wins." [RAS] same page
- Bucket configuration is eventually consistent; after first enabling versioning AWS recommends waiting 15 minutes before writes. [RAS] same page

### 2.3 Versioning
All [RAS] https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html
- Three states: "Unversioned (the default)", "Versioning-enabled", "Versioning-suspended".
- "After you version-enable a bucket, it can never return to an unversioned state. But you can *suspend* versioning on that bucket."
- Delete: "Amazon S3 inserts a delete marker instead of removing the object permanently. The delete marker becomes the current object version."
- Cost: "Each version of an object is the entire object; it is not just a diff from the previous version."
- Objects stored before versioning was enabled have a version ID of `null`.
- Delete marker definition: "a placeholder (or marker) for a versioned object that was specified in a simple `DELETE` request." A GET without versionId on it returns 404 with header `x-amz-delete-marker: true`. [RAS] https://docs.aws.amazon.com/AmazonS3/latest/userguide/DeleteMarker.html

### 2.4 Object Lock
All [RAS] https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html
- "Object Lock uses a *write-once-read-many* (WORM) model to store objects."
- "Object Lock works only in buckets that have S3 Versioning enabled."
- Two retention modes. Compliance: "a protected object version can't be overwritten or deleted by any user, including the root user in your AWS account." Governance: users cannot overwrite or delete "unless they have special permissions" (`s3:BypassGovernanceRetention`).
- Also offers legal holds (no expiry date) alongside retention periods.

### 2.5 Request rate per prefix - FIGURE DIFFERS FROM THE BRIEF
- Current S3 User Guide text: "Amazon S3 supports at least 3,500 PUT/COPY/POST/DELETE or 11,000 GET/HEAD requests per second per partitioned prefix". Confirmed in the raw HTML and the .md version of the page, not just the fetch summary. [RAS] https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html
- The brief expected 5,500 GET/HEAD. That figure was not found in the S3 guide today; it survives only in the Athena guide (see 3.9). Use 11,000 with today's date, or say "at least" and cite both.
- "A partitioned prefix is a prefix whose keys Amazon S3 has assigned to their own partition as traffic to those keys grows." [RAS] same page
- Scaling is gradual: "you might see some 503 (Slow Down) errors." [RAS] same page
- Folder-like paths do not help by themselves: "organizing keys into folder-like paths does not by itself increase your request rate." [RAS] same page
- The older sentence "no limits to the number of prefixes in a bucket" was not seen on the page today (see Could not verify).

### 2.6 Event Notifications / EventBridge
All [RAS] https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html
- Destinations: Amazon SNS topics, Amazon SQS queues, AWS Lambda function, Amazon EventBridge.
- "Amazon S3 event notifications are designed to be delivered at least once." Typically seconds, "can sometimes take a minute or longer."
- Loop warning: if a notification writes to the bucket that triggers it "it could cause an execution loop" - "use two buckets, or configure the trigger to only apply to a prefix used for incoming objects."

---

## 3. Amazon Athena

### 3.1 Why partition
- "By partitioning your data, you can restrict the amount of data scanned by each query, thus improving performance and reducing cost." [RAS] https://docs.aws.amazon.com/athena/latest/ug/partitions.html
- Pruning in one line: "If you query a partitioned table and specify the partition in the `WHERE` clause, Athena scans the data only from that partition." [RAS] same page
- "Partition keys act as virtual columns." [RAS] https://docs.aws.amazon.com/athena/latest/ug/performance-tuning-data-optimization-techniques.html

### 3.2 Hive-style vs non-Hive-style
All [RAS] https://docs.aws.amazon.com/athena/latest/ug/partitions.html
- Hive style: "data paths contain key value pairs connected by equal signs (for example, `country=us/...` or `year=2021/month=01/day=26/...`)."
- Non-Hive example: `data/2021/01/26/us/6fc7845e.json` (CloudTrail, Firehose).
- "`MSCK REPAIR TABLE` command, which works only with Hive-style partitions." For non-Hive style "you use ALTER TABLE ADD PARTITION to add the partitions manually."
- Example: `ALTER TABLE elb_logs_raw_native_part ADD PARTITION (dt='2015-01-01') location 's3://athena-examples-us-west-1/elb/plaintext/2015/01/01/'`
- Lower-case trap: if the S3 path is camel case (`userId`) "`MSCK REPAIR TABLE` doesn't add the partitions to the AWS Glue Data Catalog."
- DDL: `PARTITIONED BY (id string)` with `STORED AS parquet` and `LOCATION`.
- Scale note: Athena can query Glue tables with 10 million partitions but "cannot read more than 1 million partitions in a single scan."

### 3.3 MSCK REPAIR TABLE is not a maintenance tool
- "Because `MSCK REPAIR TABLE` can take a long time to run, only adds new partitions, and does not remove old partitions, it is not an efficient way to manage partitions". Better: Glue Data Catalog APIs, ALTER TABLE ADD PARTITION, Glue crawlers, or partition projection. [RAS] https://docs.aws.amazon.com/athena/latest/ug/performance-tuning-data-optimization-techniques.html

### 3.4 Partition projection
All [RAS] https://docs.aws.amazon.com/athena/latest/ug/partition-projection.html
- "Athena calculates partition values and locations using the table properties that you configure directly on your table in AWS Glue."
- Pruning vs projection: "Athena uses partition pruning for all tables with partition columns". Projection avoids the `GetPartitions` call to the Glue Data Catalog.
- "Enabling partition projection on a table causes Athena to ignore any partition metadata registered to the table".
- "Partition projection is usable only when the table is queried through Athena."
- "If more than half of your projected partitions are empty, it is recommended that you use traditional partitions."
- A query outside the configured range returns zero rows with no error.

### 3.5 Over-partitioning
All [RAS] https://docs.aws.amazon.com/athena/latest/ug/performance-tuning-data-optimization-techniques.html
- "Having too many partition keys can result in fragmented datasets with too many files and files that are too small."
- "Conversely, having too few partition keys, or no partitioning at all, leads to queries that scan more data than necessary."
- "if your queries look at time spans of days, don't partition by hour, even if some queries filter to that level."
- Alternative to fine partitions: "Instead of partitioning by hour, keep the records sorted by timestamp."
- "Athena requires partition keys to be of type `STRING` in order to push down partition filtering into AWS Glue."
- Check before running: prefix the query with `EXPLAIN` to see which partition values will be scanned.

### 3.6 Small files and file size
All [RAS] same page
- "Datasets that consist of many small files result in poor overall query performance."
- "loading a single bigger file from Amazon S3 is faster than loading the same records from many smaller files."
- "The best time to combine small files is before they are written."
- "Having more than 1000 files in a partition can also create other, more serious performance issues." (S3 returns 1000 objects per list call.)
- No single recommended data file size in MB is stated on this page. The only sizes given are internal: "The default size for row groups is 128 MB, and for stripes, 64 MB." Decreasing below the defaults "is not recommended."
- "For small files, the overhead of the columnar file format outweighs the benefits."
- Layout: "store files in a flat structure in each partition location. Do not use any additional directory hierarchies."

### 3.7 Columnar formats
All [RAS] same page
- "Columnar file formats like Parquet and ORC are designed for distributed analytics workloads."
- Advantages listed: "Only the columns needed for the query are loaded"; values stored together compress well; "Files can contain metadata that allow the engine to skip loading unneeded data" (min/max per page).

### 3.8 Compression
All [RAS] same page
- "Querying compressed data is faster and also cheaper because you pay for the number of bytes scanned before decompression."
- gzip "provides good compression ratios"; zstd is "a newer compression format with a good balance between performance and compression ratio."
- "compressed text files cannot, in general, be processed in parallel." Aim for "neither too many files nor too few."

### 3.9 The 5,500 figure lives here
- "Amazon S3 supports up to 5,500 requests per second to a single index partition." Error text when exceeded: `SlowDown: Please reduce your request rate`. [RAS] same page. Conflicts with 2.5 - AWS's own pages disagree today.

### 3.10 Bucketing (one fact)
- "Bucketing is useful when you have a key with high cardinality and many of your queries look up specific values of the key." [RAS] same page

### 3.11 Pricing - text confirmed in raw page
All [RAS, raw page text] https://aws.amazon.com/athena/pricing/
- "You are charged for the number of bytes scanned per query, rounded up to the nearest megabyte, with a 10 MB minimum per query."
- "There are no charges for Data Definition Language (DDL) statements like CREATE, ALTER, or DROP TABLE statements for managing partitions, or failed queries."
- "Canceled queries are billed for the total amount of data scanned when the query is canceled."
- "Save up to 90% on per query and get better performance by compressing, partitioning, and converting your data into columnar formats."

### 3.12 Pricing - the number itself
- The price line is a template placeholder in the page source: `{priceOf!athena/athena!Athena!Queries} per TB of data scanned`, behind a `{regionSelector}`. The number and the region are rendered dynamically and **could not be read**. [RAS] same page
- The only static figure is the worked example: "Price for 3 TB scanned is 3 * $5/TB = $15." No region is attached to the example. Treat $5/TB as "the rate AWS uses in its own example on 2026-11-29", not as a confirmed regional list price. [RAS] same page
- Other example rates on the page (via fetch summary, not raw): Capacity Reservations $0.30 per DPU hour; Apache Spark $0.35 per DPU-hour. [RAS, summary only]

---

## 4. AWS Prescriptive Guidance - data lake layers

Source status: guide "Defining S3 bucket and path names for data lake layers on the AWS Cloud" (author Andres Cantor, AWS; updated April 2025, first published 18 November 2021). All English pages returned HTTP 404 on 2026-11-29. Facts below were read in the German machine-translated edition and translated back by me; layer names and S3 path strings are literal, descriptions are **my translation, not AWS English wording** - do not present them as verbatim quotes.

- Number of layers: AWS recommends at least **three** data layers, each in its own S3 bucket. [RAS, German edition] https://docs.aws.amazon.com/de_de/prescriptive-guidance/latest/defining-bucket-names-data-lakes/welcome.html
- Names: **raw**, **stage**, **analytics**. A **landing zone** is an optional fourth layer, recommended when data is sensitive. [RAS, German edition] same page; bucket-name tokens `-raw-`, `stage`, `landingzone` are literal in https://docs.aws.amazon.com/de_de/prescriptive-guidance/latest/defining-bucket-names-data-lakes/naming-structure-data-layers.html
- Raw: unprocessed data as first ingested; keep the original file format where possible and enable versioning on the bucket. [RAS, German edition] https://docs.aws.amazon.com/de_de/prescriptive-guidance/latest/defining-bucket-names-data-lakes/data-layer-definitions.html
- Stage: intermediate processed data optimised for consumption (for example CSV converted to Apache Parquet); a Glue job reads raw, validates, writes Parquet, and registers metadata in the Glue Data Catalog. [RAS, German edition] same page
- Analytics: aggregated data for specific use cases in a consumption-ready format such as Parquet. [RAS, German edition] same page
- Landing zone: needed when sensitive datasets contain elements that must be masked before the data moves to the raw bucket; already-masked data can bypass it. [RAS, German edition] https://docs.aws.amazon.com/de_de/prescriptive-guidance/latest/defining-bucket-names-data-lakes/sensitive-data.html
- So in AWS's model the landing zone sits **before** raw and exists for masking, not as a general staging area.
- Example lifecycle ideas: raw to S3 IA after one year, then Glacier classes after two; stage derivatives deletable after a shorter period such as 90 days. [RAS, German edition] data-layer-definitions.html
- Naming formats (literal strings) [RAS, German edition] naming-structure-data-layers.html:
  - Raw: `s3://companyname-raw-awsregion-awsaccount|uniqid-env/source/source_region/table/year=yyyy/month=mm/day=dd/table_<yearmonthday>.avro|csv`
  - Raw example: `s3://anycompany-raw-useast1-12345-dev/socialmedia/us/tb_products/year=2021/month=03/day=01/products_20210301.csv`
  - Landing zone example: `s3://anycompany-landingzoneuseast1-12345-dev/socialmedia/us/tb_products/year=2021/month=03/day=01/products_20210301.csv`
  - Stage example: `s3://anycompany-stagesaeast1-12345-dev/sap/br/customers/validated/dt=2021-03-01/table_customers_20210301.snappy.parquet`
- Partition naming advice: use lower-case key=value pairs (`year=yyyy`, not `yyyy`) so the catalog can be updated with MSCK REPAIR TABLE; coarser hierarchy in raw, finer partitions in stage and analytics. [RAS, German edition] same page
- Separate buckets per layer because archiving, versioning, access and encryption needs differ by layer. [RAS, German edition] same page
- Recommendations come from the authors' experience with the Serverless Data Lake Framework (SDLF). [RAS, German edition] welcome.html
- FAQ: you need not use "raw", "stage" and "analytics" as names - layers can be named to fit your requirements. [REP] search snippet of https://docs.aws.amazon.com/prescriptive-guidance/latest/defining-bucket-names-data-lakes/faq.html (404 when fetched)

### Does AWS use bronze / silver / gold?
- The Prescriptive Guidance pages read above use raw / stage / analytics only; "medallion", bronze, silver and gold do not appear in them. [RAS, German edition]
- AWS blogs do use the medallion words, in customer stories. Example: "The models moved through a medallion structure: Bronze for raw ingested data, Silver for cleaned and conformed data, and Gold for business-ready aggregates." (AWS Big Data Blog, 28 AUG 2026) [RAS, raw page text] https://aws.amazon.com/blogs/big-data/razor-groups-journey-to-a-modern-data-lakehouse-on-aws/
- Another AWS blog describes bronze, silver and gold all as Iceberg tables in S3, with raw change data first landing in an S3 landing zone before bronze. [REP] https://aws.amazon.com/blogs/architecture/aderant-modernizes-analytics-data-pipeline-with-apache-iceberg-and-aws-lambda/
- Another: bronze (raw), silver (cleaned), gold (aggregated) "within the same storage system", on S3 in Delta Lake format. [REP] https://aws.amazon.com/blogs/big-data/how-veeva-scaled-big-data-with-amazon-emr-on-eks/
- No AWS page was found that publishes an official raw=bronze, stage=silver, analytics=gold mapping table. The correspondence is a reasonable reading of the definitions, so label it as the course's own mapping. [inference, not sourced]

---

## 5. Databricks medallion architecture

Quotes in this section came through the WebFetch summariser, not raw page text; re-check wording before printing any of them as a pull quote.

- Glossary definition: "a data design pattern used to logically organize data in a lakehouse". [RAS] https://www.databricks.com/glossary/medallion-architecture
- Also called multi-hop: "sometimes also referred to as "multi-hop" architectures." [RAS] same page
- Bronze: "The Bronze layer is where we land all the data from external source systems." [RAS] same page
- Silver: data is "matched, merged, conformed and cleansed". [RAS] same page
- Gold: "The Gold layer is for reporting and uses more de-normalized and read-optimized data models". [RAS] same page
- Docs definition: "The medallion architecture describes a series of data layers that denote the quality of data stored in the lakehouse." [RAS] https://docs.databricks.com/aws/en/lakehouse/medallion
- Docs bronze: "The bronze layer contains raw, unvalidated data." [RAS] same page
- Docs silver: "The silver layer represents validated, cleaned, and enriched versions of the data." [RAS] same page
- Docs gold: "The gold layer represents highly refined views of the data that drive downstream analytics." [RAS] same page
- Not mandatory: "Following the medallion architecture is a recommended best practice but not a requirement." [RAS] same page
- Separate raw / landing layer: neither page describes one. Bronze is itself the landing point; "raw" is used only to describe bronze. [RAS] both pages
- Coinage: **neither page claims Databricks coined or popularised the term**, and neither attributes it to a person or date. The glossary byline is only "Databricks Staff". Any "coined by Databricks" line in the course would be unsourced. [RAS] both pages
- Contrast worth drawing: Databricks has three layers with bronze as landing; AWS guidance has three layers plus an optional landing zone before raw for masking.

---

## 6. Compaction and table formats (Iceberg vs plain Parquet)

- What Iceberg is: "Apache Iceberg is an open table format for very large analytic datasets." It "supports modern analytical data lake operations such as record-level insert, update, delete, and time travel queries." [RAS] https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg.html
- Evolution and concurrency: "allows seamless table evolution such as schema and partition evolution"; "helps guarantee data correctness under concurrent write scenarios." [RAS] same page
- Athena scope: "You can use Athena to perform read, time travel, write, and DDL queries on Apache Iceberg tables." [RAS] same page
- ACID: "Athena ACID transactions add single-table support for insert, delete, update, and time travel operations to the Athena SQL data manipulation language (DML)." [RAS] https://docs.aws.amazon.com/athena/latest/ug/acid-transactions.html
- Limits to mention: "Athena only creates and operates on Iceberg v2 tables."; Athena "supports Apache Iceberg version 1.4.2"; Iceberg data files may be Parquet, ORC or Avro; only Iceberg tables in the AWS Glue catalog are supported. [RAS] querying-iceberg.html
- Manual compaction: "The `OPTIMIZE table REWRITE DATA` compaction action rewrites data files into a more optimized layout based on their size and number of associated delete files." [RAS] https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg-data-optimization.html

```sql
OPTIMIZE iceberg_table REWRITE DATA USING BIN_PACK
  WHERE category = 'c1'
```
- VACUUM: "`VACUUM` performs snapshot expiration and orphan file removal." [RAS] same page
- Managed compaction: "AWS Glue Data Catalog provides managed compaction for Iceberg tables, compacting small objects into larger ones for better read performance". [RAS] https://docs.aws.amazon.com/glue/latest/dg/compaction-management.html
- Trigger and size: compaction starts "when a table or any of its partitions have more than 100 files", each smaller than 75% of the target; target is `write.target-file-size-bytes`, "which defaults to 512 MB if not explicitly set." [RAS] same page
- It "supports compaction only for Parquet format tables." [RAS] same page
- Framing for the open design choice: plain Parquet on S3 gives per-key atomicity only (2.2) and small-file fixes must be done by the writer or a Glue job (3.6); Iceberg adds row-level changes, time travel and a compaction command or managed optimizer, at the cost of maintenance (OPTIMIZE, VACUUM) and engine limits above. [synthesis of the sourced facts above]

---

## Could not verify

- **Athena price per TB and its region** - rendered dynamically (`{priceOf!...}` placeholder plus region selector). Only the example "$5/TB" is in static text, with no region.
- **AWS Prescriptive Guidance, English wording** - all English URLs (welcome, introduction, data-layer-definitions, naming-structure-data-layers, faq, PDF) returned HTTP 404 on 2026-11-29. Section 4 rests on the German machine translation; the analytics-layer bucket format was cut off in my read and the FAQ is snippet-only.
- **S3 "5,500 GET/HEAD per prefix"** - not in the S3 User Guide today (it says 11,000). Also the "no limits to the number of prefixes" sentence was not seen on the page.
- **Glue Data Quality price** - $0.44 per DPU-hour comes from worked examples via a fetch summary; no region shown and raw text not checked.
- **PySpark quarantine code** (`SelectFromCollection.apply(... key="rowLevelOutcomes")` then filter on `DataQualityEvaluationResult`) - snippet only; the notebook docs page was not opened. Column names and node names themselves are confirmed.
- **Dynamic rules in the Data Catalog** - two AWS pages contradict each other (1.9).
- **Who coined "medallion"** - no source found; neither Databricks page makes a claim.
- **Databricks quotes** - passed through the fetch summariser; wording not checked against raw HTML.
- **An official AWS raw/stage/analytics to bronze/silver/gold mapping** - none found.
- **A recommended Athena data file size in MB** - not stated on the performance tuning page; only the 128 MB row group / 64 MB stripe defaults and the 512 MB Iceberg compaction target.
- **S3 Event Notifications to EventBridge detail page** and Aderant / Veeva blog bodies - not opened.

---

## Citation appendix (pages actually read on 2026-11-29)

AWS Glue
- AWS Glue Data Quality - https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html
- Data Quality Definition Language (DQDL) reference - https://docs.aws.amazon.com/glue/latest/dg/dqdl.html
- DQDL rule type reference - https://docs.aws.amazon.com/glue/latest/dg/dqdl-rule-types.html
- Rule pages, same base path `https://docs.aws.amazon.com/glue/latest/dg/` : dqdl-rule-types-IsComplete.html, -Completeness.html, -IsUnique.html, -Uniqueness.html, -IsPrimaryKey.html, -ColumnValues.html, -ColumnDataType.html, -ColumnExists.html, -ColumnCount.html, -RowCount.html, -DataFreshness.html, -ReferentialIntegrity.html, -CustomSql.html, -ColumnLength.html, -DistinctValuesCount.html, -DetectAnomalies.html
- Evaluating data quality for ETL jobs in AWS Glue Studio - https://docs.aws.amazon.com/glue/latest/dg/tutorial-data-quality.html
- Compaction optimization - https://docs.aws.amazon.com/glue/latest/dg/compaction-management.html
- AWS Glue pricing (summary only) - https://aws.amazon.com/glue/pricing/
- Getting started with AWS Glue Data Quality for ETL Pipelines (AWS Big Data Blog) - https://aws.amazon.com/blogs/big-data/getting-started-with-aws-glue-data-quality-for-etl-pipelines/

Amazon S3 User Guide
- What is Amazon S3? - https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html
- Organizing objects using prefixes - https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-prefixes.html
- Organizing objects in the Amazon S3 console by using folders - https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-folders.html
- Retaining multiple versions of objects with S3 Versioning - https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html
- Working with delete markers - https://docs.aws.amazon.com/AmazonS3/latest/userguide/DeleteMarker.html
- Locking objects with Object Lock - https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html
- Best practices design patterns: optimizing Amazon S3 performance - https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html
- Amazon S3 Event Notifications - https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html

Amazon Athena
- Partition your data - https://docs.aws.amazon.com/athena/latest/ug/partitions.html
- Use partition projection with Amazon Athena - https://docs.aws.amazon.com/athena/latest/ug/partition-projection.html
- Optimize data (performance tuning) - https://docs.aws.amazon.com/athena/latest/ug/performance-tuning-data-optimization-techniques.html
- Query Apache Iceberg tables - https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg.html
- Optimize Iceberg tables - https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg-data-optimization.html
- Use Athena ACID transactions - https://docs.aws.amazon.com/athena/latest/ug/acid-transactions.html
- Amazon Athena pricing - https://aws.amazon.com/athena/pricing/

AWS Prescriptive Guidance (German edition; English 404)
- Defining S3 bucket and path names for data lake layers - https://docs.aws.amazon.com/de_de/prescriptive-guidance/latest/defining-bucket-names-data-lakes/welcome.html
- Recommended data layers - https://docs.aws.amazon.com/de_de/prescriptive-guidance/latest/defining-bucket-names-data-lakes/data-layer-definitions.html
- Naming S3 buckets in your data layers - https://docs.aws.amazon.com/de_de/prescriptive-guidance/latest/defining-bucket-names-data-lakes/naming-structure-data-layers.html
- Handling sensitive data - https://docs.aws.amazon.com/de_de/prescriptive-guidance/latest/defining-bucket-names-data-lakes/sensitive-data.html
- Mapping S3 buckets to IAM policies - https://docs.aws.amazon.com/de_de/prescriptive-guidance/latest/defining-bucket-names-data-lakes/iam-policies-data-lake.html
- Document history - https://docs.aws.amazon.com/de_de/prescriptive-guidance/latest/defining-bucket-names-data-lakes/doc-history.html

AWS blogs
- Razor Group's journey to a modern data lakehouse on AWS - https://aws.amazon.com/blogs/big-data/razor-groups-journey-to-a-modern-data-lakehouse-on-aws/

Databricks
- What is a Medallion Architecture? (glossary) - https://www.databricks.com/glossary/medallion-architecture
- What is the medallion lakehouse architecture? (docs) - https://docs.databricks.com/aws/en/lakehouse/medallion
