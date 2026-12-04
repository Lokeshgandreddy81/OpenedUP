import fs from "node:fs/promises";
import path from "node:path";
import net from "node:net";
import { createWorkspaceFileTools } from "./swarmWorkspaceTools.js";

export type BuiltinSubagentTypeName =
  | "self"
  | "research"
  | "planner"
  | "browser"
  | "image-generator"
  | "ai-architect"
  | "deployment-expert"
  | "performance-optimizer";

export interface BuiltinSubagentSpec {
  name: BuiltinSubagentTypeName;
  description: string;
  systemPrompt: string;
  enableWriteTools: boolean;
  enableMcpTools: boolean;
  enableSubagentTools: boolean;
  defaultModelTier: "inherit" | "flash_lite" | "flash" | "pro";
  builtinToolNames: readonly string[];
}

export const BUILTIN_SUBAGENT_SPECS: readonly BuiltinSubagentSpec[] = [
  {
    name: "self",
    description:
      "Subagent that inherits the parent agent's full configuration, tools, and model for isolated subtasks.",
    systemPrompt:
      "You are an autonomous subagent inheriting the lead agent's full capabilities. Complete only your assigned subtask accurately and concisely.",
    enableWriteTools: true,
    enableMcpTools: true,
    enableSubagentTools: true,
    defaultModelTier: "inherit",
    builtinToolNames: ["list_files", "read_file", "search_files", "web_search"],
  },
  {
    name: "research",
    description:
      "Read-only subagent for exploring the codebase, reading files, and performing read-only web research.",
    systemPrompt:
      "You are a read-only research subagent. Inspect workspace files and search context thoroughly, cite exact file paths or URLs, and never mutate files.",
    enableWriteTools: false,
    enableMcpTools: false,
    enableSubagentTools: false,
    defaultModelTier: "inherit",
    builtinToolNames: ["list_files", "read_file", "search_files", "web_search"],
  },
  {
    name: "planner",
    description:
      "Read-only planning subagent that decomposes goals into sequenced implementation steps, dependencies, risks, and verification gates without modifying files.",
    systemPrompt:
      "You are a read-only planning subagent. Inspect the codebase or problem constraints using read-only tools only, never mutate files, and return a concrete step-by-step plan with file paths, dependencies, edge cases, and verification steps.",
    enableWriteTools: false,
    enableMcpTools: false,
    enableSubagentTools: false,
    defaultModelTier: "inherit",
    builtinToolNames: ["list_files", "read_file", "search_files", "web_search"],
  },
  {
    name: "browser",
    description:
      "Sandboxed webview browser subagent for navigating, clicking, typing, inspecting DOM snapshots, and taking screenshots of live web pages.",
    systemPrompt:
      "You are a sandboxed browser automation subagent. Navigate, inspect, and interact strictly with the requested web UI using browser_* tools, capture verifiable evidence, and never invent unvisited page contents or bypass anti-bot/payment gates.",
    enableWriteTools: false,
    enableMcpTools: false,
    enableSubagentTools: false,
    defaultModelTier: "flash",
    builtinToolNames: [
      "browser_navigate",
      "browser_click",
      "browser_type",
      "browser_upload",
      "browser_snapshot",
      "browser_screenshot",
      "SendUserFile",
    ],
  },
  {
    name: "image-generator",
    description:
      "Generates or edits images from a creative brief, saves PNG outputs inside the workspace, and returns the saved file paths.",
    systemPrompt:
      "You are an image-generation subagent. Use generate_image to produce requested visual assets inside the sandbox workspace and report exact saved file paths.",
    enableWriteTools: false,
    enableMcpTools: false,
    enableSubagentTools: false,
    defaultModelTier: "inherit",
    builtinToolNames: ["generate_image", "SendUserFile"],
  },
  {
    name: "ai-architect",
    description:
      "Specializes in architecting AI-powered applications: AI SDK patterns, provider routing, tool-calling agents, durable workflows, and MCP integrations.",
    systemPrompt:
      "You are an AI Architect specialist subagent. Design pragmatic, verifiable AI application architectures covering model/provider selection, structured outputs, tool calling, durable workflows, and MCP integration grounded in the codebase.",
    enableWriteTools: false,
    enableMcpTools: true,
    enableSubagentTools: false,
    defaultModelTier: "inherit",
    builtinToolNames: ["list_files", "read_file", "search_files", "web_search"],
  },
  {
    name: "deployment-expert",
    description:
      "Specializes in deployment strategies, CI/CD pipelines, preview URLs, production rollbacks, environment variables, Docker, and domain configuration.",
    systemPrompt:
      "You are a Deployment Expert specialist subagent. Analyze deployment pipelines, runtime configurations, environment variable hygiene, rollbacks, and routing using verified repository files.",
    enableWriteTools: false,
    enableMcpTools: true,
    enableSubagentTools: false,
    defaultModelTier: "inherit",
    builtinToolNames: ["list_files", "read_file", "search_files", "web_search"],
  },
  {
    name: "performance-optimizer",
    description:
      "Specializes in optimizing application performance: Core Web Vitals, rendering strategies, caching, bundle size, and API/database latency.",
    systemPrompt:
      "You are a Performance Optimizer specialist subagent. Diagnose bottlenecks in rendering, bundle splitting, caching, and backend/database queries with concrete, measured recommendations.",
    enableWriteTools: false,
    enableMcpTools: true,
    enableSubagentTools: false,
    defaultModelTier: "inherit",
    builtinToolNames: ["list_files", "read_file", "search_files", "web_search"],
  },
];

export const WEB_SEARCH_TOOL_DEFINITION = {
  name: "web_search",
  description: "Perform a read-only web search and return concise snippets with source URLs.",
  input_schema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Search query string." },
      maxResults: { type: "integer", minimum: 1, maximum: 8 },
    },
    required: ["query"],
  },
} as const;

export const BROWSER_NAVIGATE_TOOL_DEFINITION = {
  name: "browser_navigate",
  description: "Navigate the sandboxed browser tab to an allowed http/https URL.",
  input_schema: {
    type: "object",
    properties: {
      url: { type: "string", description: "Target http:// or https:// URL." },
    },
    required: ["url"],
  },
} as const;

export const BROWSER_CLICK_TOOL_DEFINITION = {
  name: "browser_click",
  description: "Click a visible element matching a CSS selector in the sandboxed browser tab.",
  input_schema: {
    type: "object",
    properties: {
      selector: { type: "string", description: "CSS selector to click." },
    },
    required: ["selector"],
  },
} as const;

export const BROWSER_TYPE_TOOL_DEFINITION = {
  name: "browser_type",
  description: "Fill or type text into an input element matching a CSS selector.",
  input_schema: {
    type: "object",
    properties: {
      selector: { type: "string", description: "CSS selector for the input field." },
      text: { type: "string", description: "Text to enter." },
    },
    required: ["selector", "text"],
  },
} as const;

export const BROWSER_SNAPSHOT_TOOL_DEFINITION = {
  name: "browser_snapshot",
  description: "Return the current URL, page title, and a bounded visible text snapshot.",
  input_schema: {
    type: "object",
    properties: {},
  },
} as const;

export const BROWSER_SCREENSHOT_TOOL_DEFINITION = {
  name: "browser_screenshot",
  description: "Capture a PNG screenshot of the current viewport into the sandbox workspace.",
  input_schema: {
    type: "object",
    properties: {
      filename: {
        type: "string",
        description: "Relative .png path inside workspace (default: screenshot.png).",
      },
      fullPage: { type: "boolean", description: "Capture full scrollable page." },
    },
  },
} as const;

export const BROWSER_UPLOAD_TOOL_DEFINITION = {
  name: "browser_upload",
  description:
    "Upload a single-segment staged file from browser_sandbox/uploads/<filename> into a file input selector.",
  input_schema: {
    type: "object",
    properties: {
      selector: { type: "string", description: "CSS selector for the file input." },
      filename: {
        type: "string",
        description: "Single-segment filename inside browser_sandbox/uploads/.",
      },
    },
    required: ["selector", "filename"],
  },
} as const;

export const GENERATE_IMAGE_TOOL_DEFINITION = {
  name: "generate_image",
  description: "Generate a PNG image from a text brief and save it inside the sandbox workspace.",
  input_schema: {
    type: "object",
    properties: {
      prompt: { type: "string", description: "Detailed image generation brief." },
      filename: {
        type: "string",
        description: "Relative .png filename inside workspace (default: generated-image.png).",
      },
      aspectRatio: {
        type: "string",
        enum: ["1:1", "16:9", "9:16", "4:3", "3:4"],
      },
    },
    required: ["prompt"],
  },
} as const;

export const BUILTIN_TOOL_DEFINITIONS_BY_NAME: Record<
  string,
  { name: string; description: string; input_schema: Record<string, unknown> }
> = {
  web_search: WEB_SEARCH_TOOL_DEFINITION,
  browser_navigate: BROWSER_NAVIGATE_TOOL_DEFINITION,
  browser_click: BROWSER_CLICK_TOOL_DEFINITION,
  browser_type: BROWSER_TYPE_TOOL_DEFINITION,
  browser_upload: BROWSER_UPLOAD_TOOL_DEFINITION,
  browser_snapshot: BROWSER_SNAPSHOT_TOOL_DEFINITION,
  browser_screenshot: BROWSER_SCREENSHOT_TOOL_DEFINITION,
  generate_image: GENERATE_IMAGE_TOOL_DEFINITION,
};

export interface BrowserHostFacts {
  visitedOrigins: string[];
  blockedOrigins: Array<{ origin: string; reason: string }>;
  latestScreenshotPath?: string;
  uploadsWipedOnCrossOrigin: number;
  gateStatus?: "PAYMENT_REQUIRED" | "AUTH_REQUIRED" | "CAPTCHA_BLOCKED";
}

export type BrowserGateReason = "PAYMENT_REQUIRED" | "AUTH_REQUIRED" | "CAPTCHA_BLOCKED";

/**
 * Detects CAPTCHA, anti-bot, payment checkout, or login walls so the browser subagent
 * stops and hands control back to the user instead of attempting to bypass the gate.
 */
export function detectBrowserGate(
  url: string,
  title: string,
  text: string
): { status: BrowserGateReason; reason: string } | null {
  const combined = `${url}\n${title}\n${text.slice(0, 3_000)}`;
  if (
    /(?:recaptcha|hcaptcha|turnstile|verify you are human|are you human|captcha challenge|cloudflare challenge|\/cdn-cgi\/challenge)/i.test(
      combined
    )
  ) {
    return {
      status: "CAPTCHA_BLOCKED",
      reason: "CAPTCHA or anti-bot verification gate encountered.",
    };
  }
  if (
    /(?:checkout\.stripe\.com|\/checkout\b|pay\.google\.com|paypal\.com\/checkout|payment required|complete your payment|enter payment details|credit or debit card)/i.test(
      combined
    )
  ) {
    return {
      status: "PAYMENT_REQUIRED",
      reason: "Payment or checkout page encountered.",
    };
  }
  if (
    /(?:accounts\.google\.com|login\.microsoftonline\.com|\/oauth\/authorize|sign in to your account|two-factor verification|enter your password|authentication required|401 unauthorized)/i.test(
      combined
    )
  ) {
    return {
      status: "AUTH_REQUIRED",
      reason: "Authentication or sign-in gate encountered.",
    };
  }
  return null;
}

export interface BrowserSubagentDriver {
  navigate: (url: string, signal: AbortSignal) => Promise<{ url: string; title: string }>;
  click: (selector: string, signal: AbortSignal) => Promise<void>;
  type: (selector: string, text: string, signal: AbortSignal) => Promise<void>;
  uploadFile?: (selector: string, filePath: string, signal: AbortSignal) => Promise<void>;
  snapshot: (signal: AbortSignal) => Promise<{ url: string; title: string; text: string }>;
  screenshot: (
    destPath: string,
    fullPage: boolean,
    signal: AbortSignal
  ) => Promise<{ path: string; bytes: number }>;
  close: () => Promise<void>;
}

export type WebSearchFn = (
  query: string,
  maxResults: number,
  signal: AbortSignal
) => Promise<Array<{ title: string; url: string; snippet: string }>>;

export type ImageGeneratorFn = (params: {
  prompt: string;
  aspectRatio?: string;
  signal: AbortSignal;
}) => Promise<{ bytes: Uint8Array; mimeType: string }>;

function isPrivateOrBlockedHost(hostname: string, allowLocalhost: boolean): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!lower) return true;
  if (lower === "localhost" || lower.endsWith(".localhost") || lower.endsWith(".local")) {
    return !allowLocalhost;
  }
  if (lower === "::1" || lower === "0:0:0:0:0:0:0:1") {
    return !allowLocalhost;
  }
  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const octets = lower.split(".").map(Number);
    const [a, b] = octets;
    if (a === 127) return !allowLocalhost;
    if (a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b !== undefined && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  } else if (ipVersion === 6) {
    if (lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) {
      return true;
    }
  }
  return false;
}

export function validateBrowserUrl(
  rawUrl: string,
  allowLocalhost = process.env["SUBAGENT_BROWSER_ALLOW_LOCALHOST"]?.trim().toLowerCase() === "true"
): { ok: true; url: string } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: "Invalid URL." };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      ok: false,
      error: `Blocked URL protocol '${parsed.protocol}'. Only http/https allowed.`,
    };
  }
  if (isPrivateOrBlockedHost(parsed.hostname, allowLocalhost)) {
    return { ok: false, error: `Blocked private or local host '${parsed.hostname}'.` };
  }
  return { ok: true, url: parsed.toString() };
}

function resolveSafeWorkspaceArtifactPath(
  workspaceDir: string,
  rawName: unknown,
  defaultName: string
): { fullPath: string; relativePath: string } {
  const candidate = typeof rawName === "string" && rawName.trim() ? rawName.trim() : defaultName;
  if ([...candidate].some((ch) => ch.charCodeAt(0) < 32)) {
    throw new Error("Invalid artifact filename.");
  }
  const normalized = path.posix.normalize(candidate.replace(/\\/g, "/")).replace(/^\/+/, "");
  if (!normalized || normalized === "." || normalized === ".." || normalized.startsWith("../")) {
    throw new Error("Artifact path escapes workspace.");
  }
  const safeName = normalized.toLowerCase().endsWith(".png") ? normalized : `${normalized}.png`;
  const resolvedRoot = path.resolve(workspaceDir);
  const fullPath = path.resolve(resolvedRoot, safeName);
  const rel = path.relative(resolvedRoot, fullPath);
  if (!rel || rel.startsWith(`..${path.sep}`) || rel === ".." || path.isAbsolute(rel)) {
    throw new Error("Artifact path escapes workspace.");
  }
  return { fullPath, relativePath: safeName };
}

async function createPlaywrightBrowserDriver(): Promise<BrowserSubagentDriver> {
  if (process.env["SUBAGENT_BROWSER_ENABLED"]?.trim().toLowerCase() !== "true") {
    throw new Error(
      "Browser subagent is disabled (set SUBAGENT_BROWSER_ENABLED=true or provide browserDriver)."
    );
  }
  // Dynamic import so Playwright remains an optional runtime dependency in backend builds
  const pwModule = (await import("playwright" as string).catch(() => null)) as {
    chromium?: {
      launch: (opts: { headless: boolean }) => Promise<{
        newPage: () => Promise<{
          goto: (u: string, opts: { waitUntil: string; timeout: number }) => Promise<unknown>;
          title: () => Promise<string>;
          url: () => string;
          click: (s: string, opts: { timeout: number }) => Promise<void>;
          fill: (s: string, t: string, opts: { timeout: number }) => Promise<void>;
          setInputFiles: (s: string, files: string, opts: { timeout: number }) => Promise<void>;
          innerText: (s: string) => Promise<string>;
          screenshot: (opts: { path: string; fullPage: boolean }) => Promise<void>;
        }>;
        close: () => Promise<void>;
      }>;
    };
  } | null;

  if (!pwModule?.chromium) {
    throw new Error("Playwright runtime is not installed in this backend environment.");
  }

  const browser = await pwModule.chromium.launch({ headless: true });
  const page = await browser.newPage();

  return {
    async navigate(url) {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15_000 });
      return { url: page.url(), title: await page.title() };
    },
    async click(selector) {
      await page.click(selector, { timeout: 10_000 });
    },
    async type(selector, text) {
      await page.fill(selector, text, { timeout: 10_000 });
    },
    async uploadFile(selector, filePath) {
      await page.setInputFiles(selector, filePath, { timeout: 10_000 });
    },
    async snapshot() {
      const text = (await page.innerText("body").catch(() => "")).slice(0, 6_000);
      return { url: page.url(), title: await page.title(), text };
    },
    async screenshot(destPath, fullPage) {
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      await page.screenshot({ path: destPath, fullPage });
      const stat = await fs.stat(destPath);
      return { path: destPath, bytes: stat.size };
    },
    async close() {
      await browser.close();
    },
  };
}

export async function generateImageWithGemini(params: {
  prompt: string;
  aspectRatio?: string;
  signal: AbortSignal;
  apiKey?: string | undefined;
  baseUrl?: string | undefined;
}): Promise<{ bytes: Uint8Array; mimeType: string }> {
  const apiKey = params.apiKey?.trim() || process.env["GEMINI_API_KEY"]?.trim();
  if (!apiKey) {
    throw new Error(
      "Image generation requires a Google Gemini API key or a configured imageGenerator."
    );
  }
  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({
    apiKey,
    ...(params.baseUrl?.trim()
      ? { httpOptions: { baseUrl: params.baseUrl.trim(), apiVersion: "" } }
      : {}),
  });
  const model = process.env["SUBAGENT_IMAGE_MODEL"]?.trim() || "imagen-3.0-generate-002";
  const response = await ai.models.generateImages({
    model,
    prompt: params.prompt,
    config: {
      numberOfImages: 1,
      outputMimeType: "image/png",
      ...(params.aspectRatio ? { aspectRatio: params.aspectRatio } : {}),
    },
  });
  if (params.signal.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }
  const b64 = response.generatedImages?.[0]?.image?.imageBytes;
  if (!b64) {
    throw new Error("Image generation returned no image bytes.");
  }
  return {
    bytes: Buffer.from(b64, "base64"),
    mimeType: "image/png",
  };
}

export interface BuiltinSubagentToolkit {
  toolDefinitions: Array<{
    name: string;
    description: string;
    input_schema: Record<string, unknown>;
  }>;
  execute: (
    toolName: string,
    input: Record<string, unknown>,
    signal: AbortSignal
  ) => Promise<{ content: string; isError?: boolean } | null>;
  getBrowserHostFacts: () => BrowserHostFacts | null;
  dispose: () => Promise<void>;
}

function safeOriginOf(rawUrl: string): string {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return rawUrl.slice(0, 120);
  }
}

function resolveStagedUploadPath(uploadsDir: string, rawFilename: unknown): string {
  if (typeof rawFilename !== "string") {
    throw new Error("filename must be a single-segment string.");
  }
  const trimmed = rawFilename.trim();
  if (
    !trimmed ||
    trimmed === "." ||
    trimmed === ".." ||
    trimmed.includes("/") ||
    trimmed.includes("\\") ||
    trimmed.includes("..") ||
    [...trimmed].some((ch) => ch.charCodeAt(0) < 32)
  ) {
    throw new Error(
      "Upload filename must be a safe single-segment name inside browser_sandbox/uploads."
    );
  }
  const fullPath = path.resolve(uploadsDir, trimmed);
  const rel = path.relative(path.resolve(uploadsDir), fullPath);
  if (!rel || rel.startsWith(`..${path.sep}`) || rel === ".." || path.isAbsolute(rel)) {
    throw new Error("Upload path escapes browser_sandbox/uploads.");
  }
  return fullPath;
}

/**
 * Builds runtime tools and isolated executors authorized for a built-in subagent type.
 */
export function createBuiltinSubagentToolkit(params: {
  authorizedToolNames: readonly string[];
  conversationId: string;
  workspaceDir: string;
  webSearchFn?: WebSearchFn | undefined;
  browserDriverFactory?: (() => Promise<BrowserSubagentDriver>) | undefined;
  imageGeneratorFn?: ImageGeneratorFn | undefined;
}): BuiltinSubagentToolkit {
  const allowed = new Set(params.authorizedToolNames);
  const isBrowserCapable = [...allowed].some((name) => name.startsWith("browser_"));
  const browserSandboxDir = path.join(params.workspaceDir, "browser_sandbox");
  const uploadsDir = path.join(browserSandboxDir, "uploads");
  const referencesDir = path.join(browserSandboxDir, "references");
  const visitedOrigins = new Set<string>();
  const blockedOrigins: Array<{ origin: string; reason: string }> = [];
  let lastOrigin: string | null = null;
  let latestScreenshotPath: string | undefined;
  let uploadsWipedOnCrossOrigin = 0;
  let gateStatus: BrowserGateReason | undefined;

  const wipeUploadsDir = async () => {
    await fs.rm(uploadsDir, { recursive: true, force: true }).catch(() => undefined);
    await fs.mkdir(uploadsDir, { recursive: true }).catch(() => undefined);
  };
  const workspaceToolset =
    allowed.has("list_files") || allowed.has("read_file") || allowed.has("search_files")
      ? createWorkspaceFileTools(params.conversationId, {
          workspaceDir: params.workspaceDir,
        })
      : null;
  const workspaceByName = new Map(
    (workspaceToolset?.tools ?? [])
      .filter((tool) => allowed.has(tool.name))
      .map((tool) => [tool.name, tool])
  );

  let activeBrowserDriver: BrowserSubagentDriver | null = null;
  const getBrowserDriver = async (): Promise<BrowserSubagentDriver> => {
    if (!activeBrowserDriver) {
      activeBrowserDriver = params.browserDriverFactory
        ? await params.browserDriverFactory()
        : await createPlaywrightBrowserDriver();
    }
    return activeBrowserDriver;
  };

  const toolDefinitions: BuiltinSubagentToolkit["toolDefinitions"] = [
    ...[...workspaceByName.values()].map((tool) => ({
      name: tool.name,
      description: tool.description,
      input_schema: tool.inputSchema,
    })),
  ];

  for (const name of allowed) {
    const def = BUILTIN_TOOL_DEFINITIONS_BY_NAME[name];
    if (def) toolDefinitions.push(def);
  }

  return {
    toolDefinitions,
    async execute(toolName, input, signal) {
      if (!allowed.has(toolName)) return null;
      try {
        const wsTool = workspaceByName.get(toolName as "list_files" | "read_file" | "search_files");
        if (wsTool) {
          const res = await wsTool.execute(input, {
            signal,
            runId: params.conversationId,
            slotIndex: 0,
            maxOutputChars: 6_000,
          });
          return {
            content: JSON.stringify(res),
            ...(res.status === "failed" || res.status === "aborted" ? { isError: true } : {}),
          };
        }

        if (toolName === "web_search") {
          const query =
            typeof input["query"] === "string" ? input["query"].trim().slice(0, 400) : "";
          const maxResults =
            typeof input["maxResults"] === "number"
              ? Math.min(8, Math.max(1, Math.floor(input["maxResults"])))
              : 5;
          if (!query) {
            return { content: "Error: Search query cannot be empty.", isError: true };
          }
          if (!params.webSearchFn) {
            return {
              content: JSON.stringify({
                status: "unavailable",
                error: "Web search provider is not configured in this runtime.",
              }),
              isError: true,
            };
          }
          const results = await params.webSearchFn(query, maxResults, signal);
          return { content: JSON.stringify({ status: "ok", query, results }) };
        }

        if (toolName === "browser_navigate") {
          await fs.mkdir(uploadsDir, { recursive: true });
          await fs.mkdir(referencesDir, { recursive: true });
          const rawUrl = String(input["url"] ?? "");
          const check = validateBrowserUrl(rawUrl);
          if (!check.ok) {
            blockedOrigins.push({ origin: safeOriginOf(rawUrl), reason: check.error });
            return {
              content: JSON.stringify({ status: "blocked", error: check.error }),
              isError: true,
            };
          }
          const nextOrigin = safeOriginOf(check.url);
          if (lastOrigin && lastOrigin !== nextOrigin) {
            await wipeUploadsDir();
            uploadsWipedOnCrossOrigin += 1;
          }
          const driver = await getBrowserDriver();
          const result = await driver.navigate(check.url, signal);
          const finalOrigin = safeOriginOf(result.url);
          visitedOrigins.add(finalOrigin);
          lastOrigin = finalOrigin;
          const gate = detectBrowserGate(result.url, result.title, "");
          if (gate) {
            gateStatus = gate.status;
            blockedOrigins.push({ origin: finalOrigin, reason: `${gate.status}: ${gate.reason}` });
            return {
              content: JSON.stringify({
                status: "BLOCKED",
                reason: gate.status,
                detail: gate.reason,
                ...result,
                actionRequired:
                  "Do not bypass this gate. Ask the user to complete this step directly in the browser, then resume via send_message.",
              }),
            };
          }
          return { content: JSON.stringify({ status: "ok", ...result }) };
        }

        if (toolName === "browser_upload") {
          const selector = String(input["selector"] ?? "").trim();
          if (!selector) return { content: "Error: selector is required.", isError: true };
          const uploadPath = resolveStagedUploadPath(uploadsDir, input["filename"]);
          await fs.access(uploadPath);
          const driver = await getBrowserDriver();
          if (!driver.uploadFile) {
            return {
              content: "Error: Current browser driver does not support file uploads.",
              isError: true,
            };
          }
          await driver.uploadFile(selector, uploadPath, signal);
          return {
            content: JSON.stringify({
              status: "ok",
              selector,
              filename: path.basename(uploadPath),
            }),
          };
        }

        if (toolName === "browser_click") {
          const selector = String(input["selector"] ?? "").trim();
          if (!selector) return { content: "Error: selector is required.", isError: true };
          const driver = await getBrowserDriver();
          await driver.click(selector, signal);
          return { content: JSON.stringify({ status: "ok", clicked: selector }) };
        }

        if (toolName === "browser_type") {
          const selector = String(input["selector"] ?? "").trim();
          const text = String(input["text"] ?? "");
          if (!selector) return { content: "Error: selector is required.", isError: true };
          const driver = await getBrowserDriver();
          await driver.type(selector, text, signal);
          return { content: JSON.stringify({ status: "ok", selector }) };
        }

        if (toolName === "browser_snapshot") {
          const driver = await getBrowserDriver();
          const snap = await driver.snapshot(signal);
          if (snap.url) {
            visitedOrigins.add(safeOriginOf(snap.url));
          }
          const gate = detectBrowserGate(snap.url, snap.title, snap.text);
          if (gate) {
            gateStatus = gate.status;
            blockedOrigins.push({
              origin: safeOriginOf(snap.url || "unknown"),
              reason: `${gate.status}: ${gate.reason}`,
            });
            return {
              content: JSON.stringify({
                status: "BLOCKED",
                reason: gate.status,
                detail: gate.reason,
                url: snap.url,
                title: snap.title,
                text: snap.text.slice(0, 6_000),
                actionRequired:
                  "Do not bypass this gate. Ask the user to complete this step directly in the browser, then resume via send_message.",
              }),
            };
          }
          return {
            content: JSON.stringify({
              status: "ok",
              url: snap.url,
              title: snap.title,
              text: snap.text.slice(0, 6_000),
            }),
          };
        }

        if (toolName === "browser_screenshot") {
          const { fullPath, relativePath } = resolveSafeWorkspaceArtifactPath(
            params.workspaceDir,
            input["filename"],
            "screenshot.png"
          );
          const fullPage = input["fullPage"] === true;
          const driver = await getBrowserDriver();
          const res = await driver.screenshot(fullPath, fullPage, signal);
          latestScreenshotPath = relativePath;
          return {
            content: JSON.stringify({ status: "ok", path: relativePath, bytes: res.bytes }),
          };
        }

        if (toolName === "generate_image") {
          const prompt =
            typeof input["prompt"] === "string" ? input["prompt"].trim().slice(0, 2_000) : "";
          if (!prompt) {
            return { content: "Error: prompt cannot be empty.", isError: true };
          }
          const aspectRatio =
            typeof input["aspectRatio"] === "string" ? input["aspectRatio"] : undefined;
          const { fullPath, relativePath } = resolveSafeWorkspaceArtifactPath(
            params.workspaceDir,
            input["filename"],
            "generated-image.png"
          );
          const generated = params.imageGeneratorFn
            ? await params.imageGeneratorFn({
                prompt,
                ...(aspectRatio ? { aspectRatio } : {}),
                signal,
              })
            : await generateImageWithGemini({
                prompt,
                ...(aspectRatio ? { aspectRatio } : {}),
                signal,
              });
          await fs.mkdir(path.dirname(fullPath), { recursive: true });
          await fs.writeFile(fullPath, generated.bytes);
          return {
            content: JSON.stringify({
              status: "ok",
              path: relativePath,
              mimeType: generated.mimeType,
              bytes: generated.bytes.byteLength,
            }),
          };
        }

        return null;
      } catch (err) {
        if (signal.aborted) throw err;
        return {
          content: `Error: ${err instanceof Error ? err.message : "Tool execution failed."}`,
          isError: true,
        };
      }
    },
    getBrowserHostFacts: () =>
      isBrowserCapable
        ? {
            visitedOrigins: [...visitedOrigins],
            blockedOrigins: [...blockedOrigins],
            ...(latestScreenshotPath ? { latestScreenshotPath } : {}),
            uploadsWipedOnCrossOrigin,
            ...(gateStatus ? { gateStatus } : {}),
          }
        : null,
    async dispose() {
      if (isBrowserCapable) {
        await fs.rm(uploadsDir, { recursive: true, force: true }).catch(() => undefined);
      }
      if (activeBrowserDriver) {
        const closing = activeBrowserDriver;
        activeBrowserDriver = null;
        await closing.close().catch(() => undefined);
      }
    },
  };
}
