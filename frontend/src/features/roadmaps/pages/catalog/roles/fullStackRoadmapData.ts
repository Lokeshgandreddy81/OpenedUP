export type FullStackRoadmapStatus = "personal" | "alternative" | "optional";

export interface FullStackRoadmapNode {
  id: string;
  title: string;
  status?: FullStackRoadmapStatus;
  roadmapId?: string;
  projectIdea?: boolean;
}

export interface FullStackRoadmapGroup {
  id: string;
  parent?: FullStackRoadmapNode;
  items: FullStackRoadmapNode[];
}

export interface FullStackRoadmapStage {
  id: string;
  node: FullStackRoadmapNode;
  left?: FullStackRoadmapGroup[];
  right?: FullStackRoadmapGroup[];
  noteAfter?: string;
  projectIdea?: string;
}

export interface FullStackRoadmapSection {
  id: string;
  title?: string;
  stages: FullStackRoadmapStage[];
}

export interface FullStackRoadmapLink {
  label: string;
  roadmapId: string;
}

export const FULLSTACK_MARKERS: Array<{
  status: FullStackRoadmapStatus;
  label: string;
}> = [
  { status: "personal", label: "Recommended" },
  { status: "alternative", label: "Alternative" },
  { status: "optional", label: "Flexible order" },
];

export const FULLSTACK_RELATED_ROADMAPS: FullStackRoadmapLink[] = [
  { label: "Frontend", roadmapId: "frontend" },
  { label: "Backend", roadmapId: "backend" },
  { label: "DevOps", roadmapId: "devops" },
  { label: "React", roadmapId: "skill-react" },
  { label: "Node.js", roadmapId: "skill-nodejs" },
  { label: "TypeScript", roadmapId: "skill-typescript" },
  { label: "PostgreSQL", roadmapId: "postgresql" },
  { label: "Docker", roadmapId: "skill-docker" },
];

export const FULLSTACK_CONTINUE_LEARNING: FullStackRoadmapLink[] = [
  { label: "System Design", roadmapId: "skill-system-design" },
  { label: "Software Architect", roadmapId: "software-architect" },
  { label: "DevOps", roadmapId: "devops" },
  { label: "AWS", roadmapId: "best-practice-aws" },
  { label: "API Security", roadmapId: "best-practice-api-security" },
];

const slug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const n = (
  title: string,
  status?: FullStackRoadmapStatus,
  roadmapId?: string,
  projectIdea?: boolean
): FullStackRoadmapNode => ({
  id: slug(title),
  title,
  status,
  roadmapId,
  projectIdea,
});

const g = (
  items: FullStackRoadmapNode[],
  parent?: FullStackRoadmapNode
): FullStackRoadmapGroup => ({
  id: slug(parent?.title ?? items[0]?.title ?? "group"),
  parent,
  items,
});

const stage = (
  title: string,
  options: Omit<FullStackRoadmapStage, "id" | "node"> & {
    status?: FullStackRoadmapStatus;
    roadmapId?: string;
  } = {}
): FullStackRoadmapStage => {
  const { status, roadmapId, ...rest } = options;

  return {
    id: slug(title),
    node: n(title, status, roadmapId),
    ...rest,
  };
};

const FOUNDATIONS: FullStackRoadmapSection = {
  id: "foundations",
  title: "Web Foundations & Core Language",
  stages: [
    stage("Internet & Web Protocols", {
      status: "personal",
      left: [
        g(
          [
            n("DNS & Domain Names", "personal"),
            n("HTTP/1.1 vs HTTP/2 & HTTP/3", "personal"),
            n("SSL/TLS Handshake", "personal"),
            n("WebSockets & SSE"),
          ],
          n("Protocols")
        ),
      ],
      right: [
        g(
          [
            n("Browser Rendering Pipeline", "personal"),
            n("DOM & CSSOM Trees"),
            n("Client-Server Model", "personal"),
            n("Hosting & CDNs"),
          ],
          n("Browser Mechanics")
        ),
      ],
    }),
    stage("HTML5 Semantic Structure", {
      status: "personal",
      left: [
        g([
          n("Semantic Elements", "personal"),
          n("Forms & Native Validation", "personal"),
          n("SEO Basics & Meta Tags"),
        ]),
      ],
      right: [
        g([
          n("WCAG 2.1 Guidelines", "personal"),
          n("WAI-ARIA Attributes"),
          n("Keyboard Accessibility"),
        ]),
      ],
      projectIdea: "Checkpoint — Accessible Multi-Page Semantic Site",
    }),
    stage("CSS3 Layouts & Responsive Design", {
      status: "personal",
      left: [
        g(
          [
            n("Box Model & Specificity", "personal"),
            n("Flexbox Layouts", "personal"),
            n("CSS Grid Systems", "personal"),
            n("Responsive Breakpoints", "personal"),
          ],
          n("Layout Engines")
        ),
      ],
      right: [
        g(
          [
            n("Tailwind CSS", "personal"),
            n("CSS Custom Properties (Variables)", "personal"),
            n("Transitions & Animations"),
            n("CSS Modules & BEM"),
          ],
          n("Modern Styling")
        ),
      ],
    }),
    stage("JavaScript (ES6+)", {
      status: "personal",
      roadmapId: "skill-javascript",
      left: [
        g(
          [
            n("Closures & Lexical Scope", "personal"),
            n("Prototypes & Inheritance"),
            n("Destructuring & Spread Operator", "personal"),
            n("ES Modules (import/export)", "personal"),
          ],
          n("Language Mechanics")
        ),
      ],
      right: [
        g(
          [
            n("Promises & Async / Await", "personal"),
            n("Event Loop & Microtasks", "personal"),
            n("Fetch API & Error Handling", "personal"),
            n("DOM Events & Event Delegation"),
          ],
          n("Asynchronous Control")
        ),
      ],
      projectIdea: "Checkpoint — Interactive Single-Page Application",
    }),
    stage("TypeScript", {
      status: "personal",
      roadmapId: "skill-typescript",
      left: [
        g([
          n("Static Types & Inference", "personal"),
          n("Interfaces vs Type Aliases", "personal"),
          n("Union & Intersection Types"),
        ]),
      ],
      right: [
        g([
          n("Generics", "personal"),
          n("Utility Types (Partial, Pick, Omit)", "personal"),
          n("tsconfig.json & Strict Mode", "personal"),
        ]),
      ],
    }),
    stage("Git & GitHub", {
      status: "personal",
      roadmapId: "skill-git-github",
      left: [
        g(
          [
            n("CLI Basics (add, commit, push)", "personal"),
            n("Branching & Stashing", "personal"),
            n("Interactive Rebase & Conflicts", "personal"),
          ],
          n("Git Fundamentals")
        ),
      ],
      right: [
        g(
          [
            n("GitHub PRs & Code Reviews", "personal"),
            n("Trunk-Based Development", "personal"),
            n("Merge vs Squash vs Rebase"),
          ],
          n("Collaboration Workflow")
        ),
      ],
      projectIdea: "Checkpoint — Collaborative Open-Source Contribution",
    }),
    stage("Package Managers & Build Tools", {
      status: "personal",
      left: [
        g([n("npm", "personal"), n("pnpm", "personal"), n("yarn"), n("Lockfiles & SemVer")]),
      ],
      right: [
        g([
          n("Vite", "personal"),
          n("ESBuild / Rollup"),
          n("ESLint & Prettier", "personal"),
          n("Module Bundling Concepts"),
        ]),
      ],
    }),
  ],
};

const FRONTEND_FRAMEWORKS: FullStackRoadmapSection = {
  id: "frontend-frameworks",
  title: "Frontend Meta-Frameworks & State",
  stages: [
    stage("React 19", {
      status: "personal",
      roadmapId: "skill-react",
      left: [
        g(
          [
            n("Component Architecture", "personal"),
            n("JSX & Pure Functions", "personal"),
            n("Props & State Flow", "personal"),
            n("Virtual DOM & Reconciliation"),
          ],
          n("React Core")
        ),
      ],
      right: [
        g(
          [
            n("useState & useEffect", "personal"),
            n("useRef & useMemo", "personal"),
            n("Custom Hooks", "personal"),
            n("Context API"),
          ],
          n("Hooks & Lifecycle")
        ),
      ],
    }),
    stage("Next.js (App Router)", {
      status: "personal",
      roadmapId: "skill-nextjs",
      left: [
        g(
          [
            n("Server-Side Rendering (SSR)", "personal"),
            n("Static Site Generation (SSG)", "personal"),
            n("Incremental Static Regeneration (ISR)", "personal"),
          ],
          n("Rendering Strategies")
        ),
      ],
      right: [
        g(
          [
            n("React Server Components (RSC)", "personal"),
            n("Server Actions & Mutations", "personal"),
            n("Routing & Layouts", "personal"),
            n("Route Handlers & Middleware", "personal"),
          ],
          n("App Router Architecture")
        ),
      ],
      projectIdea: "Checkpoint — Full-Stack Next.js App with Server Actions",
    }),
    stage("State Management & Server Cache", {
      status: "personal",
      left: [
        g([
          n("Zustand", "personal"),
          n("Redux Toolkit", "alternative"),
          n("Context API for UI State"),
        ]),
      ],
      right: [
        g([
          n("TanStack Query (React Query)", "personal"),
          n("Optimistic Updates", "personal"),
          n("Server State Invalidation", "personal"),
        ]),
      ],
    }),
  ],
};

const BACKEND_ARCHITECTURE: FullStackRoadmapSection = {
  id: "backend-architecture",
  title: "Backend Services, APIs & Databases",
  stages: [
    stage("Node.js & Server Runtimes", {
      status: "personal",
      roadmapId: "skill-nodejs",
      left: [
        g(
          [
            n("Node.js Event Loop", "personal"),
            n("Async I/O & Libuv", "personal"),
            n("Bun & Node Runtime Differences"),
          ],
          n("Runtime Mechanics")
        ),
      ],
      right: [
        g(
          [
            n("File System (fs/promises)", "personal"),
            n("Streams & Buffers", "personal"),
            n("Node Process & Environment Variables"),
          ],
          n("Core APIs")
        ),
      ],
    }),
    stage("Express & Fastify", {
      status: "personal",
      left: [
        g([n("Express.js", "personal"), n("Fastify", "personal"), n("NestJS", "alternative")]),
      ],
      right: [
        g([
          n("Routing & Route Handlers", "personal"),
          n("Middleware Pipelines", "personal"),
          n("Centralized Error Handling", "personal"),
          n("Request Validation with Zod", "personal"),
        ]),
      ],
      projectIdea: "Checkpoint — Production RESTful API with Fastify",
    }),
    stage("API Design & Data Protocols", {
      status: "personal",
      roadmapId: "skill-api-design",
      left: [
        g(
          [
            n("RESTful Architecture Guidelines", "personal"),
            n("HTTP Status Codes & Headers", "personal"),
            n("GraphQL (Queries & Mutations)", "alternative"),
            n("WebSockets & gRPC"),
          ],
          n("API Paradigms")
        ),
      ],
      right: [
        g(
          [
            n("OpenAPI / Swagger Specs", "personal"),
            n("Contract-First API Design", "personal"),
            n("Pagination (Cursor vs Offset)", "personal"),
            n("Versioning Strategies"),
          ],
          n("Contracts & Tooling")
        ),
      ],
    }),
    stage("PostgreSQL & Relational Data", {
      status: "personal",
      roadmapId: "postgresql",
      left: [
        g(
          [
            n("Relational Schema Design", "personal"),
            n("Primary & Foreign Keys", "personal"),
            n("Indexes (B-Tree, GIN, Partial)", "personal"),
            n("Normalization & Denormalization"),
          ],
          n("Schema & Storage")
        ),
      ],
      right: [
        g(
          [
            n("Complex Joins & Subqueries", "personal"),
            n("ACID Transactions & Isolation", "personal"),
            n("EXPLAIN ANALYZE Performance Tuning", "personal"),
          ],
          n("Queries & Performance")
        ),
      ],
    }),
    stage("Database ORMs & Migrations", {
      status: "personal",
      left: [
        g([
          n("Prisma ORM", "personal"),
          n("Drizzle ORM", "personal"),
          n("Kysely / TypeORM", "alternative"),
        ]),
      ],
      right: [
        g([
          n("Schema Migrations in CI", "personal"),
          n("Database Seeding Scripts", "personal"),
          n("Connection Pooling & PgBouncer", "personal"),
        ]),
      ],
      projectIdea: "Checkpoint — Full-Featured CRUD App with PostgreSQL & Drizzle",
    }),
    stage("Redis & In-Memory Caching", {
      status: "personal",
      roadmapId: "skill-redis",
      left: [
        g([
          n("Redis Data Structures", "personal"),
          n("Cache-Aside Pattern", "personal"),
          n("Write-Through & Write-Back"),
        ]),
      ],
      right: [
        g([
          n("TTL & Eviction Policies", "personal"),
          n("Distributed Rate Limiting", "personal"),
          n("Session Caching & Token Stores", "personal"),
          n("Redis Pub/Sub"),
        ]),
      ],
    }),
  ],
};

const SECURITY_AND_TESTING: FullStackRoadmapSection = {
  id: "security-and-testing",
  title: "Security, Authentication & Testing",
  stages: [
    stage("Authentication & Authorization", {
      status: "personal",
      roadmapId: "best-practice-api-security",
      left: [
        g(
          [
            n("JWT Signing & Verification", "personal"),
            n("Refresh Token Rotation", "personal"),
            n("HttpOnly, Secure, SameSite Cookies", "personal"),
          ],
          n("Token Management")
        ),
      ],
      right: [
        g(
          [
            n("OAuth 2.0 & OpenID Connect", "personal"),
            n("Role-Based Access Control (RBAC)", "personal"),
            n("Passkeys & WebAuthn"),
          ],
          n("Identity & Access")
        ),
      ],
      projectIdea: "Checkpoint — Hardened Authentication & RBAC System",
    }),
    stage("Web Security & Hardening", {
      status: "personal",
      roadmapId: "best-practice-api-security",
      left: [
        g(
          [
            n("OWASP Top 10 Defenses", "personal"),
            n("SQL Injection Mitigation", "personal"),
            n("XSS & CSRF Prevention", "personal"),
          ],
          n("Threat Prevention")
        ),
      ],
      right: [
        g(
          [
            n("Content Security Policy (CSP)", "personal"),
            n("CORS Configuration", "personal"),
            n("Helmet.js Security Headers", "personal"),
            n("Input Sanitization & Schema Validation", "personal"),
          ],
          n("Security Headers")
        ),
      ],
    }),
    stage("Automated Testing & QA", {
      status: "personal",
      left: [
        g(
          [
            n("Vitest / Jest Unit Testing", "personal"),
            n("API Integration Tests (Supertest)", "personal"),
            n("Mocking & Test Fixtures", "personal"),
          ],
          n("Unit & Integration")
        ),
      ],
      right: [
        g(
          [
            n("Playwright E2E Automation", "personal"),
            n("Component Testing", "personal"),
            n("Test Containers for Postgres/Redis", "personal"),
          ],
          n("End-to-End & Containers")
        ),
      ],
      projectIdea: "Checkpoint — Automated Test Suite with 100% CI Verification",
    }),
  ],
};

const DEVOPS_AND_DEPLOYMENT: FullStackRoadmapSection = {
  id: "devops-and-deployment",
  title: "DevOps, Cloud & System Scalability",
  stages: [
    stage("Linux Administration", {
      status: "personal",
      roadmapId: "skill-linux",
      left: [
        g([
          n("Bash Shell Commands", "personal"),
          n("File Permissions & SSH Keys", "personal"),
          n("Process Management (systemd)", "personal"),
        ]),
      ],
      right: [
        g([
          n("Network Tools (curl, netstat, lsof)", "personal"),
          n("Environment Variables & Profiles", "personal"),
          n("Crontab & Background Jobs"),
        ]),
      ],
    }),
    stage("Docker & Containerization", {
      status: "personal",
      roadmapId: "skill-docker",
      left: [
        g(
          [
            n("Docker Engine & Images", "personal"),
            n("Multi-Stage Dockerfiles", "personal"),
            n("Layer Caching & .dockerignore", "personal"),
          ],
          n("Container Basics")
        ),
      ],
      right: [
        g(
          [
            n("Docker Compose Services", "personal"),
            n("Container Networking & Volumes", "personal"),
            n("Non-Root Security Hardening", "personal"),
          ],
          n("Compose & Networking")
        ),
      ],
      projectIdea: "Checkpoint — Multi-Container Topology with Docker Compose",
    }),
    stage("CI/CD Automation", {
      status: "personal",
      roadmapId: "devops",
      left: [
        g([
          n("GitHub Actions Workflows", "personal"),
          n("Automated Lint & Typecheck Gates", "personal"),
          n("Automated Test Runners", "personal"),
        ]),
      ],
      right: [
        g([
          n("Docker Image Build & Push", "personal"),
          n("Secrets & Environment Storage", "personal"),
          n("Zero-Downtime Deployment Triggers", "personal"),
        ]),
      ],
    }),
    stage("Cloud Infrastructure & Hosting", {
      status: "personal",
      roadmapId: "best-practice-aws",
      left: [
        g(
          [
            n("Vercel / Cloudflare Edge Hosting", "personal"),
            n("AWS EC2 & ECS Containers", "personal"),
            n("Serverless Functions & Lamdas"),
          ],
          n("Compute Providers")
        ),
      ],
      right: [
        g(
          [
            n("AWS S3 Object Storage", "personal"),
            n("CloudFront CDN Distribution", "personal"),
            n("Managed Postgres (RDS / Supabase / Neon)", "personal"),
          ],
          n("Cloud Storage & CDN")
        ),
      ],
    }),
    stage("Observability & System Scalability", {
      status: "personal",
      roadmapId: "skill-system-design",
      left: [
        g(
          [
            n("Structured Logging (Pino)", "personal"),
            n("OpenTelemetry Distributed Tracing", "personal"),
            n("Sentry Error Monitoring", "personal"),
          ],
          n("Telemetry")
        ),
      ],
      right: [
        g(
          [
            n("Horizontal Autoscaling", "personal"),
            n("Reverse Proxies & Nginx Load Balancing", "personal"),
            n("Message Queues (RabbitMQ / BullMQ)"),
          ],
          n("Scaling & Architecture")
        ),
      ],
      projectIdea: "Checkpoint — Production Full-Stack Deployment with Telemetry",
    }),
  ],
};

export const FULLSTACK_SECTIONS: FullStackRoadmapSection[] = [
  FOUNDATIONS,
  FRONTEND_FRAMEWORKS,
  BACKEND_ARCHITECTURE,
  SECURITY_AND_TESTING,
  DEVOPS_AND_DEPLOYMENT,
];