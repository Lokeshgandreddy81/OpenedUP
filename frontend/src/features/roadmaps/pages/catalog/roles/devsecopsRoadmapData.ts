import type {
  RoleRoadmapStatus,
  RoleRoadmapNode,
  RoleRoadmapGroup,
  RoleRoadmapStage,
  RoleRoadmapSection,
  RoleRoadmapLink,
  RoleRoadmapMarker,
} from "./roleRoadmapTypes";

export const DEVSECOPS_MARKERS: RoleRoadmapMarker[] = [
  { status: "personal", label: "Recommended" },
  { status: "alternative", label: "Alternative" },
  { status: "optional", label: "Flexible order" },
];

export const DEVSECOPS_RELATED_ROADMAPS: RoleRoadmapLink[] = [
  { label: "DevOps Roadmap", roadmapId: "devops" },
  { label: "Cybersecurity Roadmap", roadmapId: "cyber-security" },
];

export const DEVSECOPS_CONTINUE_LEARNING: RoleRoadmapLink[] = [
  { label: "Cybersecurity", roadmapId: "cyber-security" },
  { label: "DevOps", roadmapId: "devops" },
  { label: "Network Engineer", roadmapId: "network-engineer" },
];

const slug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const n = (
  title: string,
  status?: RoleRoadmapNode["status"],
  roadmapId?: string,
  projectIdea?: boolean
): RoleRoadmapNode => ({
  id: slug(title),
  title,
  status,
  roadmapId,
  projectIdea,
});

const g = (items: RoleRoadmapNode[], parent?: RoleRoadmapNode): RoleRoadmapGroup => ({
  id: slug(parent?.title ?? items[0]?.title ?? "group"),
  parent,
  items,
});

const stage = (
  title: string,
  options: Omit<RoleRoadmapStage, "id" | "node"> & {
    status?: RoleRoadmapNode["status"];
    roadmapId?: string;
  } = {}
): RoleRoadmapStage => {
  const { status, roadmapId, ...rest } = options;

  return {
    id: slug(title),
    node: n(title, status ?? "personal", roadmapId),
    ...rest,
  };
};

const FOUNDATIONS: RoleRoadmapSection = {
  id: "foundations",
  title: "Learn the Foundations",
  stages: [
    stage("Introduction", {
      right: [g([n("DevSecOps vs DevOps")])],
    }),
    stage("Learn a Programming Language", {
      left: [g([n("Python"), n("Ruby"), n("Rust"), n("Go"), n("JavaScript / Node.js")])],
    }),
    stage("Scripting Knowledge", {
      right: [g([n("Bash"), n("PowerShell")]), g([n("Vim / Nano / Emacs")], n("Editors"))],
    }),
    stage("CIA Triad"),
    stage("Authentication"),
    stage("Authorization"),
    stage("OWASP Top 10"),
    stage("Encryption", {
      left: [g([n("Symmetric"), n("Asymmetric")])],
    }),
  ],
};

const MANAGING_THREATS: RoleRoadmapSection = {
  id: "managing-threats",
  title: "Managing Threats & Risks",
  stages: [
    stage("Networking Basics", {
      right: [
        g([
          n("Firewalls"),
          n("VLANs"),
          n("ACLs"),
          n("Network Segmentation"),
          n("DNS"),
          n("HTTP"),
          n("TLS"),
        ]),
      ],
    }),
    stage("Secure Coding", {
      right: [
        g([n("SQL Injection Prevention"), n("XSS Prevention"), n("Input Validation Patterns")]),
      ],
    }),
    stage("Monitoring", {
      left: [g([n("Burp Suite"), n("Nmap basics"), n("Wireshark basics")], n("DevSecOps Tools"))],
      right: [g([n("SIEM"), n("Alert Types"), n("Log Analysis")])],
    }),
    stage("Identity Basics", {
      right: [g([n("IAM"), n("Least Privilege"), n("Role Based Access")])],
    }),
    stage("Threat Modeling", {
      right: [
        g([n("STRIDE"), n("PASTA"), n("Threat Modeling Workflows"), n("Attack Surface Mapping")]),
      ],
    }),
    stage("Cloud Security", {
      left: [g([n("CSPM"), n("IAM"), n("Key Management Service")])],
    }),
    stage("Container Security", {
      left: [g([n("Docker"), n("Kubernetes"), n("Image Scanning")])],
      right: [
        g([n("SOAR Concepts"), n("Automated Patching")], n("Automating Security")),
        g([n("Nessus"), n("Nmap"), n("OpenVAS"), n("Qualys")], n("Vulnerability Scanning Tools")),
      ],
    }),
  ],
};

const SECURE_ARCHITECTURE: RoleRoadmapSection = {
  id: "secure-architecture",
  title: "Secure Architecture",
  stages: [
    stage("Incident Response", {
      left: [
        g([
          n("Defense in Depth Concepts"),
          n("Zero Trust Concepts"),
          n("Secure API Design"),
          n("Multi Region Security Planning"),
          n("Large Scale Identity Strategy"),
          n("IDS"),
          n("IPS"),
          n("DDoS Miligation Strategy"),
          n("Secure Network Zoning"),
          n("Supply Chain Security"),
          n("SBOMS"),
          n("Build Pipeline Hardening"),
          n("Dependency Risk Management"),
        ]),
      ],
      right: [g([n("IR Lifecycle"), n("Forensics"), n("Containment"), n("Root Cause Analysis")])],
    }),
    stage("Enterprise Operations", {
      left: [
        g(
          [
            n("SHA 256"),
            n("bcrypt"),
            n("Cryptographic Hashing"),
            n("PKI Design and Failover"),
            n("Certificate Lifecycle"),
          ],
          n("Advanced Crypto.")
        ),
      ],
      right: [g([n("SOAR Automation"), n("Endpoint Detection"), n("Response Strategy")])],
    }),
  ],
};

const GOVERNANCE: RoleRoadmapSection = {
  id: "governance",
  stages: [
    stage("Governance", {
      left: [g([n("Audit & Compliance Mapping"), n("Risk Quantification")])],
      right: [g([n("SOC 2"), n("ISO 27001"), n("NIST")], n("Cybersecurity Frameworks"))],
    }),
  ],
};

export const DEVSECOPS_SECTIONS: RoleRoadmapSection[] = [
  FOUNDATIONS,
  MANAGING_THREATS,
  SECURE_ARCHITECTURE,
  GOVERNANCE,
];
