# AWS Glue facts file - medallion data lake course

Researched 2026-11-29. Tier key: **[S]** = read at source 2026-11-29 (page fetched and seen). **[R]** = reported (search snippet or secondary page only). Quotes are verbatim, under 25 words. Hyphens only.

URL shorthand: `DG/` = `https://docs.aws.amazon.com/glue/latest/dg/`

---

## 1. Glue ETL job anatomy

- Job definition: "The business logic that is required to perform ETL work. It is composed of a transformation script, data sources, and data targets." [S] DG/components-key-concepts.html
- Script definition: "Code that extracts data from sources, transforms it, and loads it into targets. AWS Glue generates PySpark or Scala scripts." [S] DG/components-key-concepts.html
- Runtime: "The script runs in an Apache Spark environment in AWS Glue." [S] DG/components-key-concepts.html
- Serverless: "AWS Glue runs your ETL jobs in a serverless environment with your choice of engine, Spark or Ray." [S] DG/how-it-works.html
- Job types and their job command names (console "Type" field): Spark = `glueetl`; Spark Streaming = `gluestreaming`; Python shell = `pythonshell`. "Spark runs an Apache Spark ETL script with the job command `glueetl`." [S] DG/add-job.html
- Ray job command is `glueray`: "For a Ray job, this must be `glueray`." [S] DG/aws-glue-api-jobs-job.html (JobCommand.Name)
- Python shell: "You can use a Python shell job to run Python scripts as a shell in AWS Glue." Compatible with Python 3.6 or 3.9; default is Python 3.9. Page also states "Python shell 3.6 reached end of life on June 1, 2026" (and, in a separate note, that support ends March 1, 2026 - the page carries both dates). [S] DG/add-job-python.html
- Python shell limitation: "You can't use job bookmarks with Python shell jobs." [S] DG/add-job-python.html
- Python shell runs on one instance: "These jobs run on a single Amazon EC2 instance and are limited by the capacity of that instance." [S] DG/how-it-works-engines.html
- Language: script "can be coded in Python or Scala". `--job-language` "must be either `scala` or `python`. If this parameter is not present, the default is `python`." [S] DG/add-job.html and DG/aws-glue-programming-etl-glue-arguments.html
- Job parameters: "A set of key-value pairs that are passed as named parameters to the script." Key must be prefixed with `--`, for example `--myKey`. [S] DG/add-job.html
- Where arguments are set: `DefaultArguments` or `NonOverridableArguments` on the job, `Arguments` on a job run. Precedence: "job `NonOverridableArguments` will override job run `Arguments`, which will override job `DefaultArguments`." [S] DG/aws-glue-programming-etl-glue-arguments.html
- Argument size limit: "Job arguments have a maximum size limit of 260KB." [S] DG/aws-glue-programming-etl-glue-arguments.html
- Do not pass secrets: "Job arguments may be logged. Do not pass plaintext secrets as arguments." [S] DG/aws-glue-api-jobs-runs.html
- `getResolvedOptions(args, options)`: "gives you access to the arguments that are passed to your script when you run a job." Import: `from awsglue.utils import getResolvedOptions`. `args` = "The list of arguments contained in `sys.argv`"; `options` = "A Python array of the argument names that you want to retrieve." [S] DG/aws-glue-api-crawler-pyspark-extensions-get-resolved-options.html
- Naming convention: "each of the arguments are defined as beginning with two hyphens, then referenced in the script without the hyphens. The arguments use only underscores, not hyphens." [S] same page
- Special parameters (exact names) [S] DG/aws-glue-programming-etl-glue-arguments.html:
  - `--job-bookmark-option` - "Controls the behavior of a job bookmark." Values in section 3.
  - `--TempDir` - "Specifies an Amazon S3 path to a bucket that can be used as a temporary directory for the job."
  - `--scriptLocation` - S3 location of the ETL script; "overrides a script location set in the `JobCommand` object."
  - `--enable-metrics` - presence-based flag: "Do not pass a value with this parameter."
  - `--enable-glue-datacatalog` - "Enables you to use the AWS Glue Data Catalog as an Apache Spark Hive metastore." Presence-based flag.
  - `--enable-continuous-cloudwatch-log` - "Enables real-time continuous logging for AWS Glue jobs."
  - `--enable-auto-scaling` - "Turns on auto scaling and per-worker billing when you set the value to `true`."
  - `--enable-spark-ui` - set to `true` to use the Spark UI; `--spark-event-logs-path` is the S3 path for event logs.
  - `--datalake-formats` - values `hudi`, `delta`, `iceberg` (comma separated); "Supported in AWS Glue 3.0 and later versions."
  - `--additional-python-modules` - comma delimited list, entries like `package==version`.
  - `--extra-py-files`, `--extra-jars`, `--extra-files` - S3 paths, comma separated.
  - `--conf` - "Controls Spark config parameters. It is for advanced use cases."
  - `--enable-observability-metrics`, `--enable-job-insights`, `--executor-cores`, `--user-jars-first` also listed.
- Internal arguments never to set: `--debug`, `--mode`, `--JOB_NAME`, `--endpoint` ("Internal to AWS Glue. Do not set."). [S] same page
- Canonical script skeleton (from the official bookmark sample) [S] DG/programming-etl-connect-bookmarks.html:
  - `args = getResolvedOptions(sys.argv, ['JOB_NAME'])`
  - `sc = SparkContext()` / `glueContext = GlueContext(sc)` / `spark = glueContext.spark_session`
  - `job = Job(glueContext)` / `job.init(args['JOB_NAME'], args)` ... `job.commit()`
- Job.init / job.commit: "Always call `job.init` in the beginning of the script and the `job.commit` in the end of the script". "These two functions initialize the bookmark service and update the state change to the service." [S] DG/programming-etl-connect-bookmarks.html
- GlueContext: "Wraps the Apache Spark SparkContext object, and thereby provides mechanisms for interacting with the Apache Spark platform." Constructor `__init__(sparkContext)`. [S] DG/aws-glue-api-crawler-pyspark-extensions-glue-context.html
- JobMode values: `SCRIPT` | `VISUAL` | `NOTEBOOK`; default `SCRIPT` when missing. [S] DG/aws-glue-api-jobs-job.html

## 2. DynamicFrame

- Official definition: "A `DynamicFrame` is similar to a `DataFrame`, except that each record is self-describing, so no schema is required initially." [S] DG/aws-glue-api-crawler-pyspark-extensions-dynamic-frame.html
- Schema on the fly and choice type: "AWS Glue computes a schema on-the-fly when required, and explicitly encodes schema inconsistencies using a choice (or union) type." [S] same page
- Why not just DataFrame: DataFrames "require a schema to be specified before any data is loaded." Also: "for large datasets, an additional pass over the source data might be prohibitively expensive." [S] same page
- Spark fallback behaviour: "Apache Spark often gives up and reports the type as `string` using the original field text." [S] same page
- DynamicRecord: "It is like a row in a Spark `DataFrame`, except that it is self-describing and can be used for data that does not conform to a fixed schema." [S] same page
- Glossary definition: "A distributed table that supports nested data such as structures and arrays. Each record is self-describing, designed for schema flexibility with semi-structured data." [S] DG/components-key-concepts.html
- Interop: "You can use both dynamic frames and Apache Spark DataFrames in your ETL scripts, and convert between them." [S] DG/components-key-concepts.html
- `resolveChoice` signature: `resolveChoice(specs = None, choice = "", database = None, table_name = None, transformation_ctx="", info="", stageThreshold=0, totalThreshold=0, catalog_id = None)`. "You can only use one of the `specs` and `choice` parameters." [S] DynamicFrame page
- resolveChoice actions [S] DynamicFrame page:
  - `cast:type` - "Attempts to cast all values to the specified type. For example: `cast:int`."
  - `make_cols` - "Converts each distinct type to a column with the name `columnName_type`."
  - `make_struct` - "Resolves a potential ambiguity by using a `struct` to represent the data."
  - `project:type` - "Resolves a potential ambiguity by projecting all the data to one of the possible data types."
  - `match_catalog` (with `choice` only) - "Attempts to cast each `ChoiceType` to the corresponding type in the specified Data Catalog table."
- `apply_mapping(mappings, transformation_ctx="", info="", stageThreshold=0, totalThreshold=0)`: "Unspecified fields are omitted from the new `DynamicFrame`." Mapping tuple = "(source column, source type, target column, target type)". [S] DynamicFrame page
- Transform-class form used in generated scripts: `ApplyMapping.apply(frame = ..., mappings = [("col0", "string", "name", "string")], transformation_ctx = "applymapping1")`. [S] DG/programming-etl-connect-bookmarks.html
- `toDF(options)`: "Converts a `DynamicFrame` to an Apache Spark `DataFrame` by converting `DynamicRecords` into `DataFrame` fields." [S] DynamicFrame page
- `fromDF(dataframe, glue_ctx, name)`: "Converts a `DataFrame` to a `DynamicFrame` by converting `DataFrame` fields to `DynamicRecord` fields." [S] DynamicFrame page
- `transformation_ctx` (generic parameter description): "A unique string that is used to identify state information (optional)." [S] DynamicFrame page
- `create_dynamic_frame_from_catalog(database, table_name, redshift_tmp_dir, transformation_ctx = "", push_down_predicate= "", additional_options = {}, catalog_id = None)` - "Returns a `DynamicFrame` that is created using a Data Catalog database and table name." [S] GlueContext page
- `create_dynamic_frame_from_options(connection_type, connection_options={}, format=None, format_options={}, transformation_ctx = "")` - "Returns a `DynamicFrame` created with the specified connection and format." S3 example: `connection_options = {"paths": ["s3://aws-glue-target/temp"]}`. [S] GlueContext page
- `write_dynamic_frame_from_options(frame, connection_type, connection_options={}, format=None, format_options={}, transformation_ctx = "")` - "Writes and returns a `DynamicFrame` using the specified connection and format." S3 example: `connection_options = {"path": "s3://aws-glue-target/temp"}` (note `path` singular for write, `paths` list for read). [S] GlueContext page
- `write_dynamic_frame_from_catalog(frame, database, table_name, redshift_tmp_dir, transformation_ctx = "", additional_options = {}, catalog_id = None)`. [S] GlueContext page
- Dotted call style used in scripts: `glueContext.create_dynamic_frame.from_catalog(database=..., table_name=..., transformation_ctx="datasource0")` and `glueContext.write_dynamic_frame.from_options(frame=..., connection_type="s3", connection_options={"path": ...}, format="json", transformation_ctx="datasink2")`. [S] DG/programming-etl-connect-bookmarks.html
- `push_down_predicate`: "Filters partitions without having to list and read all the files in your dataset." [S] GlueContext page
- S3 write option `partitionKeys`: "Used for Write. An array of column label strings. AWS Glue will partition your data as specified by this configuration." [S] DG/aws-glue-programming-etl-connect-s3-home.html
- S3 formats out of the box: "including CSV, Avro, JSON, Orc and Parquet"; also Hudi, Iceberg and Delta Lake. [S] same S3 page
- `purge_s3_path(s3_path, options={}, transformation_ctx="")` - "Deletes files from the specified Amazon S3 path recursively." `retentionPeriod` default 168 hours (7 days). [S] GlueContext page

## 3. Job bookmarks

- Definition: "AWS Glue tracks data that has already been processed during a previous run of an ETL job by persisting state information from the job run." "This persisted state information is called a job bookmark." [S] DG/monitor-continuations.html
- Composition: "A job bookmark is composed of the states for various elements of jobs, such as sources, transformations, and targets." [S] same
- Supported: "Job bookmarks are implemented for JDBC data sources, the Relationalize transform, and some Amazon Simple Storage Service (Amazon S3) sources." [S] same
- S3 source formats: Glue 0.9 - JSON, CSV, Apache Avro, XML. Glue 1.0 and later - JSON, CSV, Apache Avro, XML, Parquet, ORC. [S] same
- Parameter and exact values (`'--job-bookmark-option': 'job-bookmark-enable'`) [S] DG/aws-glue-programming-etl-glue-arguments.html:
  - `job-bookmark-enable` - "Keep track of previously processed data. When a job runs, process new data since the last checkpoint."
  - `job-bookmark-disable` - "Always process the entire dataset. You are responsible for managing the output from previous job runs."
  - `job-bookmark-pause` - "Process incremental data since the last successful run ... without updating the state of the last bookmark."
- Pause sub-options: `job-bookmark-from <from-value>` and `job-bookmark-to <to-value>` (run IDs). "The suboptions are optional. However, when used, both suboptions must be provided." [S] same
- Console labels are Enable / Disable / Pause; Disable "is the default." [S] DG/monitor-continuations.html
- S3 tracking: "For Amazon S3 input sources, AWS Glue job bookmarks check the last modified time of the objects to verify which objects need to be reprocessed." [S] DG/monitor-continuations.html
- Modified files are reprocessed: "If your input source data has been modified since your last job run, the files are reprocessed when you run the job again." [S] same
- Last modified time, "rather than the file names", is what is checked. [S] DG/glue-troubleshooting-errors.html
- "A timestamp is used to filter the new files." [S] DG/monitor-continuations.html
- JDBC tracking [S] DG/monitor-continuations.html:
  - "For each table, AWS Glue uses one or more columns as bookmark keys to determine new and processed data."
  - "AWS Glue by default uses the primary key as the bookmark key, provided that it is sequentially increasing or decreasing (with no gaps)."
  - "AWS Glue doesn't support using columns with case-sensitive names as job bookmark keys."
- User-defined JDBC keys: options `jobBookmarkKeys` and `jobBookmarkKeysSortOrder`, passed via `additional_options` (from_catalog) or `connection_options` (from_options). Example: `additional_options = {"jobBookmarkKeys":["empno"],"jobBookmarkKeysSortOrder":"asc"}`. [S] DG/programming-etl-connect-bookmarks.html
- "If user-defined bookmarks keys are used, they must each be strictly monotonically increasing or decreasing." Gaps are permitted for user-defined keys. [S] same
- JDBC caveat: "Job bookmarks work for new rows, but not for updated rows." [S] DG/glue-troubleshooting-errors.html
- Role of `transformation_ctx`: "AWS Glue uses `transformation_ctx` to index the key to the bookmark state." [S] DG/programming-etl-connect-bookmarks.html
- Without it: "If you don't pass in the `transformation_ctx` parameter, then job bookmarks are not enabled for a dynamic frame or a table used in the method." [S] same
- Renaming warning: "Changing the source property or renaming the `transformation_ctx` may make the previous bookmark invalid". [S] same
- Role of init/commit: "When a script invokes `job.init`, it retrieves its state and always gets the latest version." "The state elements are saved atomically when `job.commit` is invoked from the user script." [S] DG/monitor-continuations.html
- "Bookmarks won't work without calling them." (job.init and job.commit) [S] DG/programming-etl-connect-bookmarks.html
- Missing `job.commit()`: "the job reprocesses the already processed files along with the new files and creates redundancy in the job's target data store." [S] DG/glue-troubleshooting-errors.html
- Bookmark counters: a run number, an attempt number, and a version number. "The job run number is a monotonically increasing number that is incremented for every successful run." [S] DG/monitor-continuations.html
- Reset: "If you intend to reprocess all the data using the same job, reset the job bookmark." CLI: `aws glue reset-job-bookmark --job-name my-job-name`. API: ResetJobBookmark (`reset_job_bookmark`), optional `RunId`. [S] DG/monitor-continuations.html and DG/aws-glue-api-jobs-runs.html
- Reset scope: "it resets all transformations that are associated with the job regardless of the `transformation_ctx` used." [S] DG/programming-etl-connect-bookmarks.html
- Reset does NOT clean targets: "AWS Glue does not clean the target files because there could be multiple targets and targets are not tracked with job bookmarks." "Only source files are tracked with job bookmarks." [S] DG/monitor-continuations.html
- Rewind: "You can rewind your job bookmarks for your AWS Glue Spark ETL jobs to any previous job run." [S] same
- Per job: "AWS Glue keeps track of job bookmarks by job. If you delete a job, the job bookmark is deleted." [S] same
- Caveat - `maxBand`: "controls the duration in milliseconds after which the `s3` listing is likely to be consistent." "The default is 900000 milliseconds, or 15 minutes." Files in that window "are tracked specially when using `JobBookmarks` to account for Amazon S3 eventual consistency." [S] DG/aws-glue-programming-etl-connect-s3-home.html
- Caveat - `maxFilesInBand`: "If this number is exceeded, extra files are skipped and only processed in the next job run." [S] same
- Caveat - concurrency: "Currently AWS Glue bookmarks don't support concurrent job runs and commits will fail." Fix: "set concurrency to 1 or don't run the job concurrently." Error text contains `VersionMismatchException: Continuation update failed due to version mismatch`. [S] DG/glue-troubleshooting-errors.html
- Caveat - max concurrency: "Setting the maximum number of concurrent runs for the job greater than the default value of 1 can interfere with job bookmarks." [S] same
- Best practice: "Do not change the data source property with the bookmark enabled" (changing S3 path without changing `transformation_ctx` reuses old state and skips files). [S] DG/monitor-continuations.html
- Best practice: large partitions - "the bookmark can run into driver OOM"; use the Glue S3 file lister. [S] same
- Not supported with Lake Formation cell-level filters (job bookmarks and bounded execution listed). [S] DG/add-job.html

## 4. Worker types and DPU

- DPU definition: "A DPU is a relative measure of processing power that consists of 4 vCPUs of compute capacity and 16 GB of memory." [S] DG/add-job.html (same wording in DG/aws-glue-api-jobs-runs.html)
- "A single Data Processing Unit (DPU) is also referred to as a worker." [S] DG/components-key-concepts.html
- G worker table (DPU / vCPU / memory GB / disk GB / free disk GB / executors per node) [S] DG/add-job.html:
  - G.025X - 0.25 / 2 / 4 / 84 / 34 / 1 - "only available for AWS Glue version 3.0 or later streaming jobs"
  - G.1X - 1 / 4 / 16 / 94 / 44 / 1
  - G.2X - 2 / 8 / 32 / 138 / 78 / 1
  - G.4X - 4 / 16 / 64 / 256 / 230 / 1
  - G.8X - 8 / 32 / 128 / 512 / 485 / 1
  - G.12X - 12 / 48 / 192 / 768 / 741 / 1
  - G.16X - 16 / 64 / 256 / 1024 / 996 / 1
- R (memory-optimized) workers, measured in "M-DPU" [S] DG/aws-glue-api-jobs-runs.html: R.1X = 1 M-DPU (4 vCPUs, 32 GB) 94GB disk; R.2X = 2 M-DPU (8 vCPUs, 64 GB) 138GB; R.4X = 4 M-DPU (16 vCPUs, 128 GB) 256GB; R.8X = 8 M-DPU (32 vCPUs, 256 GB) 512GB.
- Z.2X (Ray only): "each worker maps to 2 M-DPU (8vCPUs, 64 GB of memory) with 128 GB disk, and provides up to 8 Ray workers". [S] DG/aws-glue-api-jobs-runs.html
- WorkerType valid API values: `Standard` | `G.1X` | `G.2X` | `G.4X` | `G.8X` | `G.025X` | `Z.2X` | `G.12X` | `G.16X` | `R.1X` | `R.2X` | `R.4X` | `R.8X`. [S] DG/aws-glue-api-jobs-runs.html
- G.1X / G.2X recommendation: "workloads such as data transforms, joins, and queries, to offers a scalable and cost effective way to run most jobs." [S] DG/add-job.html
- Availability: G.4X and G.8X - Glue 3.0 or later Spark ETL jobs, listed Regions only (includes Asia Pacific (Singapore)). G.12X, G.16X, R.1X-R.8X - Glue 4.0 or later, 8 listed Regions (Singapore NOT in that list). [S] DG/add-job.html
- "G.12X and G.16X worker types, as well as all R worker types (R.1X through R.8X), have higher startup latency." [S] DG/add-job.html
- Glue 2.0+: "you cannot specify a Maximum capacity. Instead, you should specify a Worker type and the Number of workers." [S] DG/add-job.html
- Legacy MaxCapacity (Glue 1.0 or earlier, Standard worker): Spark ETL "can allocate from 2 to 100 DPUs. The default is 10 DPUs." Python shell: "either 0.0625 or 1 DPU. The default is 0.0625 DPU." [S] DG/aws-glue-api-jobs-runs.html
- Glue versions table (version - Spark - Python) [S] DG/add-job.html: 6.0 - Spark 4.1.1 - Python 3.13; 5.1 - Spark 3.5.6 - Python 3.11; 5.0 - Spark 3.5.4 - Python 3.11; 4.0 - Spark 3.3.0 - Python 3.10; 3.0 - Spark 3.1.1 - Python 3.7.
- Latest documented version and default: "Jobs that are created without specifying a AWS Glue version default to AWS Glue 6.0." Setting version to `auto` turns on automatic version upgrades. [S] DG/add-job.html
- Auto scaling: "Auto Scaling is available for your AWS Glue ETL, interactive sessions, and streaming jobs with AWS Glue version 3.0 or later." [S] DG/auto-scaling.html
- Auto scaling behaviour: "AWS Glue automatically adds and removes workers from the cluster depending on the parallelism at each stage or microbatch of the job run." [S] same
- Auto scaling config: `"--enable-auto-scaling": "true"`; `NumberOfWorkers` then "represents Maximum number of workers". Supported worker types: G.1X, G.2X, G.4X, G.8X, G.12X, G.16X, R.1X-R.8X, G.025X (streaming only). "Standard DPUs are not supported for Auto Scaling." [S] same
- Flex: "The flexible execution class is appropriate for non-urgent jobs such as pre-production jobs, testing, and one-time data loads." [S] DG/add-job.html
- Flex scope: "Flexible job runs are supported for jobs using AWS Glue version 3.0 or later and `G.1X` or `G.2X` worker types." New worker types (G.12X, G.16X, R.*) do not support Flex. [S] DG/add-job.html
- API field: `ExecutionClass` valid values `FLEX` | `STANDARD`; only `glueetl` command on Glue 3.0+ may set FLEX. [S] DG/aws-glue-api-jobs-runs.html
- Flex billing: "The bill is the sum of (`Number of DPUs per worker` * `time each worker ran`)." [S] DG/add-job.html
- Job timeout: "The maximum is 7 days or 10,080 minutes." Default when blank: "2,880 minutes for Glue version 4.0 and earlier, or 480 minutes for Glue version 5.0 and later." [S] DG/add-job.html
- Number of retries: "from 0 to 10". Maximum concurrency: "The default is 1. An error is returned when this threshold is reached." [S] DG/add-job.html
- Job run queuing: when enabled, "job runs wait in a queue and start automatically when resources become available, instead of failing immediately." [S] DG/add-job.html

## 5. Triggers

- Definition: "When fired, a trigger can start specified jobs and crawlers. A trigger fires on demand, based on a schedule, or based on a combination of events." [S] DG/about-triggers.html
- The concepts page says "There are three types of triggers": Scheduled, Conditional, On-demand. [S] DG/about-triggers.html
- The API has four Type values: `SCHEDULED` | `CONDITIONAL` | `ON_DEMAND` | `EVENT`. [S] DG/aws-glue-api-jobs-trigger.html
- Scheduled: "A time-based trigger based on `cron`." [S] DG/about-triggers.html
- Conditional: "A trigger that fires when a previous job or crawler or multiple jobs or crawlers satisfy a list of conditions." [S] same
- On-demand: "A trigger that fires when you activate it. On-demand triggers never enter the `ACTIVATED` or `DEACTIVATED` state. They always remain in the `CREATED` state." [S] same
- EventBridge event (as workflow start trigger): "The workflow is started upon the occurrence of a single Amazon EventBridge event or a batch of Amazon EventBridge events." "Any EventBridge event type can start a workflow." [S] DG/workflows_overview.html
- Conditional logic: "You can configure the trigger to fire when any or all of the watched events occur." API: Predicate `Logical` valid values `AND` | `ANY` (note: API says AND, not ALL); Condition `LogicalOperator` valid value `EQUALS`; up to 500 conditions. [S] DG/about-triggers.html and DG/aws-glue-api-jobs-trigger.html
- Watched job states: `SUCCEEDED`, `STOPPED`, `FAILED`, `TIMEOUT`. Watched crawler states: `SUCCEEDED`, `FAILED`, `CANCELLED`. "Currently, the only job states that a trigger can listen for are `SUCCEEDED`, `STOPPED`, `FAILED`, and `TIMEOUT`." [S] both pages
- Example from docs: trigger T1 starts J3 when both J1 and J2 succeed; T2 starts J4 if either J1 or J2 fails. [S] DG/about-triggers.html
- Dependency rule: "Dependent jobs or crawlers are only started if the job or crawler that completes was started by a trigger." Chains "must be descendants of a single scheduled or on-demand trigger." [S] DG/about-triggers.html
- Trigger states (concepts page): "A trigger is either `CREATED`, `ACTIVATED`, or `DEACTIVATED`. There are also transitional states, such as `ACTIVATING`." Full API list: `CREATING` | `CREATED` | `ACTIVATING` | `ACTIVATED` | `DEACTIVATING` | `DEACTIVATED` | `DELETING` | `UPDATING`. [S] both pages
- `StartOnCreation`: "Set to `true` to start `SCHEDULED` and `CONDITIONAL` triggers when created. True is not supported for `ON_DEMAND` triggers." [S] API page
- Crawler limit: "Only two crawlers can be activated by a single trigger." [S] DG/about-triggers.html
- Triggers pass parameters: "A trigger can pass parameters to the jobs that it starts." A key matching a non-overridable argument is ignored. [S] same
- Cron format: `cron(Minutes Hours Day-of-month Month Day-of-week Year)` - "Cron expressions have six required fields, which are separated by white space." [S] DG/monitor-data-warehouse-schedule.html
- UTC and precision: "You specify time in Coordinated Universal Time (UTC), and the minimum precision for a schedule is 5 minutes." [S] same
- Limits: "Cron expressions that lead to rates faster than 5 minutes are not supported." And you cannot specify Day-of-month and Day-of-week together - use `?` in one. [S] same
- Field ranges: Minutes 0-59; Hours 0-23; Day-of-month 1-31; Month 1-12 or JAN-DEC; Day-of-week 1-7 or SUN-SAT; Year 1970-2199. [S] same
- Examples: `cron(15 12 * * ? *)` = every day 12:15 UTC; `0 18 ? * MON-FRI *` = 6:00 pm UTC Monday to Friday; `0/15 * * * ? *` = every 15 minutes. [S] same
- Event batching: "you must specify the batch size (number of events), and can optionally specify a batch window (number of seconds)." "The default and maximum batch window is 900 seconds (15 minutes)." [S] DG/workflows_overview.html
- "The batch condition that is met first starts the workflow. The batch window starts when the first event arrives." Batch size defaults to 1 if no batch conditions. [S] same
- API ranges: `BatchSize` required, 1 to 100; `BatchWindow` 1 to 900 seconds. [S] DG/aws-glue-api-jobs-trigger.html

## 6. Workflows

- Definition: "you can use workflows to create and visualize complex extract, transform, and load (ETL) activities involving multiple crawlers, jobs, and triggers." [S] DG/workflows_overview.html
- "Each workflow manages the execution and monitoring of all its jobs and crawlers." [S] same
- Contents: "A workflow contains jobs, crawlers, and triggers." [S] DG/creating_running_workflows.html
- Start trigger rule: "each workflow has a start trigger. There are three types of start triggers": Schedule, On demand, EventBridge event. [S] DG/workflows_overview.html
- Build order: "You begin with a start trigger ... and complete the graph by adding event (conditional) triggers." [S] DG/creating_running_workflows.html
- Limit: "Limit the total number of jobs, crawlers, and triggers within a workflow to 100 or less." Over 100 "you might get errors when trying to resume or stop workflow runs." [S] both workflow pages
- Concurrency: "you can specify the maximum number of concurrent workflow runs when you create the workflow." "AWS Glue does not retry workflow runs that fail due to exceeded concurrency limits." [S] DG/workflows_overview.html
- Failed event runs: "that event or batch of events is no longer considered for starting a workflow run." [S] same
- Run properties: "These properties, which are name/value pairs, are available to all the jobs in the workflow." [S] same
- Run property scope: "When a job modifies a run property, the new value exists only for the workflow run. The default run properties aren't affected." [S] DG/workflow-run-properties-code.html
- Code: `args = getResolvedOptions(sys.argv, ['JOB_NAME','WORKFLOW_NAME', 'WORKFLOW_RUN_ID'])`; `glue_client.get_workflow_run_properties(Name=workflow_name, RunId=workflow_run_id)["RunProperties"]`; `glue_client.put_workflow_run_properties(Name=..., RunId=..., RunProperties=...)`. "If your AWS Glue job is not part of a workflow, these properties will not be set." [S] same
- Views: "The static view indicates the design of the workflow. The dynamic view is a runtime view that includes the latest run information". [S] DG/workflows_overview.html
- Docs preference: "Workflows are preferred for creating complex multi-job ETL operations." [S] DG/trigger-job.html
- Tip: "It's best to specify run-on-demand crawlers for workflows." [S] DG/creating_running_workflows.html
- Can also be created from a blueprint. [S] DG/workflows_overview.html

## 7. Monitoring and failure

- JobRunState valid values: `STARTING` | `RUNNING` | `STOPPING` | `STOPPED` | `SUCCEEDED` | `FAILED` | `TIMEOUT` | `ERROR` | `WAITING` | `EXPIRED`. [S] DG/aws-glue-api-jobs-runs.html
- WAITING is tied to job run queuing: "when a job run is in a WAITING state as a result of job run queuing, the field has the reason" (`StateDetail`). [S] same
- TIMEOUT: timeout "is the maximum time that a job run can consume resources before it is terminated and enters `TIMEOUT` status." [S] same
- EventBridge terminal events: "Events for `\"detail-type\":\"Glue Job State Change\"` are generated for `SUCCEEDED`, `FAILED`, `TIMEOUT`, and `STOPPED`." [S] DG/automating-awsglue-with-cloudwatch-events.html
- Delay events: `"detail-type":"Glue Job Run Status"` generated for `RUNNING`, `STARTING`, and `STOPPING` runs "when they exceed the job delay notification threshold." Requires the delay threshold property (`NotificationProperty.NotifyDelayAfter`, minutes). "Only one event is generated per job run status". [S] same page and DG/aws-glue-api-jobs-runs.html
- Crawler events: `"Glue Crawler State Change"` for `Started`, `Succeeded`, and `Failed`. [S] same
- Catalog events: `"Glue Data Catalog Database State Change"` and `"Glue Data Catalog Table State Change"`; "Events are emitted on a best effort basis." [S] same
- Event source field is `"source":"aws.glue"`. [S] same (sample event)
- Documented uses: "Activating a Lambda function when an ETL job succeeds" and "Notifying an Amazon SNS topic when an ETL job fails". [S] same
- Retries: `MaxRetries` = "The maximum number of times to retry this job after a JobRun fails." Console range 0 to 10. [S] DG/aws-glue-api-jobs-job.html and DG/add-job.html
- Timeouts are not retried: "Jobs that reach the timeout limit are not restarted." [S] DG/add-job.html
- `Attempt` field on a JobRun = "The number of the attempt to run this job." [S] DG/aws-glue-api-jobs-runs.html
- Logs: Continuous logging - "If this option is not enabled, logs are available only after the job completes." [S] DG/add-job.html
- Job metrics: "Turn on or turn off the creation of Amazon CloudWatch metrics when this job runs." Observability metrics and Spark UI are separate switches. [S] DG/add-job.html
- Python shell log groups: `/aws-glue/python-jobs/output` and `/aws-glue/python-jobs/error`. Default secure log group name for jobs: `/aws-glue/jobs/`. [S] DG/add-job-python.html and DG/aws-glue-api-jobs-runs.html
- Run history retention - the page contradicts itself: intro says "Job run history is accessible for 90 days", GetJobRun says "accessible for 365 days". [S] DG/aws-glue-api-jobs-runs.html. Do not state a number without re-checking.
- Stop runs: `BatchStopJobRun` takes 1 to 25 `JobRunIds`. [S] same
- Billing guard: "Jobs are billed based on execution time. To avoid unexpected charges, configure timeout values appropriate for the expected execution time of your job." [S] DG/add-job.html

## 8. Pricing

Source: https://aws.amazon.com/glue/pricing/ fetched 2026-11-29. IMPORTANT: the fetched page text did NOT name a Region for its figures. It only says "Pricing can vary by AWS Region". The rate-table widget (Region selector) did not render in the fetch; all dollar figures below come from the page's worked examples, not from a Region-specific rate table.

- Spark ETL example rate: "The price of 1 DPU-hour is $0.44." Example: "AWS will bill you 6 DPU * 0.25 hour * $0.44, or $0.66." [S] - Region not stated on the fetched page.
- Flex example rate: "you can use Flex, for which you will be charged 6 DPUs * 1/3 hour * $0.29, which equals $0.58." [S] - Region not stated.
- Granularity: "AWS bills for jobs and AWS Glue Interactive Sessions in increments of 1 second, rounded up to the nearest second." [S]
- Minimum: "Jobs that use AWS Glue versions 2.0 and later have a 1-minute minimum." [S]
- Python shell: 1-minute minimum; can use "either 1 DPU or 0.0625 DPU". No separate dollar rate seen. [S]
- Interactive sessions: example uses $0.44 per DPU-hour; "1-minute minimum billing duration for each provisioned Interactive Session." Development endpoints: 10-minute minimum. [S]
- Crawlers: "AWS Glue Crawlers are billed at $0.44 per DPU-hour". No crawler minimum duration seen on the fetched text. [S]
- Data Catalog: first million objects stored and first million requests per month are free; $1.00 per 100,000 objects over one million per month; $1.00 per million requests above the free tier (from the worked example). [S]
- Catalog table optimization and statistics: "$0.44 per DPU-hour ... billed per second with a 1-minute minimum." [S]
- Data Quality: no standalone rate; examples use $0.44 per DPU-hour (or $0.29 Flex). "You will require a minimum of 2 DPUs with a 1 minute minimum billing duration." Anomaly detection: 1 DPU per statistic. [S]
- No free cost when idle: "you are not charged for startup or shutdown time." [S] DG/components-key-concepts.html
- CONFLICT TO RESOLVE: a web search summary of third-party blogs claims Glue 6.0 has lower rates ($0.308 standard, $0.203 Flex, "30% lower") than Glue 3.0-5.1 ($0.44 / $0.29). [R] - not present anywhere in the AWS pricing page text I fetched, which mentions no version-specific rates. Since new jobs default to Glue 6.0, check the live pricing page in a browser before quoting any rate.

## Could not verify

- Pricing Region: the fetched pricing page did not show which Region $0.44 / $0.29 apply to (commonly cited as US East (N. Virginia) - from memory, unverified). No Singapore (ap-southeast-1) rate was readable. No per-worker-type or M-DPU (R worker) rate was readable.
- Glue 6.0 version-specific pricing ($0.308 / $0.203): reported by third-party blogs only; AWS page as fetched shows only $0.44 / $0.29.
- DG/job-run-statuses.html (per-status descriptions) - URL now redirects to the guide home; page not readable. Only the state list from the API page is verified; meanings of ERROR vs FAILED and EXPIRED are NOT verified.
- DG/aws-glue-api-crawler-pyspark-extensions-job.html (Job class reference: `init`, `commit`, `is_initialized` signatures) - URL redirects to guide home; not readable. `job.init(args['JOB_NAME'], args)` and `job.commit()` are verified only via the bookmark sample script.
- Minimum number of workers for a Spark job (commonly 2) - not stated on the pages read; from memory, unverified. Only the legacy "2 to 100 DPUs, default 10" MaxCapacity wording is verified.
- Default number of workers in the console - not stated on pages read.
- Ray job status (preview / availability / end of support) - the pricing page labels Ray "(preview)" per the fetch summary; no end-of-support notice seen on DG/how-it-works-engines.html. Treat Ray status as unverified.
- R worker disk "free space" and executors table - only G types have the detailed table; R figures come from the API page.
- Run history retention: 90 vs 365 days conflict on the same page (see section 7).
- `boundedFiles` / `boundedSize` (bounded execution) options - not on the S3 connection page read; not verified.
- Console wording for conditional triggers ("ANY"/"ALL" labels) - DG/trigger-job.html is only an index page; the console page DG/console-triggers.html was not read. API value is `AND` | `ANY`.
- Last 13,592 characters of the DynamicFrame page were not read (page truncated at 100,000 chars).

## Citation appendix (pages actually read on 2026-11-29)

1. Using job parameters in AWS Glue jobs - https://docs.aws.amazon.com/glue/latest/dg/aws-glue-programming-etl-glue-arguments.html
2. Configuring job properties for Spark jobs in AWS Glue - https://docs.aws.amazon.com/glue/latest/dg/add-job.html
3. Tracking processed data using job bookmarks - https://docs.aws.amazon.com/glue/latest/dg/monitor-continuations.html
4. Using job bookmarks - https://docs.aws.amazon.com/glue/latest/dg/programming-etl-connect-bookmarks.html
5. DynamicFrame class - https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-crawler-pyspark-extensions-dynamic-frame.html (first 100,000 chars)
6. GlueContext class - https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-crawler-pyspark-extensions-glue-context.html
7. Accessing parameters using getResolvedOptions - https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-crawler-pyspark-extensions-get-resolved-options.html
8. AWS Glue triggers - https://docs.aws.amazon.com/glue/latest/dg/about-triggers.html
9. Starting jobs and crawlers using triggers - https://docs.aws.amazon.com/glue/latest/dg/trigger-job.html
10. Triggers (API) - https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-jobs-trigger.html
11. Time-based schedules for jobs and crawlers - https://docs.aws.amazon.com/glue/latest/dg/monitor-data-warehouse-schedule.html
12. Overview of workflows in AWS Glue - https://docs.aws.amazon.com/glue/latest/dg/workflows_overview.html
13. Creating and building out a workflow manually in AWS Glue - https://docs.aws.amazon.com/glue/latest/dg/creating_running_workflows.html
14. Getting and setting workflow run properties in AWS Glue - https://docs.aws.amazon.com/glue/latest/dg/workflow-run-properties-code.html
15. Job runs (API) - https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-jobs-runs.html
16. Jobs (API) - https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-jobs-job.html
17. Automating AWS Glue with EventBridge - https://docs.aws.amazon.com/glue/latest/dg/automating-awsglue-with-cloudwatch-events.html
18. Using auto scaling for AWS Glue - https://docs.aws.amazon.com/glue/latest/dg/auto-scaling.html
19. Amazon S3 connections - https://docs.aws.amazon.com/glue/latest/dg/aws-glue-programming-etl-connect-s3-home.html
20. Troubleshooting Glue common setup errors - https://docs.aws.amazon.com/glue/latest/dg/glue-troubleshooting-errors.html
21. AWS Glue concepts - https://docs.aws.amazon.com/glue/latest/dg/components-key-concepts.html
22. AWS Glue: How it works - https://docs.aws.amazon.com/glue/latest/dg/how-it-works.html
23. AWS Glue for Spark and AWS Glue for Ray - https://docs.aws.amazon.com/glue/latest/dg/how-it-works-engines.html
24. Configuring job properties for Python shell jobs in AWS Glue - https://docs.aws.amazon.com/glue/latest/dg/add-job-python.html
25. AWS Glue pricing - https://aws.amazon.com/glue/pricing/ (text read via fetch summary; Region selector / rate table not rendered)

Failed to load (redirected to guide home): https://docs.aws.amazon.com/glue/latest/dg/job-run-statuses.html and https://docs.aws.amazon.com/glue/latest/dg/aws-glue-api-crawler-pyspark-extensions-job.html
