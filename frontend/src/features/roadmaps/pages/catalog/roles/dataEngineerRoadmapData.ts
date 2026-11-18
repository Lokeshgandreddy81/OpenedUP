export type DataEngineerRoadmapStatus = "personal" | "alternative" | "optional";

export interface DataEngineerRoadmapNode {
  id: string;
  title: string;
  status?: DataEngineerRoadmapStatus;
  roadmapId?: string;
  projectIdea?: boolean;
}

export interface DataEngineerRoadmapGroup {
  id: string;
  parent?: DataEngineerRoadmapNode;
  items: DataEngineerRoadmapNode[];
}

export interface DataEngineerRoadmapStage {
  id: string;
  node: DataEngineerRoadmapNode;
  left?: DataEngineerRoadmapGroup[];
  right?: DataEngineerRoadmapGroup[];
  noteAfter?: string;
  projectIdea?: string;
}

export interface DataEngineerRoadmapSection {
  id: string;
  title?: string;
  stages: DataEngineerRoadmapStage[];
}

export interface DataEngineerRoadmapLink {
  label: string;
  roadmapId: string;
}

export const DATA_ENGINEER_MARKERS: Array<{
  status: DataEngineerRoadmapStatus;
  label: string;
}> = [
  { status: "personal", label: "Recommended" },
  { status: "alternative", label: "Alternative" },
  { status: "optional", label: "Flexible order" },
];

export const DATA_ENGINEER_RELATED_ROADMAPS: DataEngineerRoadmapLink[] = [
  { label: "Python", roadmapId: "skill-python" },
  { label: "SQL", roadmapId: "skill-sql" },
  { label: "PostgreSQL", roadmapId: "postgresql" },
  { label: "Linux", roadmapId: "skill-linux" },
  { label: "Git & GitHub", roadmapId: "skill-git-github" },
  { label: "Docker", roadmapId: "skill-docker" },
  { label: "AWS", roadmapId: "best-practice-aws" },
];

export const DATA_ENGINEER_CONTINUE_LEARNING: DataEngineerRoadmapLink[] = [
  { label: "Data Analyst", roadmapId: "data-analyst" },
  { label: "BI Analyst", roadmapId: "bi-analyst" },
  { label: "Machine Learning", roadmapId: "machine-learning" },
  { label: "System Design", roadmapId: "skill-system-design" },
];

const slug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const n = (
  title: string,
  status?: DataEngineerRoadmapStatus,
  roadmapId?: string,
  projectIdea?: boolean
): DataEngineerRoadmapNode => ({ id: slug(title), title, status, roadmapId, projectIdea });

const g = (
  items: DataEngineerRoadmapNode[],
  parent?: DataEngineerRoadmapNode
): DataEngineerRoadmapGroup => ({
  id: slug(parent?.title ?? items[0]?.title ?? "group"),
  parent,
  items,
});

const stage = (
  title: string,
  options: Omit<DataEngineerRoadmapStage, "id" | "node"> & {
    status?: DataEngineerRoadmapStatus;
    roadmapId?: string;
  } = {}
): DataEngineerRoadmapStage => {
  const { status, roadmapId, ...rest } = options;
  return { id: slug(title), node: n(title, status, roadmapId), ...rest };
};

const FOUNDATIONS: DataEngineerRoadmapSection = {
  id: "foundations",
  title: "Foundations",
  stages: [
    stage("Computer Science & the Command Line", {
      status: "personal",
      roadmapId: "skill-linux",
      left: [
        g(
          [
            n("Files, Processes & Permissions", "personal"),
            n("Shell Navigation & Pipelines", "personal"),
            n("Networking Basics"),
          ],
          n("Linux")
        ),
      ],
      right: [
        g(
          [n("Git Basics", "personal"), n("Branches & Pull Requests"), n("Containers with Docker")],
          n("Developer Tools")
        ),
      ],
    }),
    stage("Choose a Programming Language", {
      status: "personal",
      roadmapId: "skill-python",
      left: [
        g(
          [
            n("Python Syntax & Data Structures", "personal"),
            n("Functions, Modules & Packages", "personal"),
            n("Exceptions & Logging"),
            n("Virtual Environments"),
          ],
          n("Python")
        ),
      ],
      right: [
        g(
          [
            n("Java or Scala", "alternative"),
            n("Type Hints & Testing"),
            n("Working with APIs and Files"),
          ],
          n("Other Options")
        ),
      ],
      projectIdea:
        "Build a small command-line tool that reads, validates, and summarizes a dataset",
    }),
    stage("SQL & Relational Databases", {
      status: "personal",
      roadmapId: "skill-sql",
      left: [
        g(
          [
            n("SELECT, JOIN & Aggregations", "personal"),
            n("CTEs & Window Functions", "personal"),
            n("Indexes & Query Plans", "personal"),
          ],
          n("SQL")
        ),
      ],
      right: [
        g(
          [
            n("Tables, Keys & Constraints", "personal"),
            n("Transactions & Isolation"),
            n("PostgreSQL", "personal", "postgresql"),
          ],
          n("Database Essentials")
        ),
      ],
      projectIdea: "Checkpoint — model a relational dataset and answer questions with tested SQL",
    }),
  ],
};

const DATA_SYSTEMS: DataEngineerRoadmapSection = {
  id: "data-systems",
  title: "Storage & Data Modeling",
  stages: [
    stage("Data Modeling", {
      status: "personal",
      left: [
        g(
          [
            n("Conceptual, Logical & Physical Models", "personal"),
            n("Normalization & Relationships"),
            n("Dimensional Modeling", "personal"),
          ],
          n("Model the Data")
        ),
      ],
      right: [
        g(
          [
            n("Fact and Dimension Tables", "personal"),
            n("Star and Snowflake Schemas"),
            n("Slowly Changing Dimensions"),
          ],
          n("Analytics Models")
        ),
      ],
    }),
    stage("Warehouses, Lakes & Lakehouses", {
      status: "personal",
      left: [
        g(
          [
            n("OLTP vs OLAP", "personal"),
            n("Columnar Storage & Partitioning", "personal"),
            n("Warehouse Design", "personal"),
          ],
          n("Warehouses")
        ),
      ],
      right: [
        g(
          [
            n("Object Storage: S3 / GCS / Azure", "personal"),
            n("Parquet, Avro & JSON", "personal"),
            n("Lakehouse Table Formats"),
          ],
          n("Lakes & Formats")
        ),
      ],
      noteAfter:
        "Understand how access patterns, file formats, partitions, and cost shape storage choices.",
    }),
    stage("Data Ingestion & Integration", {
      status: "personal",
      left: [
        g(
          [
            n("Batch Loads", "personal"),
            n("APIs, Files & Databases", "personal"),
            n("Change Data Capture"),
          ],
          n("Sources & Ingestion")
        ),
      ],
      right: [
        g(
          [
            n("Full vs Incremental Loads", "personal"),
            n("Idempotency & Deduplication", "personal"),
            n("Schema Evolution"),
          ],
          n("Reliable Ingestion")
        ),
      ],
      projectIdea:
        "Checkpoint — ingest a public API and database export into a partitioned data lake",
    }),
  ],
};

const PROCESSING: DataEngineerRoadmapSection = {
  id: "processing",
  title: "Batch & Streaming Processing",
  stages: [
    stage("Transformations & Pipeline Design", {
      status: "personal",
      left: [
        g(
          [
            n("Extract, Transform, Load / ELT", "personal"),
            n("Reusable Pipeline Components", "personal"),
            n("Data Contracts"),
          ],
          n("Pipeline Patterns")
        ),
      ],
      right: [
        g(
          [
            n("Structured Streaming Concepts", "personal"),
            n("Event Time & Late Data"),
            n("Exactly-Once Trade-offs"),
          ],
          n("Processing Semantics")
        ),
      ],
    }),
    stage("Distributed Processing with Apache Spark", {
      status: "personal",
      left: [
        g(
          [
            n("DataFrames & Spark SQL", "personal"),
            n("Partitions, Shuffles & Joins", "personal"),
            n("Catalyst Plans & Optimization"),
          ],
          n("Spark")
        ),
      ],
      right: [
        g(
          [
            n("Memory & Cluster Tuning"),
            n("Structured Streaming", "personal"),
            n("Managed Spark Platforms", "alternative"),
          ],
          n("Scale the Work")
        ),
      ],
      projectIdea:
        "Build a Spark job that transforms a large public dataset and writes query-ready Parquet",
    }),
    stage("Streaming & Event Platforms", {
      status: "personal",
      left: [
        g(
          [
            n("Topics, Partitions & Consumer Groups", "personal"),
            n("Offsets, Retention & Replay"),
            n("Schema Registry & Compatibility"),
          ],
          n("Kafka or Compatible Broker")
        ),
      ],
      right: [
        g(
          [
            n("Event-Driven Design", "personal"),
            n("Stream/Table Joins"),
            n("Flink or Spark Streaming", "alternative"),
          ],
          n("Stream Processing")
        ),
      ],
    }),
  ],
};

const ORCHESTRATION: DataEngineerRoadmapSection = {
  id: "orchestration",
  title: "Orchestration, Transformation & Quality",
  stages: [
    stage("Workflow Orchestration", {
      status: "personal",
      left: [
        g(
          [
            n("DAGs, Dependencies & Scheduling", "personal"),
            n("Retries, Timeouts & Backfills", "personal"),
            n("Sensors & Data-Aware Runs"),
          ],
          n("Airflow or Similar Orchestrator")
        ),
      ],
      right: [
        g(
          [
            n("Asset-Based Orchestration", "alternative"),
            n("Local Development & Deployment", "personal"),
            n("Secrets and Connections"),
          ],
          n("Operate Workflows")
        ),
      ],
      projectIdea: "Checkpoint — schedule a daily, retry-safe pipeline with a backfill path",
    }),
    stage("Analytics Engineering with dbt", {
      status: "personal",
      left: [
        g(
          [
            n("Models, Sources & Seeds", "personal"),
            n("Incremental Models & Snapshots"),
            n("Jinja Macros"),
          ],
          n("dbt")
        ),
      ],
      right: [
        g(
          [
            n("Tests & Documentation", "personal"),
            n("Lineage & Model Contracts"),
            n("Reviewable Transformations"),
          ],
          n("Maintainable Analytics")
        ),
      ],
    }),
    stage("Data Quality & Observability", {
      status: "personal",
      left: [
        g(
          [
            n("Schema and Freshness Checks", "personal"),
            n("Null, Uniqueness & Referential Tests"),
            n("Anomaly Detection"),
          ],
          n("Quality")
        ),
      ],
      right: [
        g(
          [
            n("Logs, Metrics & Alerts", "personal"),
            n("Lineage & Impact Analysis"),
            n("SLAs and Incident Response"),
          ],
          n("Observability")
        ),
      ],
    }),
  ],
};

const CLOUD_AND_PRACTICE: DataEngineerRoadmapSection = {
  id: "cloud-and-practice",
  title: "Cloud, Governance & Production Practice",
  stages: [
    stage("Cloud Data Platforms", {
      status: "personal",
      left: [
        g(
          [
            n("Managed Storage & Warehouses", "personal"),
            n("Identity & Access Management", "personal"),
            n("Networking and Private Access"),
          ],
          n("Cloud Fundamentals")
        ),
      ],
      right: [
        g(
          [
            n("Cost Controls & Resource Sizing", "personal"),
            n("Infrastructure as Code"),
            n("Secrets and Encryption"),
          ],
          n("Operate Securely")
        ),
      ],
      roadmapId: "best-practice-aws",
    }),
    stage("Security, Privacy & Governance", {
      status: "personal",
      left: [
        g(
          [
            n("Least-Privilege Access", "personal"),
            n("PII Classification & Masking", "personal"),
            n("Retention & Deletion Policies"),
          ],
          n("Data Protection")
        ),
      ],
      right: [
        g(
          [
            n("Catalogs and Metadata", "personal"),
            n("Ownership & Stewardship"),
            n("Auditability and Compliance"),
          ],
          n("Governance")
        ),
      ],
    }),
    stage("Capstone — Production Data Platform", {
      status: "personal",
      left: [
        g(
          [
            n("Ingest batch and event data", "personal"),
            n("Store raw and curated layers", "personal"),
            n("Publish tested analytics models", "personal"),
          ],
          n("Build")
        ),
      ],
      right: [
        g(
          [
            n("Schedule and monitor workflows", "personal"),
            n("Document lineage and recovery", "personal"),
            n("Present cost, quality and freshness"),
          ],
          n("Operate & Explain")
        ),
      ],
      projectIdea:
        "Deliver an end-to-end platform with a clear README, architecture diagram, tests, and recovery notes",
    }),
  ],
};

export const DATA_ENGINEER_SECTIONS: DataEngineerRoadmapSection[] = [
  FOUNDATIONS,
  DATA_SYSTEMS,
  PROCESSING,
  ORCHESTRATION,
  CLOUD_AND_PRACTICE,
];
