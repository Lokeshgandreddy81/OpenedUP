import type { ComputedRow } from "@charan-interiors/contracts";

interface CurriculumItem {
  title: string;
  summary: string;
  keyTopics: string[];
}

const CURATED_ROADMAPS: Record<string, CurriculumItem[]> = {
  frontend: [
    {
      title: "Internet & Web Fundamentals",
      summary:
        "Understand how the web works: DNS, HTTP/HTTPS, browser rendering pipeline, client-server model, and web hosting.",
      keyTopics: [
        "How Browsers Work",
        "DNS & Domain Names",
        "HTTP/1.1 vs HTTP/2 & HTTP/3",
        "Hosting & SSL/TLS",
      ],
    },
    {
      title: "HTML5 Semantic Structure & Accessibility",
      summary:
        "Build accessible, semantic markup with modern HTML elements, form validation, SEO meta tags, and WCAG accessibility standards.",
      keyTopics: [
        "Semantic Elements",
        "Forms & Input Types",
        "WCAG & ARIA Roles",
        "SEO Best Practices",
      ],
    },
    {
      title: "CSS3 Layouts, Grid & Modern Styling",
      summary:
        "Master responsive styling, CSS Box Model, Flexbox, CSS Grid, media queries, CSS variables, and modern animation techniques.",
      keyTopics: [
        "Flexbox Architecture",
        "CSS Grid Systems",
        "Responsive Breakpoints",
        "Custom Properties (CSS Variables)",
        "Transitions & Keyframe Animations",
      ],
    },
    {
      title: "JavaScript Essentials & ES6+ Features",
      summary:
        "Deep dive into core JavaScript language mechanisms: scoping, closures, prototypes, event delegation, and modern ESNext features.",
      keyTopics: [
        "Closures & Lexical Scope",
        "Prototypes & Inheritance",
        "Destructuring & Spread",
        "Modules (ESM vs CJS)",
        "Event Delegation",
      ],
    },
    {
      title: "Asynchronous JavaScript & Web APIs",
      summary:
        "Harness asynchronous control flows: Promises, async/await, Fetch API, DOM manipulation, Storage APIs, and Event Loop internals.",
      keyTopics: [
        "Promises & Async/Await",
        "Event Loop & Microtasks",
        "Fetch API & Error Handling",
        "Local/Session Storage & IndexedDB",
      ],
    },
    {
      title: "Package Managers & Modern Build Tooling",
      summary:
        "Configure modern frontend toolchains: npm/pnpm/yarn, Vite, ESBuild, Rollup, TypeScript compiler, and code quality linters.",
      keyTopics: [
        "npm & Lockfiles",
        "Vite & Hot Module Replacement",
        "TypeScript in Frontend",
        "ESLint & Prettier",
      ],
    },
    {
      title: "React Component Architecture & Hooks",
      summary:
        "Build component-driven user interfaces using functional components, props, state, custom hooks, and React reconciliation.",
      keyTopics: [
        "Components & JSX",
        "useState & useEffect",
        "Custom Hooks",
        "Reconciliation & Virtual DOM",
        "Context API",
      ],
    },
    {
      title: "State Management & Server Cache",
      summary:
        "Scale application state across local and global stores: client state with Zustand/Redux and server cache with TanStack Query.",
      keyTopics: [
        "Zustand & Lightweight State",
        "Redux Toolkit Patterns",
        "TanStack React Query",
        "Optimistic UI Updates",
      ],
    },
    {
      title: "Modern Frameworks & SSR/SSG",
      summary:
        "Explore full-stack React meta-frameworks with server-side rendering, static generation, server components, and edge routing.",
      keyTopics: [
        "Next.js App Router",
        "Server Components vs Client Components",
        "Static Site Generation (SSG)",
        "Incremental Static Regeneration",
      ],
    },
    {
      title: "Frontend Testing, Performance & Security",
      summary:
        "Ensure production reliability: unit tests with Vitest, component tests with Testing Library, E2E with Playwright, and Core Web Vitals.",
      keyTopics: [
        "Vitest & Jest Dom",
        "Testing Library Philosophy",
        "Playwright E2E Tests",
        "Core Web Vitals & Lighthouse",
        "CORS, XSS & CSP Defense",
      ],
    },
  ],

  backend: [
    {
      title: "Operating Systems, Linux & Sockets",
      summary:
        "Understand operating system fundamentals: processes, threads, POSIX syscalls, memory management, and socket networking.",
      keyTopics: [
        "Linux Shell & Permissions",
        "Processes vs Threads",
        "TCP/IP & UDP Protocols",
        "File Systems & Streams",
      ],
    },
    {
      title: "Backend Runtime & Language Mastery",
      summary:
        "Master a robust backend runtime (Node.js/TypeScript, Go, Python, or Java) including concurrency, garbage collection, and event handling.",
      keyTopics: [
        "Event-Driven I/O",
        "Concurrency & Worker Threads",
        "Package Ecosystem",
        "Type Safety & Interfaces",
      ],
    },
    {
      title: "Relational Databases & SQL Schema Design",
      summary:
        "Design relational data schemas, write complex queries, manage ACID transactions, and optimize database access.",
      keyTopics: [
        "PostgreSQL Schema Design",
        "Indexes (B-tree, Hash, GIN)",
        "ACID Transactions & Isolation",
        "Foreign Keys & Constraints",
      ],
    },
    {
      title: "NoSQL Stores, Caching & Key-Value Engines",
      summary:
        "Incorporate specialized databases: document stores, in-memory caches, and key-value systems for high-throughput workloads.",
      keyTopics: [
        "Redis Caching Strategies",
        "Cache Invalidation & TTL",
        "Document Databases (MongoDB)",
        "Key-Value Stores",
      ],
    },
    {
      title: "RESTful API Architecture & Validation",
      summary:
        "Design resilient REST APIs with predictable routing, status codes, input validation (Zod), and consistent JSON error formats.",
      keyTopics: [
        "REST Best Practices",
        "Zod & JSON Schema Validation",
        "Middleware Pipelines",
        "Pagination & Filtering Standards",
      ],
    },
    {
      title: "Authentication, Authorization & Security",
      summary:
        "Secure endpoints using modern auth patterns: JWTs, refresh tokens, session cookies, OAuth2/OIDC, and Role-Based Access Control.",
      keyTopics: [
        "JWT & Token Revocation",
        "OAuth 2.0 & OpenID Connect",
        "Password Hashing (Argon2/bcrypt)",
        "Role-Based Access Control (RBAC)",
      ],
    },
    {
      title: "Microservices & Message Brokers",
      summary:
        "Decouple services with asynchronous event architectures, message queues, and pub/sub messaging patterns.",
      keyTopics: [
        "Message Queues (RabbitMQ)",
        "Event Streaming (Kafka)",
        "Pub/Sub Architectures",
        "Idempotency & Dead Letter Queues",
      ],
    },
    {
      title: "Containers & Deployment Automation",
      summary:
        "Package backend services with multi-stage Docker containers, Docker Compose, and CI/CD pipelines.",
      keyTopics: [
        "Multi-Stage Dockerfiles",
        "Docker Compose Orchestration",
        "GitHub Actions CI/CD",
        "Environment Configuration & Secrets",
      ],
    },
    {
      title: "Observability, Logging & SRE",
      summary:
        "Monitor production services with structured logging, distributed tracing, metrics collection, and alerting.",
      keyTopics: [
        "Structured Logging (Pino)",
        "Prometheus & Metrics",
        "OpenTelemetry & Tracing",
        "Health Checks (Liveness/Readiness)",
      ],
    },
  ],

  "full-stack": [
    {
      title: "Internet & Web Protocols",
      summary:
        "Understand foundational web protocols: DNS resolution, HTTP/1.1 vs HTTP/2 and HTTP/3, SSL/TLS handshakes, WebSockets, and browser rendering engines.",
      keyTopics: [
        "DNS Lookup & Domain Management",
        "HTTP Methods, Status Codes & Headers",
        "HTTP/2 Multiplexing & HTTP/3 QUIC",
        "SSL/TLS Certificates & Handshakes",
        "Browser Parsing & Rendering Pipeline",
      ],
    },
    {
      title: "HTML5 Semantic Structure & Responsive CSS",
      summary:
        "Build accessible, semantic markup and responsive layouts using Flexbox, CSS Grid, media queries, CSS variables, and modern Tailwind CSS.",
      keyTopics: [
        "Semantic Elements & Document Outline",
        "Flexbox & CSS Grid Systems",
        "Responsive Design & Mobile-First Breakpoints",
        "WCAG 2.1 & WAI-ARIA Accessibility",
        "Tailwind CSS Utility Architecture",
      ],
    },
    {
      title: "JavaScript & Modern TypeScript",
      summary:
        "Master modern ECMAScript features, the event loop, asynchronous control flow, DOM manipulation, strict typing, and TypeScript generics.",
      keyTopics: [
        "Closures, Prototypes & Lexical Scope",
        "Event Loop, Microtasks & Web APIs",
        "Promises & Async / Await",
        "TypeScript Strict Mode & Interfaces",
        "Generics & Utility Types",
      ],
    },
    {
      title: "Version Control & Branching Strategy",
      summary:
        "Collaborate using Git CLI workflows, commit hygiene, rebase vs merge, branch protection rules, and GitHub PR reviews.",
      keyTopics: [
        "Git Porcelain & Plumbing Commands",
        "Interactive Rebase & Conflict Resolution",
        "Trunk-Based Development & Feature Flags",
        "GitHub Pull Requests & Code Reviews",
      ],
    },
    {
      title: "Frontend Frameworks & Full-Stack SSR",
      summary:
        "Build scalable frontends with React 19, Next.js App Router, React Server Components, server actions, and component state management.",
      keyTopics: [
        "Component Composition & Hooks",
        "React Server Components (RSC) & Streaming",
        "Next.js App Router & Server Actions",
        "State Management with Zustand",
        "Server Cache & TanStack Query",
      ],
    },
    {
      title: "Backend Runtimes & Server Architecture",
      summary:
        "Develop high-performance backends with Node.js and Bun, asynchronous I/O, middleware pipelines, Express/Fastify, and RESTful conventions.",
      keyTopics: [
        "Node.js Event Loop & Non-Blocking I/O",
        "Express & Fastify Server Frameworks",
        "RESTful API Design & OpenAPI Specs",
        "Request Middleware & Validation Pipelines",
        "Error Handling & Structured Logging",
      ],
    },
    {
      title: "Database Architecture, SQL & ORMs",
      summary:
        "Model data schemas, write optimized SQL queries, handle ACID transactions, index efficiently, and manage migrations with Prisma or Drizzle.",
      keyTopics: [
        "PostgreSQL Relational Schema Design",
        "Indexes (B-Tree, GIN) & Query Optimization",
        "ACID Transactions & Isolation Levels",
        "Database Migrations & Seeding",
        "Prisma & Drizzle ORM Workflows",
      ],
    },
    {
      title: "In-Memory Caching & Key-Value Stores",
      summary:
        "Accelerate backend latency using Redis for cache-aside patterns, session storage, distributed rate limiting, and pub/sub message brokering.",
      keyTopics: [
        "Redis Data Structures & Commands",
        "Cache-Aside & Write-Through Strategies",
        "TTL Eviction & Cache Invalidation",
        "Token Bucket Rate Limiting with Redis",
        "Redis Pub/Sub & Key-Space Notifications",
      ],
    },
    {
      title: "Authentication, Authorization & Security",
      summary:
        "Enforce robust authentication with OAuth2, OpenID Connect, JWT rotation, session cookies, RBAC authorization, and OWASP defense.",
      keyTopics: [
        "OAuth 2.0 & OIDC Authorization Flows",
        "JWT Signing & Refresh Token Rotation",
        "HttpOnly SameSite Session Cookies",
        "Role-Based Access Control (RBAC)",
        "OWASP Top 10 Defenses & CSRF/CORS Protection",
      ],
    },
    {
      title: "Testing Strategies & Quality Gates",
      summary:
        "Establish comprehensive automated test coverage with Vitest unit tests, Supertest API integration tests, and Playwright E2E suites.",
      keyTopics: [
        "Unit Testing with Vitest / Jest",
        "API Integration Testing with Supertest",
        "End-to-End Automation with Playwright",
        "Test-Driven Development (TDD) Workflows",
        "Mocking, Fixtures & Test Containers",
      ],
    },
    {
      title: "Containerization & CI/CD Pipelines",
      summary:
        "Package applications into reproducible Docker containers and automate testing, security scanning, and deployment via GitHub Actions.",
      keyTopics: [
        "Multi-Stage Dockerfile Compilation",
        "Docker Compose for Local Services",
        "GitHub Actions CI/CD Pipeline Automation",
        "Automated Quality Gates & Lint Checks",
        "Container Registry & Image Security Scanning",
      ],
    },
    {
      title: "Cloud Infrastructure, Deployment & Scalability",
      summary:
        "Deploy to production on AWS and modern platforms with serverless functions, object storage, CDN edge distribution, and horizontal scaling.",
      keyTopics: [
        "Vercel, AWS ECS & Serverless Deployments",
        "S3 Object Storage & CloudFront CDN",
        "Horizontal Autoscaling & Load Balancing",
        "Distributed OpenTelemetry Tracing & Metrics",
        "Zero-Downtime Rolling Deployments",
      ],
    },
  ],

  devops: [
    {
      title: "Linux Administration & Shell Scripting",
      summary:
        "Core system administration: process supervision, systemd services, shell scripting, and network configuration.",
      keyTopics: [
        "Bash/Zsh Scripting",
        "Systemd Services",
        "File Permissions & SSH",
        "Network Diagnostics (curl, netstat)",
      ],
    },
    {
      title: "Containerization with Docker",
      summary:
        "Build production container images with multi-stage builds, layer caching, and rootless security.",
      keyTopics: [
        "Docker Engine",
        "Optimized Dockerfiles",
        "Container Networking",
        "Docker Compose Multi-Container",
      ],
    },
    {
      title: "Continuous Integration & Deployment (CI/CD)",
      summary:
        "Automate delivery pipelines with automated testing, linting, security scanning, and deployment gates.",
      keyTopics: [
        "GitHub Actions Workflows",
        "Automated Testing Gates",
        "Artifact Storage",
        "Zero-Downtime Deployments",
      ],
    },
    {
      title: "Infrastructure as Code (IaC)",
      summary:
        "Provision reproducible cloud infrastructure declaratively using Terraform and cloud provider APIs.",
      keyTopics: [
        "Terraform Modules & State",
        "Cloud Provider Resources (AWS/GCP)",
        "Drift Detection",
        "Immutable Infrastructure",
      ],
    },
    {
      title: "Kubernetes Container Orchestration",
      summary:
        "Deploy and manage containerized applications at scale using Kubernetes pods, deployments, and services.",
      keyTopics: [
        "Pods, Deployments & Services",
        "Ingress Controllers",
        "ConfigMaps & Secrets",
        "Horizontal Pod Autoscaling",
      ],
    },
    {
      title: "Observability, Telemetry & SRE",
      summary:
        "Maintain reliability with monitoring, alerting, Prometheus metrics, Grafana dashboards, and incident response.",
      keyTopics: [
        "Prometheus Metrics",
        "Grafana Dashboards",
        "Alertmanager",
        "SLOs, SLIs & Error Budgets",
      ],
    },
  ],

  "ai-engineer": [
    {
      title: "Python Foundations, Scientific Computing & Tensor Math",
      summary:
        "Build robust foundations in modern typed Python, NumPy vectorization, Pandas data structures, linear algebra, and PyTorch tensor operations.",
      keyTopics: [
        "Python 3.12 Type Hints & Packaging (uv, Poetry)",
        "NumPy Array Vectorization & Broadcasting",
        "Pandas DataFrames & Feature Wrangling",
        "Linear Algebra: Matrices, Dot Products & SVD",
        "PyTorch Tensors, Autograd & GPU Acceleration",
      ],
    },
    {
      title: "Transformer Architecture & Foundation Models",
      summary:
        "Understand self-attention mechanisms, multi-head attention, decoder-only vs encoder-decoder transformers, positional encodings, and frontier LLMs.",
      keyTopics: [
        "Scaled Dot-Product & Multi-Head Attention",
        "Tokenization (BPE, WordPiece, Tiktoken)",
        "Context Windows, RoPE & KV-Caching Internals",
        "Frontier APIs: Anthropic Claude, OpenAI, Google Gemini",
        "Temperature, Top-P, Top-K & Min-P Sampling",
      ],
    },
    {
      title: "Prompt Engineering, In-Context Learning & Structured Outputs",
      summary:
        "Elicit deterministic model behaviors with few-shot prompting, chain-of-thought, system prompts, JSON Schema validation, and Pydantic parsing.",
      keyTopics: [
        "Few-Shot, Chain-of-Thought (CoT) & Rephrase Prompts",
        "Constrained Decoding & Structured Outputs (JSON Schema, Pydantic)",
        "System Prompts, Context Stuffing & Needle-in-a-Haystack",
        "Prompt Leakage Prevention & Jailbreak Mitigation",
        "Vercel AI SDK Core & Stream Protocols",
      ],
    },
    {
      title: "Dense Embeddings, Vector Spaces & Indexing",
      summary:
        "Generate semantic embeddings, measure cosine distance, build approximate nearest neighbor (ANN) indexes, and leverage production vector databases.",
      keyTopics: [
        "Text Embeddings (OpenAI, Voyage, BGE, Cohere)",
        "Cosine Similarity, Euclidean & Dot Product Metrics",
        "HNSW & IVF Vector Indexing Algorithms",
        "Vector Databases: pgvector, Pinecone, Qdrant, Chroma",
        "Sparse vs Dense Embeddings & SPLADE Models",
      ],
    },
    {
      title: "Advanced Retrieval-Augmented Generation (RAG) Architectures",
      summary:
        "Ground model inference in proprietary knowledge: hierarchical chunking, hybrid search, cross-encoder re-ranking, and query transformations.",
      keyTopics: [
        "Semantic Chunking & Parent-Document Splitting",
        "Hybrid Search (Dense Vector + BM25 Lexical Keyword)",
        "Cross-Encoder Re-Ranking (Cohere, BGE-Reranker)",
        "Query Expansion, HyDE (Hypothetical Document Embeddings)",
        "Context Compression & Citation Attribution",
      ],
    },
    {
      title: "Autonomous Agents, Tool Calling & Orchestration Swarms",
      summary:
        "Design agentic workflows capable of multi-step planning, tool invocation, persistent state memory, human-in-the-loop validation, and multi-agent coordination.",
      keyTopics: [
        "Function & Tool Calling Specifications",
        "ReAct, Plan-and-Solve & Reflection Architectures",
        "Short-Term & Long-Term Memory (Conversation History, Summarization)",
        "LangGraph, CrewAI & Multi-Agent Swarms",
        "Human-in-the-Loop Approval & Safe Tool Sandbox Boundaries",
      ],
    },
    {
      title: "Fine-Tuning, Parameter-Efficient Adaptation & Alignment",
      summary:
        "Specialize open-source foundation models using LoRA, QLoRA, instruction tuning datasets, Direct Preference Optimization (DPO), and Reinforcement Learning from Human Feedback (RLHF).",
      keyTopics: [
        "Supervised Fine-Tuning (SFT) & Dataset Preparation",
        "Parameter-Efficient Fine-Tuning (PEFT) & LoRA / QLoRA",
        "Direct Preference Optimization (DPO) vs PPO/RLHF",
        "Open-Weights Models: Llama 3, Mistral, Qwen",
        "Quantization Frameworks: Unsloth, Axolotl, HuggingFace TRL",
      ],
    },
    {
      title: "AI Evaluation, Benchmarking & Continuous Observability",
      summary:
        "Measure generation quality, groundedness, and latency with automated LLM-as-a-judge frameworks, synthetic evaluation suites, and production tracing.",
      keyTopics: [
        "RAG Triad: Context Relevance, Groundedness, Answer Relevance",
        "Evaluation Frameworks: Ragas, TruLens, DeepEval",
        "LLM-as-a-Judge Bias Mitigation & Agreement Scoring",
        "Production Tracing & Telemetry (Langfuse, Arize Phoenix, OpenInference)",
        "Cost, Latency & Token Usage Monitoring",
      ],
    },
    {
      title: "Inference Optimization, Quantization & Serving Engines",
      summary:
        "Deploy models with high throughput and low time-to-first-token (TTFT) using optimized serving engines, dynamic batching, and weight quantization.",
      keyTopics: [
        "vLLM & Continuous Batching / PagedAttention",
        "Weight & Activation Quantization: FP8, AWQ, GPTQ, GGUF",
        "Speculative Decoding & Medusa Multi-Head Attention",
        "Local Inference Runtimes: Ollama, llama.cpp",
        "TensorRT-LLM & Triton Inference Server",
      ],
    },
    {
      title: "AI Safety, Guardrails & Adversarial Robustness",
      summary:
        "Shield production AI systems against prompt injection, jailbreaks, data exfiltration, hallucinated toxicity, and insecure output handling.",
      keyTopics: [
        "OWASP Top 10 for Large Language Model Applications",
        "Prompt Injection & Jailbreak Defense (NeMo Guardrails, Llama Guard)",
        "PII Redaction, Anonymization & Data Privacy",
        "Content Moderation & Output Sanitization",
        "AI Red-Teaming & Adversarial Attack Simulation",
      ],
    },
  ],

  aws: [
    {
      title: "Cloud Computing Fundamentals & AWS Core Infrastructure",
      summary:
        "Master AWS global infrastructure: Regions, Availability Zones (AZs), Edge Locations, the Shared Responsibility Model, and AWS Management Console / CLI.",
      keyTopics: [
        "AWS Regions, Availability Zones & Local Zones",
        "AWS Shared Responsibility Security Model",
        "AWS CLI v2 & AWS CloudShell Configuration",
        "AWS Organizations, Service Control Policies (SCPs) & Multi-Account Strategy",
        "Root Account Protection & Multi-Factor Authentication (MFA)",
      ],
    },
    {
      title: "Identity, Access Management & Governance",
      summary:
        "Enforce least-privilege access using IAM Users, Groups, Roles, Policies, AWS IAM Identity Center (SSO), and permission boundaries.",
      keyTopics: [
        "IAM Policies (Identity-Based vs Resource-Based)",
        "IAM Roles & AssumeRole Cross-Account Delegation",
        "IAM Identity Center & Directory Services",
        "Least-Privilege Enforcement & Permission Boundaries",
        "AWS CloudTrail Audit Trails & Access Analyzer",
      ],
    },
    {
      title: "Virtual Private Cloud (VPC) & Hybrid Networking",
      summary:
        "Architect secure cloud networks with Amazon VPC, public/private subnets, Route Tables, Internet Gateways, NAT Gateways, Security Groups, and NACLs.",
      keyTopics: [
        "CIDR Blocks, Public & Private Subnets",
        "Internet Gateways (IGW) & NAT Gateways",
        "Security Groups (Stateful) vs Network ACLs (Stateless)",
        "VPC Peering, AWS Transit Gateway & VPN Connections",
        "VPC Flow Logs & AWS PrivateLink (VPC Endpoints)",
      ],
    },
    {
      title: "Elastic Compute (EC2) & Workload Scaling",
      summary:
        "Provision scalable compute using Amazon EC2 instance families, AMIs, Elastic Load Balancing (ALB/NLB), and Auto Scaling Groups (ASG).",
      keyTopics: [
        "EC2 Instance Types (General, Compute, Memory, GPU)",
        "Amazon Machine Images (AMIs) & Launch Templates",
        "Application Load Balancers (ALB) vs Network Load Balancers (NLB)",
        "Auto Scaling Groups (Target Tracking, Step Scaling)",
        "EC2 Pricing Models: On-Demand, Spot Instances & Savings Plans",
      ],
    },
    {
      title: "Container Services (ECS, EKS & Fargate)",
      summary:
        "Package, deploy, and scale containerized workloads using Amazon Elastic Container Service (ECS), Elastic Kubernetes Service (EKS), and AWS Fargate.",
      keyTopics: [
        "Elastic Container Registry (ECR) Image Scanning",
        "Amazon ECS Task Definitions, Services & Fargate Serverless",
        "Amazon EKS Managed Control Plane & Node Groups",
        "EKS Pod Identity & IAM Roles for Service Accounts (IRSA)",
        "Container Insights & OpenTelemetry for Workloads",
      ],
    },
    {
      title: "Serverless Architecture & Event-Driven Systems",
      summary:
        "Build decoupled, event-driven backends with AWS Lambda, Amazon API Gateway, Amazon EventBridge, Amazon SQS, and Amazon SNS.",
      keyTopics: [
        "AWS Lambda Execution Environments & Cold Starts",
        "Amazon API Gateway (REST, HTTP & WebSocket APIs)",
        "Amazon EventBridge Event Buses & Schema Registry",
        "Amazon SQS Standard / FIFO Queues & Dead-Letter Queues (DLQ)",
        "Amazon SNS Push Notifications & Fan-Out Patterns",
      ],
    },
    {
      title: "Object, Block & Network Storage (S3, EBS, EFS)",
      summary:
        "Manage cloud storage with Amazon S3 storage classes and lifecycle policies, EBS volumes and snapshots, and EFS shared network file systems.",
      keyTopics: [
        "Amazon S3 Buckets, Versioning, Object Locking & KMS Encryption",
        "S3 Storage Classes: Standard, Intelligent-Tiering, Glacier",
        "S3 Bucket Policies, CORS & Presigned URLs",
        "Amazon Elastic Block Store (EBS) Volume Types (gp3, io2)",
        "Amazon Elastic File System (EFS) for Multi-Instance Storage",
      ],
    },
    {
      title: "Relational & NoSQL Database Services",
      summary:
        "Store and scale application data with Amazon RDS Aurora PostgreSQL/MySQL, Amazon DynamoDB, and automated backups and multi-AZ failovers.",
      keyTopics: [
        "Amazon RDS Multi-AZ Deployments & Read Replicas",
        "Amazon Aurora Serverless v2 & Global Databases",
        "Amazon DynamoDB Partition Keys, Sort Keys & GSIs/LSIs",
        "DynamoDB Streams & Lambda Event Triggers",
        "AWS Database Migration Service (DMS)",
      ],
    },
    {
      title: "In-Memory Caching & Global Content Delivery",
      summary:
        "Accelerate global application delivery and reduce database load with Amazon ElastiCache (Redis/Memcached) and Amazon CloudFront CDN.",
      keyTopics: [
        "Amazon ElastiCache Redis Clusters & Read Replicas",
        "Amazon CloudFront Distributions, Origins & Behaviors",
        "CloudFront Edge Functions & Lambda@Edge",
        "Origin Shield & Caching Invalidation Policies",
        "AWS Route 53 DNS Routing (Latency, Geolocation, Failover)",
      ],
    },
    {
      title: "Infrastructure as Code (IaC) & Automated Pipelines",
      summary:
        "Define infrastructure declaratively and deploy continuously with AWS CloudFormation, AWS Cloud Development Kit (CDK), and Terraform.",
      keyTopics: [
        "AWS CloudFormation Stacks & Change Sets",
        "AWS CDK with TypeScript & Reusable Constructs",
        "Terraform AWS Provider & Remote S3 State Locking",
        "AWS CodePipeline, CodeBuild & GitHub Actions Integration",
        "Blue/Green & Canary Deployment Strategies with CodeDeploy",
      ],
    },
    {
      title: "Observability, Telemetry & SRE Operations",
      summary:
        "Monitor health, diagnose distributed traces, and maintain SLAs with Amazon CloudWatch Metrics, Alarms, Logs Insights, and AWS X-Ray.",
      keyTopics: [
        "CloudWatch Metrics, Dashboards & Composite Alarms",
        "CloudWatch Logs Insights & Structured Querying",
        "AWS X-Ray Distributed Tracing & Service Maps",
        "Amazon Managed Service for Prometheus & Grafana",
        "AWS Health Dashboard & Automated Remediations",
      ],
    },
    {
      title: "Security, Encryption & Regulatory Compliance",
      summary:
        "Protect data and maintain enterprise compliance using AWS Key Management Service (KMS), AWS Secrets Manager, AWS WAF, and AWS Shield.",
      keyTopics: [
        "AWS KMS Customer Managed Keys (CMK) & Envelope Encryption",
        "AWS Secrets Manager & Automated Credential Rotation",
        "AWS WAF Web Access Control Lists (ACLs) & Rate Limiting",
        "AWS Shield DDoS Mitigation (Standard & Advanced)",
        "AWS Security Hub, GuardDuty & Amazon Inspector",
      ],
    },
  ],

  devsecops: [
    {
      title: "DevSecOps Fundamentals & Threat Modeling",
      summary:
        "Shift security left across the software development lifecycle: STRIDE threat modeling, security champions, and continuous compliance architectures.",
      keyTopics: [
        "Shift-Left Security Philosophy & CI/CD Security Gates",
        "STRIDE & DREAD Threat Modeling Methodologies",
        "Security Champions & Cross-Functional Alignment",
        "Regulatory Standards: SOC 2, ISO 27001, HIPAA, PCI-DSS",
        "Secure Software Development Lifecycle (SSDLC) Frameworks",
      ],
    },
    {
      title: "Static Application Security Testing (SAST) & Linting",
      summary:
        "Identify security vulnerabilities, insecure coding patterns, and logic flaws in source code before merging into trunk branches.",
      keyTopics: [
        "Automated SAST in Git Pre-Commit Hooks & Pull Requests",
        "Semgrep Custom Security Rules & AST Pattern Matching",
        "SonarQube / CodeQL Security Scanning Pipelines",
        "Hardening Language Linters (ESLint Security, Bandit, Gosec)",
        "Triage, False-Positive Filtering & SLA Remediation Tracking",
      ],
    },
    {
      title: "Software Composition Analysis (SCA) & SBOM Generation",
      summary:
        "Detect vulnerable open-source dependencies, license compliance violations, and generate Software Bill of Materials (SBOM) manifests.",
      keyTopics: [
        "Dependency Vulnerability Scanning (Snyk, Dependabot, OSV-Scanner)",
        "Software Bill of Materials (SBOM) Standards (SPDX, CycloneDX)",
        "Syft & Grype for Container & Package SBOM Generation",
        "Open-Source License Compliance & Risk Policies",
        "Transitive Dependency Vulnerability Remediation",
      ],
    },
    {
      title: "Container Security & Image Vulnerability Scanning",
      summary:
        "Harden Docker containers, enforce minimal base images, scan registries for CVEs, and verify cryptographic container signatures.",
      keyTopics: [
        "Container Vulnerability Scanning with Trivy & Clair",
        "Distroless, Alpine & Scratch Minimal Base Images",
        "Rootless Containers & Non-Root Execution Enforcement",
        "Cryptographic Image Signing with Sigstore Cosign",
        "Container Registry Security & Admission Control",
      ],
    },
    {
      title: "Infrastructure as Code (IaC) Security & Misconfiguration Scanning",
      summary:
        "Audit Terraform, CloudFormation, Helm charts, and Kubernetes manifests for misconfigurations and compliance violations prior to provisioning.",
      keyTopics: [
        "IaC Security Scanners: Checkov, tfsec, Trivy-IaC",
        "CIS Benchmarks for Cloud Providers (AWS, Azure, GCP)",
        "Kubernetes Manifest Security Scanning (Kube-bench, Kube-hunter)",
        "Detecting Overly Permissive Security Groups & Open S3 Buckets",
        "Automated IaC Remediation & Pull Request Feedback",
      ],
    },
    {
      title: "Secrets Detection, Vault Management & Key Rotation",
      summary:
        "Prevent credential leakage in git repositories and automate secret injection using centralized secrets managers and ephemeral credentials.",
      keyTopics: [
        "Git Repository Secrets Detection (Gitleaks, TruffleHog)",
        "Centralized Secrets Management (HashiCorp Vault, AWS Secrets Manager)",
        "Dynamic Ephemeral Credentials & Automated Rotation",
        "Kubernetes External Secrets Operator & Projected Volumes",
        "Developer Workstation Secret Hygiene & .env Guardrails",
      ],
    },
    {
      title: "Dynamic Application Security Testing (DAST) & API Fuzzing",
      summary:
        "Simulate external adversary attacks against running staging environments to uncover runtime vulnerabilities and authorization flaws.",
      keyTopics: [
        "Automated DAST in Staging (OWASP ZAP, StackHawk)",
        "REST & GraphQL API Security Fuzzing (Schemathesis, RESTler)",
        "Broken Object-Level Authorization (BOLA) Detection",
        "Authentication & Session State Attack Emulation",
        "Interactive Application Security Testing (IAST) Agents",
      ],
    },
    {
      title: "Policy-as-Code & Kubernetes Admission Control",
      summary:
        "Enforce guardrails and compliance rules programmatically across CI pipelines and production clusters using Open Policy Agent (OPA).",
      keyTopics: [
        "Open Policy Agent (OPA) & Rego Query Language",
        "Kubernetes Admission Webhooks with OPA Gatekeeper & Kyverno",
        "Enforcing Pod Security Standards (Privileged, Baseline, Restricted)",
        "Conftest for Pre-Deployment Config Validation",
        "Automated Policy Drift Detection & Alerting",
      ],
    },
    {
      title: "Cloud Security Posture Management (CSPM) & Runtime Protection",
      summary:
        "Monitor multi-cloud runtime environments for drift, anomalous behavior, compromised credentials, and zero-day threats.",
      keyTopics: [
        "Cloud Security Posture Management (CSPM) & Cloud Trail Auditing",
        "Runtime Threat Detection with Falco (eBPF Kernel Probes)",
        "Cloud Workload Protection Platforms (CWPP)",
        "AWS GuardDuty & Security Hub Automated Finding Aggregation",
        "Behavioral Anomaly Detection & Container Breakout Prevention",
      ],
    },
    {
      title: "Security Incident Response, Audit Logging & Post-Mortems",
      summary:
        "Establish immutable audit trails, automate threat containment, and run blame-free security incident post-mortems.",
      keyTopics: [
        "Immutable Audit Logging & Centralized SIEM Ingestion (Splunk, Datadog)",
        "Automated Quarantine & Incident Response Runbooks",
        "Forensic Memory & Log Analysis in Cloud Environments",
        "Blame-Free Post-Mortems & Root Cause Remediation",
        "Continuous DevSecOps KPI Tracking (MTTD, MTTR, Vulnerability Age)",
      ],
    },
  ],

  "skill-react": [
    {
      title: "React Fundamentals & Component Model",
      summary:
        "Core concepts of React: JSX syntax, component trees, props passing, and pure rendering functions.",
      keyTopics: [
        "JSX Transpilation",
        "Functional Components",
        "Props & Children",
        "Conditional Rendering",
      ],
    },
    {
      title: "State & Lifecycle with Hooks",
      summary:
        "Manage component reactivity with useState, useEffect lifecycle control, and useRef DOM access.",
      keyTopics: [
        "useState & Batching",
        "useEffect & Cleanup",
        "useRef for Mutable Values",
        "Controlled vs Uncontrolled",
      ],
    },
    {
      title: "Performance & Memoization Hooks",
      summary:
        "Optimize rendering cycles using useMemo, useCallback, React.memo, and Profiler diagnostics.",
      keyTopics: [
        "useCallback for Event Handlers",
        "useMemo for Computations",
        "React.memo Component Memoization",
        "Avoiding Re-renders",
      ],
    },
    {
      title: "Context API & Global State",
      summary:
        "Share state across complex trees without prop drilling using React Context and modern state managers.",
      keyTopics: [
        "createContext & useContext",
        "Splitting Context Providers",
        "Zustand Integration",
        "Custom Hook Encapsulation",
      ],
    },
    {
      title: "React 19 & Server Architecture",
      summary:
        "Modern React features: Server Components, useActionState, useOptimistic, Actions, and asset preloading.",
      keyTopics: [
        "React Server Components (RSC)",
        "Actions & useActionState",
        "useOptimistic",
        "Suspense & Concurrent Mode",
      ],
    },
  ],

  "skill-python": [
    {
      title: "Python Syntax & Built-in Types",
      summary:
        "Language fundamentals: numbers, strings, lists, dictionaries, sets, tuples, and control flow structures.",
      keyTopics: [
        "Data Types & Mutability",
        "List & Dict Comprehensions",
        "Control Flow & Pattern Matching",
        "Functions & Scope",
      ],
    },
    {
      title: "Object-Oriented & Functional Python",
      summary:
        "Advanced language patterns: classes, dunder methods, inheritance, decorators, generators, and iterators.",
      keyTopics: [
        "Classes & Dunder Methods",
        "Decorators & Wrappers",
        "Generators & yield",
        "Type Annotations & mypy",
      ],
    },
    {
      title: "Virtual Environments & Package Management",
      summary:
        "Manage project dependencies cleanly using venv, uv, pip, pyproject.toml, and isolated environments.",
      keyTopics: [
        "Virtual Environments (venv/uv)",
        "pip & pyproject.toml",
        "Standard Library Gems",
        "Package Publishing",
      ],
    },
    {
      title: "Concurrency, AsyncIO & Web Backends",
      summary:
        "Write high-performance asynchronous Python with asyncio, event loops, FastAPI, and asynchronous databases.",
      keyTopics: [
        "async / await Syntax",
        "asyncio Event Loop",
        "FastAPI Framework",
        "Multiprocessing vs Threading",
      ],
    },
  ],

  "best-practice-aws": [
    {
      title: "Security & Identity Architecture (IAM)",
      summary:
        "Apply principle of least privilege, role-based delegation, MFA enforcement, and credential rotation.",
      keyTopics: [
        "Least Privilege IAM Policies",
        "IAM Roles vs Users",
        "Service Control Policies (SCPs)",
        "AWS Secrets Manager",
      ],
    },
    {
      title: "VPC & Network Segmentation",
      summary:
        "Design isolated cloud topologies with private subnets, NAT gateways, Security Groups, and VPC Endpoints.",
      keyTopics: [
        "Public vs Private Subnets",
        "Security Groups vs NACLs",
        "VPC Endpoints & PrivateLink",
        "Transit Gateways",
      ],
    },
    {
      title: "Reliability & Multi-AZ High Availability",
      summary:
        "Architect self-healing systems across Multiple Availability Zones with Application Load Balancers and Auto Scaling.",
      keyTopics: [
        "Multi-AZ Deployments",
        "Auto Scaling Groups",
        "Application Load Balancers",
        "Disaster Recovery Strategies",
      ],
    },
    {
      title: "Cost Optimization & Observability",
      summary:
        "Monitor compute and storage utilization with AWS Cost Explorer, CloudWatch alarms, and S3 lifecycle rules.",
      keyTopics: [
        "CloudWatch Metrics & Alarms",
        "S3 Tiering & Lifecycle",
        "Reserved Instances & Savings Plans",
        "AWS Budgets",
      ],
    },
  ],

  "best-practice-api-security": [
    {
      title: "Authentication & Cryptographic Tokens",
      summary:
        "Implement hardened token workflows, short-lived access tokens, refresh token rotation, and secure cookie storage.",
      keyTopics: [
        "JWT Signing & Alg None Prevention",
        "Refresh Token Rotation",
        "HttpOnly, Secure Cookies",
        "OAuth2 PKCE Flow",
      ],
    },
    {
      title: "Input Validation, Sanitization & Schemas",
      summary:
        "Prevent injection and payload attacks by strictly enforcing input schemas with Zod and content sanitization.",
      keyTopics: [
        "Strict Schema Validation (Zod)",
        "SQL Injection Prevention",
        "NoSQL Injection Mitigation",
        "Payload Size Limits",
      ],
    },
    {
      title: "Rate Limiting & Abuse Prevention",
      summary:
        "Protect endpoints against DDoS, credential stuffing, and brute force with distributed rate limiting and token buckets.",
      keyTopics: [
        "Token Bucket / Leaky Bucket",
        "Redis Rate Limiting",
        "IP Reputation & Bot Filters",
        "Circuit Breakers",
      ],
    },
    {
      title: "Transport Security, Headers & Auditing",
      summary:
        "Enforce TLS 1.3, configure security headers (HSTS, CSP), and maintain immutable security audit logs.",
      keyTopics: [
        "Strict-Transport-Security (HSTS)",
        "Content Security Policy (CSP)",
        "CORS Restrictions",
        "Tamper-Proof Audit Logging",
      ],
    },
  ],

  "system-design": [
    {
      title: "Requirements Gathering & Capacity Planning",
      summary:
        "Translate product vision into functional and non-functional engineering requirements, define SLA/SLO metrics, and compute back-of-the-envelope estimates.",
      keyTopics: [
        "Functional vs Non-Functional Requirements",
        "SLA, SLO & Error Budget Calculation",
        "Back-of-the-Envelope Math (QPS, IOPS, Storage)",
        "Latency vs Throughput Constraints",
      ],
    },
    {
      title: "Core Architectural Principles & Trade-offs",
      summary:
        "Navigate fundamental distributed system trade-offs: CAP theorem, PACELC theorem, strong vs eventual consistency, and ACID vs BASE models.",
      keyTopics: [
        "CAP Theorem & Network Partitions",
        "PACELC Trade-off Matrix",
        "Strong, Eventual & Causal Consistency",
        "Monolithic vs Microservice Boundaries",
      ],
    },
    {
      title: "Traffic Routing, Load Balancing & CDNs",
      summary:
        "Manage global traffic distribution using DNS Geo-routing, Layer 4 and Layer 7 load balancers, reverse proxies, and edge CDN acceleration.",
      keyTopics: [
        "DNS Anycast & Geo-Routing",
        "Layer 4 (TCP/UDP) vs Layer 7 (HTTP/gRPC) Load Balancing",
        "Algorithms: Round-Robin, Least Connections, Consistent Hashing",
        "Reverse Proxies (NGINX, Envoy, HAProxy)",
        "Edge CDN Caching & Dynamic Acceleration",
      ],
    },
    {
      title: "Distributed Caching & Invalidation Patterns",
      summary:
        "Design scalable caching tiers using Redis/Memcached, implement cache-aside/write-through, and mitigate thundering herd and stampede risks.",
      keyTopics: [
        "Cache-Aside (Lazy Loading) & Write-Through",
        "Cache Eviction Policies (LRU, LFU, TTL)",
        "Cache Penetration, Breakdown & Stampede Defenses",
        "Distributed Redis Clusters & Redis Sentinel",
      ],
    },
    {
      title: "Database Partitioning, Replication & Sharding",
      summary:
        "Scale database layers horizontally through primary-replica replication, vertical/horizontal sharding, consistent hashing, and distributed transactions.",
      keyTopics: [
        "Primary-Replica Replication & Read Replicas",
        "Horizontal Sharding & Partition Keys",
        "Consistent Hashing & Virtual Nodes",
        "Distributed Transactions & Two-Phase Commit (2PC)",
        "Saga Pattern for Microservice Workflows",
      ],
    },
    {
      title: "Asynchronous Processing & Message Streaming",
      summary:
        "Decouple system components with asynchronous message queues and event streaming brokers for high-throughput, fault-tolerant workloads.",
      keyTopics: [
        "Point-to-Point Message Queues (RabbitMQ, AWS SQS)",
        "Log-Based Event Streaming (Apache Kafka)",
        "Publish/Subscribe Architectural Patterns",
        "Idempotent Consumers & Deduplication",
        "Dead Letter Queues (DLQ) & Retry Policies",
      ],
    },
    {
      title: "Storage Engines, Search & Object Stores",
      summary:
        "Select optimal storage architectures: relational RDBMS, document stores, wide-column Cassandra, inverted-index Elasticsearch, and S3 object stores.",
      keyTopics: [
        "RDBMS vs NoSQL vs NewSQL",
        "Elasticsearch / OpenSearch Inverted Indexes",
        "S3 Distributed Object Storage",
        "Time-Series & Analytical (OLAP) Databases",
      ],
    },
    {
      title: "Resilience, Fault Tolerance & Observability",
      summary:
        "Build self-healing systems with circuit breakers, token bucket rate limiting, bulkhead isolation, distributed tracing, and automated alerting.",
      keyTopics: [
        "Circuit Breaker Pattern & Fallbacks",
        "Rate Limiting (Token Bucket, Leaky Bucket)",
        "Bulkheading & Graceful Degradation",
        "Distributed Tracing (OpenTelemetry & Jaeger)",
        "Prometheus Metrics, Grafana & Health Probes",
      ],
    },
  ],

  "software-architect": [
    {
      title: "Architectural Paradigms & Patterns",
      summary:
        "Evaluate and design system topologies: Modular Monoliths, Microservices, Event-Driven Architecture (EDA), and Clean / Hexagonal Architecture.",
      keyTopics: [
        "Modular Monoliths vs Microservices",
        "Event-Driven Architecture (EDA)",
        "Hexagonal & Clean Architecture (Ports & Adapters)",
        "Service-Oriented Architecture (SOA)",
      ],
    },
    {
      title: "Domain-Driven Design (DDD)",
      summary:
        "Align technical architecture with business domain realities using Strategic Design, Ubiquitous Language, Bounded Contexts, and Domain Events.",
      keyTopics: [
        "Strategic Domain Modeling & Context Mapping",
        "Ubiquitous Language & Core Domains",
        "Bounded Contexts & Subdomains",
        "Aggregates, Entities & Value Objects",
        "Domain Events & Event-Driven Decoupling",
      ],
    },
    {
      title: "Enterprise Integration & API Governance",
      summary:
        "Design cohesive enterprise interfaces using REST, GraphQL, gRPC, API gateways, Backend-for-Frontend (BFF), and Anti-Corruption Layers.",
      keyTopics: [
        "API Gateways & Backend-For-Frontend (BFF)",
        "REST vs GraphQL vs gRPC Protocols",
        "Anti-Corruption Layer (ACL) Pattern",
        "Enterprise Integration Patterns (EIP)",
      ],
    },
    {
      title: "Distributed Data Consistency & CQRS",
      summary:
        "Manage decentralized state across microservices with Command Query Responsibility Segregation (CQRS), Event Sourcing, and outbox patterns.",
      keyTopics: [
        "CQRS Architectural Pattern",
        "Event Sourcing & Immutable Ledgers",
        "Transactional Outbox & Inbox Patterns",
        "Dual-Write Prevention & Distributed Locks",
      ],
    },
    {
      title: "Governance, Security & Architecture Decision Records",
      summary:
        "Guide engineering organizations with clear Architectural Decision Records (ADRs), C4 visual models, threat modeling, and technical debt stewardship.",
      keyTopics: [
        "Architectural Decision Records (ADRs)",
        "C4 Model Diagramming & System Mapping",
        "Threat Modeling (STRIDE / DREAD)",
        "Technical Debt Identification & Refactoring Roadmaps",
      ],
    },
  ],

  docker: [
    {
      title: "Docker Engine & Linux Primitives",
      summary:
        "Learn core container primitives: Linux namespaces, control groups (cgroups), union filesystems, Docker daemon, and OCI image specifications.",
      keyTopics: [
        "Namespaces (PID, Mount, Net, User)",
        "Control Groups (cgroups v2) & Resource Quotas",
        "Union Filesystem & Copy-on-Write (CoW)",
        "Docker Daemon, containerd & runc",
      ],
    },
    {
      title: "Optimized Dockerfiles & Multi-Stage Builds",
      summary:
        "Write minimal, production-grade Dockerfiles with multi-stage compilation, layer caching, non-root user execution, and distroless base images.",
      keyTopics: [
        "Multi-Stage Build Patterns",
        "Layer Caching & Order Optimization",
        "Alpine, Distroless & Scratch Images",
        "Non-Root User Enforcement",
        ".dockerignore Best Practices",
      ],
    },
    {
      title: "Container Networking, Volumes & Storage",
      summary:
        "Configure bridge, host, and overlay networks, DNS resolution between containers, bind mounts, named volumes, and persistent data backup.",
      keyTopics: [
        "Docker Bridge, Host & None Networks",
        "Container DNS & Service Discovery",
        "Named Volumes vs Bind Mounts",
        "Volume Drivers & Data Persistence",
      ],
    },
    {
      title: "Multi-Container Orchestration with Docker Compose",
      summary:
        "Define and orchestrate complex local application topologies, dependency orders, environment variables, health checks, and restart policies.",
      keyTopics: [
        "docker-compose.yml Specifications",
        "Service Dependencies & Health Checks",
        "Secrets & Environment File Ingestion",
        "Local Development Volumes with Live Reload",
      ],
    },
    {
      title: "Container Security, Scanning & Registries",
      summary:
        "Harden containers against CVE vulnerabilities, enforce read-only filesystems, scan images with Trivy/Snyk, and publish to secure registries.",
      keyTopics: [
        "Vulnerability Scanning with Trivy",
        "Read-Only Root Filesystem & Drop Capabilities",
        "Rootless Docker Engine",
        "Image Signing & Provenance Attestation",
        "Private Container Registries (GHCR, ECR)",
      ],
    },
  ],

  kubernetes: [
    {
      title: "Kubernetes Architecture & Control Plane",
      summary:
        "Master Kubernetes cluster architecture: kube-apiserver, etcd distributed store, kube-scheduler, kube-controller-manager, and worker kubelet nodes.",
      keyTopics: [
        "Control Plane Components & etcd Consensus",
        "Worker Node Architecture & Kubelet",
        "kubectl Configuration & Context Switching",
        "Declarative YAML Resource Manifests",
      ],
    },
    {
      title: "Pod Lifecycle, Workloads & Controllers",
      summary:
        "Deploy and supervise applications with Pods, Deployments, ReplicaSets, StatefulSets, DaemonSets, Jobs, and CronJobs.",
      keyTopics: [
        "Pod Lifecycle & Init Containers",
        "Deployments & Rolling Update Strategies",
        "StatefulSets & Stable Network Identifiers",
        "DaemonSets for Node Agents",
        "Jobs & Scheduled CronJobs",
      ],
    },
    {
      title: "Service Discovery, Ingress & CNI Networking",
      summary:
        "Route internal and external traffic using ClusterIP, NodePort, LoadBalancer services, Ingress controllers, and CNI overlay networks.",
      keyTopics: [
        "ClusterIP, NodePort & LoadBalancer Services",
        "CoreDNS & Internal Cluster Name Resolution",
        "Ingress Controllers (NGINX, Traefik)",
        "Container Network Interface (CNI) & Pod-to-Pod Routing",
        "Network Policies & Traffic Isolation",
      ],
    },
    {
      title: "Configuration & Secrets Management",
      summary:
        "Decouple application configuration from code using ConfigMaps, native Secrets, External Secrets Operator, and secure volume projections.",
      keyTopics: [
        "ConfigMaps as Environment Variables & Files",
        "Kubernetes Secrets & Base64 Encoding",
        "External Secrets Operator & Cloud Key Vaults",
        "Projected Volumes & Downward API",
      ],
    },
    {
      title: "Storage, Persistent Volumes & CSI",
      summary:
        "Manage stateful application data with PersistentVolumes (PV), PersistentVolumeClaims (PVC), StorageClasses, and dynamic volume provisioning.",
      keyTopics: [
        "PersistentVolumes & PersistentVolumeClaims",
        "StorageClasses & Dynamic Provisioning",
        "Container Storage Interface (CSI) Drivers",
        "Volume Snapshotting & Disaster Recovery",
      ],
    },
    {
      title: "Autoscaling, Helm Packaging & Cluster Operations",
      summary:
        "Package Kubernetes applications into versioned Helm charts, configure Horizontal Pod Autoscaling (HPA), and monitor cluster health.",
      keyTopics: [
        "Helm Charts, Values & Release Cycles",
        "Horizontal Pod Autoscaler (HPA) & Metrics Server",
        "Vertical Pod Autoscaler & Cluster Autoscaler",
        "Pod Disruption Budgets (PDB)",
        "Prometheus Operator & Cluster Observability",
      ],
    },
  ],

  "backend-performance": [
    {
      title: "Database Query & Index Optimization",
      summary:
        "Eliminate N+1 queries, design optimal B-Tree and GIN indexes, examine EXPLAIN ANALYZE execution plans, and tune connection pools.",
      keyTopics: [
        "EXPLAIN (ANALYZE, BUFFERS) Execution Plans",
        "Covering, Partial & Multi-Column Composite Indexes",
        "N+1 Query Eradication & Eager Batch Loading",
        "Connection Pooling (PgBouncer, HikariCP) & Starvation Defense",
        "Slow Query Telemetry & Index Bloat Vacuuming",
      ],
    },
    {
      title: "Caching Strategies & Multi-Tier Invalidation",
      summary:
        "Implement high-throughput caching architectures: Cache-Aside, Write-Through, L1 process memory, L2 distributed Redis clusters, and stampede prevention.",
      keyTopics: [
        "Cache-Aside & Read-Through Patterns",
        "Cache Stampede / Thundering Herd Mitigation (Probabilistic Early Expiration)",
        "Multi-Tier Caching (In-Memory L1 + Redis L2)",
        "Cache Invalidation Strategies (TTL, Event-Driven CDC, Tag-Based Purge)",
        "Key-Space Memory Footprint & Compression",
      ],
    },
    {
      title: "Asynchronous Processing & Task Queues",
      summary:
        "Offload latency-sensitive operations using durable background workers, task queues, idempotent job processing, and backpressure regulation.",
      keyTopics: [
        "Background Job Processing (BullMQ, Celery, Temporal)",
        "Idempotency Keys & Deduplication Windows",
        "Dead-Letter Queues (DLQ) & Exponential Retries",
        "Worker Autoscaling & Queue Depth Watermarks",
        "Backpressure & Rate Limiting Pipelines",
      ],
    },
    {
      title: "Network, Serialization & Payload Optimization",
      summary:
        "Minimize serialization overhead and network transport latency using binary protocols, streaming responses, and response compression.",
      keyTopics: [
        "JSON Fast Serialization vs Protocol Buffers (Protobuf)",
        "HTTP/2 Multiplexing & Connection Reuse Keep-Alive",
        "Brotli & Gzip Payload Compression",
        "Server-Sent Events (SSE) & NDJSON Chunked Streaming",
        "Pagination Patterns: Keyset / Cursor vs Offset / Limit",
      ],
    },
    {
      title: "Concurrency, Threading & Memory Management",
      summary:
        "Prevent CPU saturation, event loop lag, memory leaks, and garbage collection pauses across high-concurrency Node.js, Go, and Java runtimes.",
      keyTopics: [
        "Node.js Event Loop Lag & Worker Threads",
        "Garbage Collection Optimization & Heap Snapshot Profiling",
        "Thread Pool Sizing & Asynchronous Non-Blocking I/O",
        "Circuit Breakers (Resilience4j, Opossum) & Graceful Degradation",
        "Graceful Shutdown & Active Request Draining",
      ],
    },
    {
      title: "Observability, Profiling & SLA Enforcement",
      summary:
        "Establish continuous production profiling, distributed OpenTelemetry tracing, RED metrics, p99 latency alerts, and error budgets.",
      keyTopics: [
        "RED Method: Rate, Errors, Duration Telemetry",
        "Distributed Tracing Spans & Bottleneck Isolation (OpenTelemetry)",
        "Continuous CPU & Memory Flame Graphs (Parca, Pyroscope)",
        "p95 and p99 SLA Alerts & Error Budget Burn Rates",
        "Synthetic Traffic Load Testing (k6, Locust)",
      ],
    },
  ],

  "frontend-performance": [
    {
      title: "Core Web Vitals & Loading Metrics",
      summary:
        "Master Google Core Web Vitals: Largest Contentful Paint (LCP), Interaction to Next Paint (INP), Cumulative Layout Shift (CLS), and real-user monitoring.",
      keyTopics: [
        "Largest Contentful Paint (LCP) Sub-Part Breakdown",
        "Interaction to Next Paint (INP) Long Tasks & Main Thread Latency",
        "Cumulative Layout Shift (CLS) & Dynamic Insertion Prevention",
        "Time to First Byte (TTFB) & Early Hints (103)",
        "Field Real User Monitoring (RUM) vs Lab Lighthouse Auditing",
      ],
    },
    {
      title: "Critical Rendering Path & Resource Prioritization",
      summary:
        "Streamline the browser parsing and rendering pipeline: eliminate render-blocking CSS/JS, preload critical assets, and schedule non-critical work.",
      keyTopics: [
        "DOM & CSSOM Construction Pipeline",
        "Render-Blocking Resources & async / defer Script Attributes",
        "Resource Hints: rel=preload, prefetch, preconnect, dns-prefetch",
        "Critical Inlined CSS & Asynchronous Stylesheets",
        "FetchPriority Attribute (high / low / auto)",
      ],
    },
    {
      title: "JavaScript Bundle Size & Code Splitting",
      summary:
        "Drastically reduce initial JavaScript payload size through dynamic import code splitting, tree-shaking, modern ES module delivery, and dead-code elimination.",
      keyTopics: [
        "Route-Based & Component-Based Dynamic Code Splitting",
        "Tree-Shaking ESM Modules & Side-Effect Free Declarations",
        "Bundle Analysis (webpack-bundle-analyzer, rollup-plugin-visualizer)",
        "Vendor Chunk Splitting & Shared Dependency Extraction",
        "Modern Syntax Polyfill Elimination",
      ],
    },
    {
      title: "Asset Optimization & Modern Media Delivery",
      summary:
        "Deliver ultra-compact images, subset web fonts, and compress media formats using next-generation codecs and responsive image sizing.",
      keyTopics: [
        "Next-Gen Image Formats: AVIF & WebP with Fallbacks",
        "Responsive Images (srcset, sizes, <picture>)",
        "Web Font Subsetting, self-hosting & font-display: swap",
        "SVG Optimization with SVGO & SVG Sprite Sheets",
        "Lazy Loading Native Images & iframes (loading=lazy)",
      ],
    },
    {
      title: "DOM Virtualization, Re-Renders & State Hygiene",
      summary:
        "Maintain butter-smooth 60fps frame rates through virtualized large lists, memoization boundaries, fine-grained state reactivity, and layout thrift.",
      keyTopics: [
        "Virtual List & Table Windowing (@tanstack/virtual, react-window)",
        "Unnecessary Component Re-Render Elimination (React Compiler, memo)",
        "Fine-Grained State Placement (Zustand, Signals) vs Global Context",
        "Throttling & Debouncing High-Frequency Events (Resize, Scroll)",
        "CSS content-visibility: auto & Layout Containment",
      ],
    },
    {
      title: "Edge Caching, CDN Invalidation & Service Workers",
      summary:
        "Cache assets globally at the edge, orchestrate instant page loads with Service Workers, and implement stale-while-revalidate caching headers.",
      keyTopics: [
        "HTTP Cache-Control: immutable, max-age & stale-while-revalidate",
        "Edge CDN Caching & Instant Tag-Based Cache Invalidation",
        "Service Worker Offline Caching Strategies (CacheFirst, NetworkFirst)",
        "Streaming Server-Side Rendering (RSC & HTML Streaming)",
        "Speculation Rules API & Instant Prerendering",
      ],
    },
  ],

  "code-review": [
    {
      title: "Pull Request Sizing & Atomicity Principles",
      summary:
        "Structure changes into small, reviewable atomic increments with single responsibility, comprehensive test fixtures, and crystal-clear PR descriptions.",
      keyTopics: [
        "Small PR Size Limits (< 250 LOC) for Rapid High-Quality Reviews",
        "Single Responsibility Principle (SRP) per Pull Request",
        "Editorial PR Descriptions: Context, Changes & Verification Evidence",
        "Self-Review Before Requesting Peer Feedback",
        "Stacking Diffs & Micro-Branches for Large Features",
      ],
    },
    {
      title: "Automated Quality Gates, Linters & CI Checklists",
      summary:
        "Automate all mechanical checks so human reviewers can focus exclusively on architectural correctness, business logic, and security.",
      keyTopics: [
        "Pre-Commit Hooks & Fast Local Linter Verification",
        "Automated Typecheck & 100% Test Pass Gate Enforcement",
        "Static Analysis, Dead Code Detection & Formatting (Prettier, Biome)",
        "Automated Dependency & Vulnerability Security Checks",
        "CI PR Checklists & Branch Protection Rules",
      ],
    },
    {
      title: "Reviewer Mindset, Empathy & Collaborative Critique",
      summary:
        "Provide constructive, empathetic, and actionable feedback using standardized comment tags, clear rationale, and pair-programming escalation.",
      keyTopics: [
        "Conventional Comments: chore, nit, suggestion, question, blocker",
        "Empathy-Driven Communication & Avoiding Accusatory Phrasing",
        "Explaining the 'Why' Behind Recommendations & Code Samples",
        "Knowing When to Hop on a Quick Pairing Call",
        "Celebrating Great Solutions & Acknowledging Clean Code",
      ],
    },
    {
      title: "Security, OWASP Verification & Edge Case Auditing",
      summary:
        "Rigorously inspect security boundaries: authorization checks, input validation, SQL injection defense, sanitization, and concurrency race conditions.",
      keyTopics: [
        "Multi-Tenant Authorization & Row-Level Security (RLS) Checks",
        "Input Validation & Schema Sanitization Boundaries",
        "Concurrency Race Conditions & Optimistic Locking Checks",
        "Secrets & PII Exposure Audit in Diffs and Tests",
        "Error Handling Gracefulness & Information Leakage Prevention",
      ],
    },
    {
      title: "Review Hygiene, SLA Turnaround & Merge Etiquette",
      summary:
        "Maintain rapid team delivery momentum with fast review turnaround SLAs, clean rebase hygiene, squash commits, and post-merge verification.",
      keyTopics: [
        "Turnaround SLA Budget (< 4-hour initial review response)",
        "Clean Git History: Interactive Rebase vs Squash Merges",
        "Resolving Discussion Threads Responsibly",
        "Post-Merge Verification in Staging & Canary Environments",
        "Continuous Team Review Retrospectives",
      ],
    },
  ],

  "data-engineer": [
    {
      title: "Python, SQL & Data Manipulation Foundations",
      summary:
        "Master advanced SQL window functions, CTEs, indexing, query execution planning, and high-performance Python data libraries (Polars, DuckDB).",
      keyTopics: [
        "Advanced SQL: Window Functions, Recursive CTEs, Pivots",
        "SQL Query Optimization & Execution Plan Profiling",
        "Python Typing, Generators & Async I/O for Pipelines",
        "Polars & DuckDB In-Memory High-Speed Processing",
        "Data Serialization Formats: Parquet, Avro, Arrow, JSON",
      ],
    },
    {
      title: "Data Warehouses & Cloud Analytics Engines",
      summary:
        "Model, store, and query enterprise datasets using modern columnar cloud data warehouses: Snowflake, Google BigQuery, and ClickHouse.",
      keyTopics: [
        "Columnar Storage & Partitioning Strategies",
        "Snowflake Architecture (Micro-Partitions, Virtual Warehouses)",
        "Google BigQuery Slots, Sharding & Clustering",
        "ClickHouse Real-Time Analytical DBMS & MergeTree Engine",
        "Cost Governance & Warehouse Resource Quotas",
      ],
    },
    {
      title: "Data Lakehouses & Open Table Formats",
      summary:
        "Architect modern lakehouse platforms combining data lake scalability with ACID transactions using Apache Iceberg, Delta Lake, and Apache Hudi.",
      keyTopics: [
        "Data Lakes (S3, GCS) vs Warehouses vs Lakehouses",
        "Apache Iceberg Metadata Architecture & Hidden Partitioning",
        "Delta Lake ACID Transactions, Time Travel & Schema Enforcement",
        "Compaction, Z-Ordering & Small File Problem Resolution",
        "Object Storage Object Locking & Lifecycle Rules",
      ],
    },
    {
      title: "Batch Data Processing with Apache Spark",
      summary:
        "Process massive distributed datasets using Apache Spark DataFrames, Catalyst optimizer, Tungsten execution engine, and cluster tuning.",
      keyTopics: [
        "PySpark DataFrames & Spark SQL",
        "Catalyst Optimizer, Physical Plans & Broadcast Joins",
        "Shuffle Partitions, Skew Remediation & Memory Management",
        "Spark on Kubernetes & Databricks Clusters",
        "Optimizing Parquet Read/Write Throughput",
      ],
    },
    {
      title: "Real-Time Streaming Architectures",
      summary:
        "Design low-latency event-driven data streaming pipelines with Apache Kafka, Redpanda, Apache Flink, and stream-table duality.",
      keyTopics: [
        "Apache Kafka Topics, Partitions, Consumer Groups & Brokers",
        "Schema Registry (Avro, Protobuf) & Schema Evolution",
        "Apache Flink State Management, Checkpoints & Watermarks",
        "Exactly-Once Processing Semantics (EOS)",
        "Change Data Capture (CDC) with Debezium",
      ],
    },
    {
      title: "Data Pipeline Orchestration & Workflow Engines",
      summary:
        "Orchestrate complex DAG data pipelines with automated scheduling, backfilling, retries, and monitoring using Apache Airflow and Dagster.",
      keyTopics: [
        "DAG Design Best Practices & Dynamic DAG Generation",
        "Apache Airflow Operators, Sensors, TaskGroups & CeleryExecutor",
        "Dagster Asset-Based Orchestration & Software-Defined Assets",
        "Automated Partition Backfills & Catchup Mechanics",
        "Idempotent Pipeline Runs & SLA Alerting",
      ],
    },
    {
      title: "Data Modeling & Transformation with dbt",
      summary:
        "Transform raw bronze data into clean gold dimensional models using dbt (data build tool), Jinja templating, and Kimball dimensional design.",
      keyTopics: [
        "Kimball Dimensional Modeling: Facts, Dimensions, Star / Snowflake Schema",
        "dbt Core & dbt Cloud Workflows (Models, Seeds, Snapshots)",
        "Slowly Changing Dimensions (SCD Type 1 vs Type 2)",
        "Modular Jinja Macros & Incremental Materializations",
        "dbt Docs, Column Lineage & Catalog Generation",
      ],
    },
    {
      title: "Data Quality, Testing & Governance",
      summary:
        "Ensure data integrity, detect anomalies, track end-to-end data lineage, and enforce security policies with Great Expectations and OpenLineage.",
      keyTopics: [
        "Automated Data Contracts & Assertion Testing (Great Expectations, Soda)",
        "End-to-End Data Lineage Tracking with OpenLineage & Marquez",
        "Data Cataloging & Metadata Search (Amundsen, DataHub)",
        "PII Data Masking, Tokenization & GDPR/HIPAA Compliance",
        "Anomaly Detection for Row Counts, Nulls & Schema Drift",
      ],
    },
  ],

  mlops: [
    {
      title: "MLOps Lifecycle & Production ML Foundations",
      summary:
        "Understand the end-to-end machine learning operational lifecycle: repeatability, reproducibility, technical debt in ML, and MLOps maturity levels.",
      keyTopics: [
        "Hidden Technical Debt in Machine Learning Systems",
        "MLOps Maturity Levels (Manual, Automated Pipelines, CI/CD-CD)",
        "Reproducibility Across Data, Code & Model Artifacts",
        "Model Packaging Standards (ONNX, TorchScript, MLmodel)",
        "Offline vs Online Evaluation Metrics",
      ],
    },
    {
      title: "Experiment Tracking & Model Registry",
      summary:
        "Track hyperparameters, code versions, metrics, and models systematically using MLflow, Weights & Biases, and model registries.",
      keyTopics: [
        "Experiment Logging: Hyperparameters, Loss Curves, Artifacts",
        "MLflow Tracking Server, Runs & Model Registry",
        "Weights & Biases (W&B) Sweeps & Distributed Runs",
        "Model Versioning, Staging, Production Promotion & Archival",
        "Artifact Storage Backends (S3, GCS) with Checkpoint Versioning",
      ],
    },
    {
      title: "Data Versioning & Feature Stores",
      summary:
        "Version training datasets alongside code with DVC and serve consistent offline and low-latency online features with Feast feature stores.",
      keyTopics: [
        "Data Version Control (DVC) with Git Integration",
        "Feature Store Architecture: Offline (S3/BigQuery) vs Online (Redis)",
        "Feast Feature Store Definitions, Entities & Views",
        "Point-in-Time Correct Joins to Prevent Data Leakage",
        "Feature Drift Auditing & Real-Time Transformation",
      ],
    },
    {
      title: "Continuous Integration & Deployment for ML (CI/CD for ML)",
      summary:
        "Automate model re-training, automated testing, quality gates, and deployment pipelines using GitHub Actions and CML.",
      keyTopics: [
        "Continuous Machine Learning (CML) PR Automation",
        "Automated Model Smoke Tests & Minimum Accuracy Gates",
        "Data Integrity Checks in Training Pipelines",
        "Automated Model Artifact Dockerization",
        "GitOps Workflows for ML Deployment (ArgoCD)",
      ],
    },
    {
      title: "Distributed Training & Workflow Orchestration",
      summary:
        "Scale training across multi-node GPU clusters using Kubeflow Pipelines, Ray Train, and distributed data-parallel frameworks.",
      keyTopics: [
        "Kubeflow Pipelines (KFP) & Components on Kubernetes",
        "Ray Core & Ray Train Distributed Scaling",
        "PyTorch DistributedDataParallel (DDP) & FSDP",
        "GPU Utilization Monitoring & Spot Instance Fault-Tolerance",
        "Hyperparameter Optimization with Optuna & Ray Tune",
      ],
    },
    {
      title: "Production Model Serving & Low-Latency Inference",
      summary:
        "Deploy models for high-throughput, sub-10ms real-time inference using Triton Inference Server, TorchServe, FastAPI, and vLLM.",
      keyTopics: [
        "NVIDIA Triton Inference Server (Dynamic Batching, Concurrent Models)",
        "TorchServe & FastAPI Asynchronous Prediction Endpoints",
        "Model Quantization: TensorRT, ONNX Runtime Optimization",
        "Autoscaling on Kubernetes with KEDA GPU Metrics",
        "A/B Testing, Canary Rollouts & Shadow Deployments",
      ],
    },
    {
      title: "Model Monitoring, Drift Detection & Observability",
      summary:
        "Detect data drift, concept drift, feature distribution skew, and latency regressions in real-time inference traffic.",
      keyTopics: [
        "Data Drift vs Concept Drift (KS-Test, PSI, Wasserstein Distance)",
        "Evidently AI & Arize Phoenix Production Monitoring",
        "Payload Logging & Ground Truth Delayed Label Ingestion",
        "Outlier & Anomaly Detection on Input Features",
        "Prometheus Metrics for Model Latency, Throughput & Memory",
      ],
    },
    {
      title: "ML Governance, Security & Fairness Auditing",
      summary:
        "Enforce model explainability, bias auditing, compliance documentation, model cards, and adversarial defense.",
      keyTopics: [
        "Model Explainability with SHAP (Shapley Additive Explanations) & LIME",
        "Fairness Metrics & Demographic Parity Auditing (Fairlearn)",
        "Standardized Model Cards & Compliance Audit Trails",
        "Model Security: Adversarial Input Defense & Model Extraction Protection",
        "Automated Model Retraining Triggers & Rollback Runbooks",
      ],
    },
  ],

  "ai-agents": [
    {
      title: "Agent Foundations, Cognitive Loops & ReAct",
      summary:
        "Understand autonomous agent cognitive architectures: Reason + Act (ReAct), Plan-and-Solve, Reflexion, and deterministic loop termination.",
      keyTopics: [
        "ReAct: Reason, Act, Observe Loop Mechanics",
        "Plan-and-Solve & Decomposition Strategies",
        "Reflection & Self-Correction Feedback Loops",
        "Loop Termination Safeguards & Max-Step Limits",
        "Deterministic Execution vs Stochastic Agent Decisions",
      ],
    },
    {
      title: "Tool Calling, Schema Contracts & Sandboxing",
      summary:
        "Equip agents with external tools using standard JSON Schemas, OpenAPI definitions, strict type validators, and isolated sandbox execution.",
      keyTopics: [
        "OpenAPI & JSON Schema Tool Definitions",
        "Pydantic & Zod Strict Output Parsing for Tool Calls",
        "Handling Tool Call Errors & Providing Feedback to Agent",
        "Isolated Sandboxes (Docker, Firecracker, WASM) for Untrusted Code",
        "Idempotent Tool Execution & Side-Effect Safeguards",
      ],
    },
    {
      title: "Context Management, Memory & Knowledge Retrieval",
      summary:
        "Equip agents with short-term conversational context, episodic memory, semantic recall, and dynamic context window pruning.",
      keyTopics: [
        "Short-Term Working Memory vs Long-Term Episodic Memory",
        "Conversation Summarization & Window Sliding",
        "Semantic Memory via Vector Database Retrieval (pgvector, Chroma)",
        "Entity Extraction & User Preference Memory Stores",
        "Context Window Token Budgets & Pruning Algorithms",
      ],
    },
    {
      title: "Multi-Agent Orchestration & Supervisor Architectures",
      summary:
        "Design collaborative multi-agent networks: Supervisor-Worker hierarchies, debate networks, and specialized subagent swarms with LangGraph and CrewAI.",
      keyTopics: [
        "LangGraph StateGraph & Conditional Routing Nodes",
        "Supervisor-Worker Patterns & Delegation Protocols",
        "CrewAI Hierarchical Processes & Agent Roles",
        "Multi-Agent Consensus & Adversarial Debate",
        "Shared State Synchronization & Conflict Resolution",
      ],
    },
    {
      title: "Planning, Tree-of-Thought & Autonomous Problem Solving",
      summary:
        "Implement advanced reasoning algorithms: Tree-of-Thought (ToT), Graph-of-Thought, Monte Carlo Tree Search, and backtrack exploration.",
      keyTopics: [
        "Tree-of-Thought (ToT) Exploration & Branch Evaluation",
        "Backtracking on Dead Ends & Error Recovery",
        "Hierarchical Task Network (HTN) Planning",
        "Dynamic Re-Planning Based on Environment Feedback",
        "Goal Verification & Stop-Condition Validation",
      ],
    },
    {
      title: "Human-in-the-Loop Safeguards & Escalation Gates",
      summary:
        "Integrate human authorization gates for sensitive actions, permission tiering, and graceful human escalation protocols.",
      keyTopics: [
        "Human-in-the-Loop (HITL) Interruption & Approval Gates",
        "Tiered Action Permissions (Read-Only vs Destructive Write)",
        "Agent Resumption from Suspended State (Durable Workflows)",
        "Audit Logging of Agent Decisions, Thoughts & Tool Invocations",
        "Emergency Stop Kill-Switches & Blast Radius Containment",
      ],
    },
    {
      title: "Agent Evaluation, Benchmarking & Observability",
      summary:
        "Benchmark agent autonomy, tool selection accuracy, task completion rates, and trace production execution with modern telemetry.",
      keyTopics: [
        "Agent Benchmarks: GAIA, SWE-bench, ToolBench",
        "Tool Selection Accuracy & Argument Hallucination Rates",
        "Task Completion Success Rate & Step Efficiency",
        "OpenInference & OpenTelemetry Spans for Agent Tracing",
        "Langfuse, Arize Phoenix & Agent Run Observability",
      ],
    },
  ],

  "prompt-engineering": [
    {
      title: "Prompt Anatomy, Core Principles & Zero-Shot Learning",
      summary:
        "Master foundational prompt structuring: clear directives, role prompting, context framing, delimiters, and zero-shot baseline techniques.",
      keyTopics: [
        "Prompt Structure: Instruction, Context, Input, Output Format",
        "Role Prompting & System Framing",
        "Markdown Delimiters & Tagged Sectioning (XML / Markdown)",
        "Direct & Explicit Guidance vs Ambiguous Instructions",
        "Zero-Shot Baseline Formulation",
      ],
    },
    {
      title: "In-Context Learning & Few-Shot Demonstration",
      summary:
        "Steer model outputs with carefully curated few-shot examples, distribution calibration, diverse representations, and edge-case demos.",
      keyTopics: [
        "Few-Shot Exemplar Selection & Diversity",
        "Label Distribution Calibration & Class Imbalance Defense",
        "Order Effects & Recency Bias in In-Context Examples",
        "Edge-Case & Negative Example Inclusion",
        "Dynamic Few-Shot Retrieval via Vector Similarity",
      ],
    },
    {
      title: "Reasoning Scaffolds: Chain-of-Thought & Step-Back",
      summary:
        "Elicit complex multi-step reasoning using Chain-of-Thought (CoT), Least-to-Most decomposition, Step-Back abstraction, and Self-Consistency.",
      keyTopics: [
        "Manual vs Zero-Shot Chain-of-Thought ('Think step by step')",
        "Self-Consistency Sampling & Majority Voting",
        "Step-Back Prompting for High-Level Principle Abstraction",
        "Least-to-Most Sub-Problem Decomposition",
        "Scratchpads & Internal Reasoning Blocks",
      ],
    },
    {
      title: "Constrained Decoding & Structured Output Schemas",
      summary:
        "Guarantee deterministic parseable responses using JSON Mode, JSON Schema enforcement, Pydantic data validation, and grammar constraints.",
      keyTopics: [
        "Constrained Generation via JSON Schema & Pydantic",
        "OpenAI & Anthropic Structured Output Contracts",
        "Grammar-Guided Decoding (GBNF, Outlines)",
        "Error Self-Correction & Re-Prompting on Parse Failures",
        "Tabular, CSV & Custom DSL Output Formatting",
      ],
    },
    {
      title: "Context Window Management & Needle Retrieval",
      summary:
        "Maximize recall in large context windows (128k - 1M tokens), counter Lost-in-the-Middle decay, and compress extraneous tokens.",
      keyTopics: [
        "Lost-in-the-Middle Attention Degradation & Mitigation",
        "Needle-in-a-Haystack Placement Strategies",
        "Token Count Budgeting & Optimization (LLMLingua)",
        "Prompt Caching Strategies (Anthropic Cache Control, OpenAI)",
        "Structured XML Document Wrapping for Multi-Doc Contexts",
      ],
    },
    {
      title: "Prompt Security, Adversarial Hardening & Defense",
      summary:
        "Harden production prompts against prompt injection, system prompt extraction, indirect injection, and jailbreak exploits.",
      keyTopics: [
        "Direct Prompt Injection & System Instruction Override Defense",
        "Indirect Prompt Injection via Untrusted Web / RAG Documents",
        "System Prompt Exfiltration & Leakage Mitigation",
        "Dual LLM Architecture (Privileged vs Quarantined)",
        "Adversarial Red-Teaming & Automated Vulnerability Probing",
      ],
    },
    {
      title: "Automated Prompt Optimization & Programmatic Frameworks",
      summary:
        "Systematically optimize and compile prompts using DSPy programmatic prompt engineering, teleprompters, and automated eval loops.",
      keyTopics: [
        "DSPy: Programming Models Instead of Prompting Models",
        "Signatures, Modules & Teleprompter Optimizers (MIPRO, BootstrapFewShot)",
        "Automated Metric-Driven Prompt Compilation",
        "LLM-as-a-Judge Evaluation Suites for Prompts",
        "Continuous Versioning & Git-Based Prompt Management",
      ],
    },
  ],
};

function generateDefaultCurriculum(title: string): CurriculumItem[] {
  return [
    {
      title: `${title} Foundations & Core Principles`,
      summary: `Understand foundational concepts, architectural models, and core prerequisites necessary to master ${title}.`,
      keyTopics: [
        "Core Terminology",
        "Underlying Architecture",
        "Prerequisite Knowledge",
        "Mental Models",
      ],
    },
    {
      title: `Environment Setup & Tooling for ${title}`,
      summary: `Configure a production-ready developer environment, toolchains, dependency managers, and linters for ${title}.`,
      keyTopics: [
        "Development Environment",
        "CLI & Package Tools",
        "Configuration Best Practices",
        "IDE Setup",
      ],
    },
    {
      title: `Core Implementation & Practical Patterns`,
      summary: `Learn hands-on implementation patterns, canonical idioms, and day-to-day practical workflows in ${title}.`,
      keyTopics: [
        "Standard Workflows",
        "Idiomatic Patterns",
        "Component/Module Design",
        "Common Algorithms",
      ],
    },
    {
      title: `Ecosystem, Libraries & Integrations`,
      summary: `Survey essential third-party libraries, ecosystem tools, and integration points commonly paired with ${title}.`,
      keyTopics: [
        "Top Ecosystem Packages",
        "Integration Patterns",
        "APIs & Interoperability",
        "Data Formats",
      ],
    },
    {
      title: `Testing, Debugging & Quality Assurance`,
      summary: `Apply automated unit, integration, and end-to-end testing strategies to verify code correctness in ${title}.`,
      keyTopics: [
        "Unit Testing",
        "Mocking & Fixtures",
        "Integration Validation",
        "Debugging Techniques",
      ],
    },
    {
      title: `Performance Tuning & Optimization`,
      summary: `Diagnose bottlenecks, analyze memory and CPU consumption, and optimize throughput and latency in ${title}.`,
      keyTopics: [
        "Profiling & Metrics",
        "Memory Optimization",
        "Latency Reduction",
        "Caching Strategies",
      ],
    },
    {
      title: `Security, Hardening & Vulnerability Defense`,
      summary: `Identify common security risks, attack surfaces, authentication patterns, and defensive safeguards in ${title}.`,
      keyTopics: [
        "Threat Modeling",
        "Input Validation",
        "Credential Management",
        "Secure Defaults",
      ],
    },
    {
      title: `Production Deployment & Maintenance`,
      summary: `Deploy applications reliably using CI/CD pipelines, containerization, observability monitoring, and rollback strategies.`,
      keyTopics: [
        "CI/CD Pipelines",
        "Container Deployments",
        "Monitoring & Alerts",
        "Maintenance & Upgrades",
      ],
    },
  ];
}

export function getCatalogRoadmapChapters(roadmapId: string, roadmapTitle: string): ComputedRow[] {
  const normalizedId = roadmapId.toLowerCase().trim();
  const strippedId = normalizedId.replace(/^skill-/, "").replace(/^best-practice-/, "");

  const items: CurriculumItem[] =
    CURATED_ROADMAPS[normalizedId] ||
    CURATED_ROADMAPS[strippedId] ||
    (normalizedId === "cloud" || strippedId === "cloud" ? CURATED_ROADMAPS["aws"] : undefined) ||
    generateDefaultCurriculum(roadmapTitle);

  return items.map((item, idx) => {
    const rowNum = idx + 1;
    const startP = idx * 10 + 1;
    const endP = startP + 9;

    return {
      id: `catalog-row-${roadmapId}-${rowNum}`,
      row: rowNum,
      photo_index: 1,
      box_2d: [100, 100, 900, 900],
      merchant: item.title,
      date: null,
      time: null,
      item_count: item.keyTopics.length,
      printed_total: null,
      handwritten_tip: null,
      final_total: null,
      currency: "USD",
      tax: null,
      tax_label: null,
      category: "Other",
      card_last4: null,
      confidence: {
        merchant: 1,
        date: 1,
        printed_total: 1,
        handwritten_tip: 1,
        currency: 1,
        tax: 1,
      },
      flags: [],
      // Chapter metadata
      chapter_number: rowNum,
      chapter_title: item.title,
      summary: item.summary,
      key_topics: item.keyTopics,
      start_page: startP,
      end_page: endP,
      word_count: 1400,
      is_explicit_chapter: true,
      // ComputedRow attributes
      code_calculated_total: 0,
      tip_mismatch: false,
      effective_currency: "USD",
      is_foreign: false,
      converted_main_total: null,
      all_flags: [],
      needs_check: false,
      primary_flag_label: null,
    };
  });
}
