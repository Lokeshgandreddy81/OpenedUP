import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import readline from "node:readline";
import { validateBrowserUrl, type WebSearchFn } from "./subagentBuiltinTypes.js";

export interface HttpMcpServerConfig {
  kind?: "http";
  name: string;
  url: string;
  bearerToken?: string;
}

export interface StdioMcpServerConfig {
  kind: "stdio";
  name: string;
  command: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
}

export type McpServerConfig = HttpMcpServerConfig | StdioMcpServerConfig;

export interface McpToolBinding {
  definition: {
    name: string;
    description: string;
    input_schema: Record<string, unknown>;
  };
  execute: (
    input: Record<string, unknown>,
    signal: AbortSignal
  ) => Promise<{ content: string; isError?: boolean }>;
  close?: () => Promise<void>;
}

const DEFAULT_HTTP_TIMEOUT_MS = 8_000;

/**
 * Builds a live web_search implementation from configured provider env vars:
 * - TAVILY_API_KEY -> Tavily Search API
 * - SERPER_API_KEY -> Serper Google Search API
 * - SUBAGENT_WEB_SEARCH_ENDPOINT -> Custom HTTPS JSON endpoint ({ query, maxResults })
 * Returns undefined when none are configured (so web_search reports unavailable honestly).
 */
export function createDefaultWebSearchFn(
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch
): WebSearchFn | undefined {
  const tavilyKey = env["TAVILY_API_KEY"]?.trim();
  if (tavilyKey) {
    return async (query, maxResults, signal) => {
      const combinedSignal = AbortSignal.any([
        signal,
        AbortSignal.timeout(DEFAULT_HTTP_TIMEOUT_MS),
      ]);
      const res = await fetchImpl("https://api.tavily.com/search", {
        method: "POST",
        signal: combinedSignal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: tavilyKey,
          query,
          max_results: maxResults,
          include_answer: false,
        }),
      });
      if (!res.ok) {
        throw new Error(`Tavily search failed (${res.status}).`);
      }
      const data = (await res.json()) as {
        results?: Array<{ title?: unknown; url?: unknown; content?: unknown }>;
      };
      return (data.results ?? []).slice(0, maxResults).map((r) => ({
        title: String(r.title ?? "").slice(0, 200),
        url: String(r.url ?? ""),
        snippet: String(r.content ?? "").slice(0, 500),
      }));
    };
  }

  const serperKey = env["SERPER_API_KEY"]?.trim();
  if (serperKey) {
    return async (query, maxResults, signal) => {
      const combinedSignal = AbortSignal.any([
        signal,
        AbortSignal.timeout(DEFAULT_HTTP_TIMEOUT_MS),
      ]);
      const res = await fetchImpl("https://google.serper.dev/search", {
        method: "POST",
        signal: combinedSignal,
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": serperKey,
        },
        body: JSON.stringify({ q: query, num: maxResults }),
      });
      if (!res.ok) {
        throw new Error(`Serper search failed (${res.status}).`);
      }
      const data = (await res.json()) as {
        organic?: Array<{ title?: unknown; link?: unknown; snippet?: unknown }>;
      };
      return (data.organic ?? []).slice(0, maxResults).map((r) => ({
        title: String(r.title ?? "").slice(0, 200),
        url: String(r.link ?? ""),
        snippet: String(r.snippet ?? "").slice(0, 500),
      }));
    };
  }

  const customEndpoint = env["SUBAGENT_WEB_SEARCH_ENDPOINT"]?.trim();
  if (customEndpoint) {
    const check = validateBrowserUrl(
      customEndpoint,
      env["SUBAGENT_ALLOW_LOCALHOST_TOOLS"]?.trim().toLowerCase() === "true"
    );
    if (!check.ok) return undefined;
    return async (query, maxResults, signal) => {
      const combinedSignal = AbortSignal.any([
        signal,
        AbortSignal.timeout(DEFAULT_HTTP_TIMEOUT_MS),
      ]);
      const res = await fetchImpl(check.url, {
        method: "POST",
        signal: combinedSignal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, maxResults }),
      });
      if (!res.ok) {
        throw new Error(`Web search endpoint failed (${res.status}).`);
      }
      const data = (await res.json()) as {
        results?: Array<{ title?: unknown; url?: unknown; snippet?: unknown }>;
      };
      return (data.results ?? []).slice(0, maxResults).map((r) => ({
        title: String(r.title ?? "").slice(0, 200),
        url: String(r.url ?? ""),
        snippet: String(r.snippet ?? "").slice(0, 500),
      }));
    };
  }

  return undefined;
}

function sanitizeMcpSegment(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
}

export function parseMcpServersFromEnv(
  env: Record<string, string | undefined> = process.env
): McpServerConfig[] {
  const raw = env["SUBAGENT_MCP_SERVERS_JSON"]?.trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const allowLocalhost = env["SUBAGENT_ALLOW_LOCALHOST_TOOLS"]?.trim().toLowerCase() === "true";
    const allowStdio = env["SUBAGENT_STDIO_MCP_ENABLED"]?.trim().toLowerCase() === "true";
    const configs: McpServerConfig[] = [];
    for (const entry of parsed.slice(0, 8)) {
      if (!entry || typeof entry !== "object") continue;
      const obj = entry as Record<string, unknown>;
      const name = typeof obj["name"] === "string" ? sanitizeMcpSegment(obj["name"]) : "";
      if (!name) continue;

      const command = typeof obj["command"] === "string" ? obj["command"].trim() : "";
      if (command) {
        if (!allowStdio) continue;
        const args = Array.isArray(obj["args"])
          ? obj["args"].filter((a): a is string => typeof a === "string")
          : [];
        const rawEnv =
          obj["env"] && typeof obj["env"] === "object" && !Array.isArray(obj["env"])
            ? Object.fromEntries(
                Object.entries(obj["env"] as Record<string, unknown>).filter(
                  (kv): kv is [string, string] => typeof kv[1] === "string"
                )
              )
            : undefined;
        configs.push({
          kind: "stdio",
          name,
          command,
          args,
          ...(rawEnv ? { env: rawEnv } : {}),
          ...(typeof obj["cwd"] === "string" && obj["cwd"].trim()
            ? { cwd: obj["cwd"].trim() }
            : {}),
        });
        continue;
      }

      const url = typeof obj["url"] === "string" ? obj["url"].trim() : "";
      if (!url) continue;
      const check = validateBrowserUrl(url, allowLocalhost);
      if (!check.ok) continue;
      configs.push({
        kind: "http",
        name,
        url: check.url,
        ...(typeof obj["bearerToken"] === "string" && obj["bearerToken"].trim()
          ? { bearerToken: obj["bearerToken"].trim() }
          : {}),
      });
    }
    return configs;
  } catch {
    return [];
  }
}

async function callHttpMcpJsonRpc(
  server: HttpMcpServerConfig,
  method: string,
  rpcParams: Record<string, unknown>,
  signal: AbortSignal,
  fetchImpl: typeof fetch
): Promise<Record<string, unknown>> {
  const combinedSignal = AbortSignal.any([signal, AbortSignal.timeout(DEFAULT_HTTP_TIMEOUT_MS)]);
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (server.bearerToken) {
    headers["Authorization"] = `Bearer ${server.bearerToken}`;
  }
  const res = await fetchImpl(server.url, {
    method: "POST",
    signal: combinedSignal,
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: `${method}-${Date.now()}`,
      method,
      params: rpcParams,
    }),
  });
  if (!res.ok) {
    throw new Error(`MCP server '${server.name}' returned HTTP ${res.status}.`);
  }
  const body = (await res.json()) as {
    result?: Record<string, unknown>;
    error?: { message?: string };
  };
  if (body.error) {
    throw new Error(body.error.message || `MCP JSON-RPC error on '${server.name}'.`);
  }
  return body.result ?? {};
}

interface StdioMcpClient {
  request: (
    method: string,
    rpcParams: Record<string, unknown>,
    signal: AbortSignal
  ) => Promise<Record<string, unknown>>;
  close: () => Promise<void>;
}

function createStdioMcpClient(config: StdioMcpServerConfig): StdioMcpClient {
  let nextId = 1;
  let closed = false;
  const pending = new Map<
    number,
    { resolve: (res: Record<string, unknown>) => void; reject: (err: Error) => void }
  >();

  const child: ChildProcessWithoutNullStreams = spawn(config.command, config.args ?? [], {
    ...(config.cwd ? { cwd: config.cwd } : {}),
    env: { ...process.env, ...(config.env ?? {}) },
    stdio: ["pipe", "pipe", "pipe"],
  });

  const rl = readline.createInterface({ input: child.stdout });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed) as {
        id?: number;
        result?: Record<string, unknown>;
        error?: { message?: string };
      };
      if (typeof msg.id !== "number") return;
      const waiter = pending.get(msg.id);
      if (!waiter) return;
      pending.delete(msg.id);
      if (msg.error) {
        waiter.reject(new Error(msg.error.message || `MCP error from '${config.name}'.`));
      } else {
        waiter.resolve(msg.result ?? {});
      }
    } catch {
      // Ignore non-JSON log lines
    }
  });

  const rejectAll = (err: Error) => {
    for (const waiter of pending.values()) waiter.reject(err);
    pending.clear();
  };

  let forceKillTimer: ReturnType<typeof setTimeout> | null = null;
  child.once("error", (err) => rejectAll(err));
  child.once("close", (code) => {
    closed = true;
    if (forceKillTimer) {
      clearTimeout(forceKillTimer);
      forceKillTimer = null;
    }
    rejectAll(new Error(`Stdio MCP server '${config.name}' exited (${String(code)}).`));
  });

  const request = async (
    method: string,
    rpcParams: Record<string, unknown>,
    signal: AbortSignal
  ): Promise<Record<string, unknown>> => {
    if (closed) {
      throw new Error(`Stdio MCP server '${config.name}' is closed.`);
    }
    const id = nextId++;
    const timeoutSignal = AbortSignal.timeout(DEFAULT_HTTP_TIMEOUT_MS);
    const combinedSignal = AbortSignal.any([signal, timeoutSignal]);

    return new Promise<Record<string, unknown>>((resolve, reject) => {
      if (combinedSignal.aborted) {
        reject(new Error("MCP request aborted."));
        return;
      }
      const onAbort = () => {
        if (pending.delete(id)) {
          reject(new Error("MCP request aborted or timed out."));
        }
      };
      combinedSignal.addEventListener("abort", onAbort, { once: true });
      pending.set(id, {
        resolve: (res) => {
          combinedSignal.removeEventListener("abort", onAbort);
          resolve(res);
        },
        reject: (err) => {
          combinedSignal.removeEventListener("abort", onAbort);
          reject(err);
        },
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params: rpcParams })}\n`);
    });
  };

  return {
    request,
    close: async () => {
      if (closed) return;
      closed = true;
      rl.close();
      if (!child.stdin.destroyed) {
        child.stdin.end();
      }
      child.kill("SIGTERM");
      forceKillTimer = setTimeout(() => {
        forceKillTimer = null;
        if (child.exitCode === null && child.signalCode === null) {
          child.kill("SIGKILL");
        }
      }, 1_000);
      forceKillTimer.unref?.();
    },
  };
}

function formatMcpToolResult(callRes: Record<string, unknown>): {
  content: string;
  isError?: boolean;
} {
  const isError = callRes["isError"] === true;
  const contentBlocks = Array.isArray(callRes["content"]) ? callRes["content"] : null;
  const textContent = contentBlocks
    ? contentBlocks
        .map((b) =>
          b && typeof b === "object" && "text" in b
            ? String((b as { text: unknown }).text)
            : JSON.stringify(b)
        )
        .join("\n")
    : JSON.stringify(callRes);
  return { content: textContent.slice(0, 12_000), ...(isError ? { isError: true } : {}) };
}

/**
 * Discovers tools from configured HTTP or stdio JSON-RPC MCP servers (`tools/list`)
 * and binds `mcp_<server>_<tool>` executors (`tools/call`).
 */
export async function discoverMcpToolBindings(
  servers: readonly McpServerConfig[],
  signal: AbortSignal = new AbortController().signal,
  fetchImpl: typeof fetch = fetch
): Promise<McpToolBinding[]> {
  if (servers.length === 0) return [];
  const bindings: McpToolBinding[] = [];

  for (const server of servers) {
    let stdioClient: StdioMcpClient | null = null;
    try {
      const rpcCall =
        server.kind === "stdio"
          ? (() => {
              stdioClient = createStdioMcpClient(server);
              return (method: string, params: Record<string, unknown>, s: AbortSignal) =>
                stdioClient!.request(method, params, s);
            })()
          : (method: string, params: Record<string, unknown>, s: AbortSignal) =>
              callHttpMcpJsonRpc(server, method, params, s, fetchImpl);

      if (server.kind === "stdio") {
        await rpcCall(
          "initialize",
          {
            protocolVersion: "2024-11-05",
            capabilities: {},
            clientInfo: { name: "sara", version: "1.0.0" },
          },
          signal
        ).catch(() => undefined);
      }

      const listed = await rpcCall("tools/list", {}, signal);
      const tools = Array.isArray(listed["tools"]) ? listed["tools"] : [];
      let serverToolCount = 0;
      for (const rawTool of tools.slice(0, 24)) {
        if (!rawTool || typeof rawTool !== "object") continue;
        const toolObj = rawTool as Record<string, unknown>;
        const remoteName = typeof toolObj["name"] === "string" ? toolObj["name"].trim() : "";
        if (!remoteName) continue;
        serverToolCount += 1;
        const localName = `mcp_${sanitizeMcpSegment(server.name)}_${sanitizeMcpSegment(remoteName)}`;
        const description =
          typeof toolObj["description"] === "string"
            ? toolObj["description"].slice(0, 500)
            : `MCP tool ${remoteName} from ${server.name}`;
        const inputSchema =
          toolObj["inputSchema"] &&
          typeof toolObj["inputSchema"] === "object" &&
          !Array.isArray(toolObj["inputSchema"])
            ? (toolObj["inputSchema"] as Record<string, unknown>)
            : { type: "object", properties: {} };

        const closeFn = stdioClient ? () => stdioClient!.close() : undefined;
        bindings.push({
          definition: {
            name: localName,
            description,
            input_schema: inputSchema,
          },
          execute: async (input, callSignal) => {
            try {
              const callRes = await rpcCall(
                "tools/call",
                { name: remoteName, arguments: input },
                callSignal
              );
              return formatMcpToolResult(callRes);
            } catch (err) {
              return {
                content: `Error: ${err instanceof Error ? err.message : "MCP tool call failed."}`,
                isError: true,
              };
            }
          },
          ...(closeFn ? { close: closeFn } : {}),
        });
      }
      if (serverToolCount === 0 && stdioClient) {
        await stdioClient.close();
      }
    } catch {
      if (stdioClient) {
        await (stdioClient as StdioMcpClient).close().catch(() => undefined);
      }
    }
  }

  return bindings;
}

/**
 * Deduplicates and invokes all `close` hooks on discovered MCP tool bindings.
 */
export async function closeMcpBindings(
  bindings: readonly McpToolBinding[] | undefined
): Promise<void> {
  if (!bindings || bindings.length === 0) return;
  const closeHandlers = [
    ...new Set(
      bindings
        .map((binding) => binding.close)
        .filter((fn): fn is () => Promise<void> => typeof fn === "function")
    ),
  ];
  if (closeHandlers.length > 0) {
    await Promise.allSettled(closeHandlers.map((closeFn) => closeFn()));
  }
}
