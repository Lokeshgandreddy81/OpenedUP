import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import type { ChatProgressEvent } from "@charan-interiors/contracts";

export const RUN_WORKFLOW_TOOL_DEFINITION = {
  name: "run_workflow",
  description:
    "Run a Python workflow script that orchestrates multiple agents and tool calls with agent(), parallel(), pipeline(), phase(), call_tool(), and args.",
  input_schema: {
    type: "object",
    properties: {
      Description: {
        type: "string",
        description: "Brief summary of the workflow goal.",
      },
      Script: {
        type: "string",
        description: "Python source of the workflow script (mutually exclusive with ScriptPath).",
      },
      ScriptPath: {
        type: "string",
        description:
          "Relative path inside workspace to a Python workflow script (mutually exclusive with Script).",
      },
      Args: {
        type: "object",
        description: "Optional dictionary exposed to the script as `args`.",
      },
      Cwd: {
        type: "string",
        description: "Optional working directory relative to workspace root.",
      },
      WaitMsBeforeAsync: {
        type: "integer",
        minimum: 0,
        maximum: 10000,
        description:
          "Milliseconds (0-10000) to wait for completion before backgrounding. Default 0.",
      },
    },
    required: ["Description"],
  },
} as const;

export interface WorkflowRunRecord {
  workflowId: string;
  description: string;
  status: "running" | "completed" | "failed" | "aborted";
  startedAt: number;
  finishedAt?: number;
  phases: string[];
  stdout?: string;
  stderr?: string;
  result?: unknown;
  error?: string;
}

export interface CreateWorkflowToolExecutorParams {
  workspaceDir: string;
  pythonBinary?: string | undefined;
  signal?: AbortSignal | undefined;
  onProgress?: ((event: ChatProgressEvent) => void) | undefined;
  onWakeupNotification: (notification: string) => void;
  runAgentTask: (params: {
    prompt: string;
    role: string;
    typeName: string;
    model: string;
    workspace: string;
    signal: AbortSignal;
  }) => Promise<{ ok: boolean; conversationId?: string; text: string; error?: string }>;
  callWorkflowTool: (
    toolName: string,
    input: Record<string, unknown>,
    signal: AbortSignal
  ) => Promise<{ content: string; isError?: boolean }>;
  timeoutMs?: number;
}

export interface WorkflowToolExecutor {
  executeRunWorkflow: (
    input: Record<string, unknown>
  ) => Promise<{ content: string; isError?: boolean }>;
  hasActiveWorkflows: () => boolean;
  getRecord: (workflowId: string) => WorkflowRunRecord | undefined;
  dispose: () => Promise<void>;
}

const PYTHON_SDK_SOURCE = `
import contextlib
import concurrent.futures
import json
import os
import urllib.request

_BRIDGE_URL = os.environ["SARA_WORKFLOW_BRIDGE_URL"]
_BRIDGE_TOKEN = os.environ["SARA_WORKFLOW_BRIDGE_TOKEN"]
args = json.loads(os.environ.get("SARA_WORKFLOW_ARGS", "{}"))
_FINAL_RESULT = None

def _rpc(endpoint, payload):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        f"{_BRIDGE_URL}{endpoint}",
        data=data,
        headers={
            "Content-Type": "application/json",
            "X-Workflow-Token": _BRIDGE_TOKEN,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode("utf-8"))

def agent(prompt, role="Workflow Worker", type_name="self", model="inherit", workspace="inherit"):
    res = _rpc("/agent", {
        "prompt": str(prompt),
        "role": str(role),
        "typeName": str(type_name),
        "model": str(model),
        "workspace": str(workspace),
    })
    if not res.get("ok"):
        raise RuntimeError(res.get("error") or "Workflow agent execution failed")
    return res.get("text", "")

def call_tool(name, **kwargs):
    res = _rpc("/call_tool", {"name": str(name), "input": kwargs})
    if res.get("isError"):
        raise RuntimeError(res.get("content") or f"Tool {name} failed")
    return res.get("content", "")

def parallel(tasks, max_workers=8):
    task_list = list(tasks)
    if not task_list:
        return []
    def _run(item):
        if callable(item):
            return item()
        if isinstance(item, tuple) and len(item) >= 1 and callable(item[0]):
            fn = item[0]
            pos = item[1] if len(item) > 1 and isinstance(item[1], (list, tuple)) else ()
            kw = item[2] if len(item) > 2 and isinstance(item[2], dict) else {}
            return fn(*pos, **kw)
        if isinstance(item, str):
            return agent(item)
        raise TypeError(f"Unsupported parallel task item: {type(item).__name__}")
    workers = min(max(1, len(task_list)), max_workers)
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(_run, item) for item in task_list]
        return [f.result() for f in futures]

def pipeline(initial, stages):
    value = initial
    for stage in stages:
        value = stage(value)
    return value

class _PhaseHandle:
    def __init__(self, name):
        self.name = str(name)
        _rpc("/phase", {"name": self.name, "status": "active"})
    def __enter__(self):
        return self
    def __exit__(self, exc_type, exc_val, exc_tb):
        status = "failed" if exc_type else "completed"
        _rpc("/phase", {"name": self.name, "status": status})
        return False

def phase(name):
    return _PhaseHandle(name)

def set_result(value):
    global _FINAL_RESULT
    _FINAL_RESULT = value
    return value
`;

const PYTHON_RUNNER_SOURCE = `
import json
import os
import sys
import traceback
import agy_workflow

script_file = os.environ["SARA_WORKFLOW_SCRIPT_PATH"]
result_file = os.environ["SARA_WORKFLOW_RESULT_PATH"]

namespace = {
    "__name__": "__main__",
    "__file__": script_file,
    "args": agy_workflow.args,
    "agent": agy_workflow.agent,
    "call_tool": agy_workflow.call_tool,
    "parallel": agy_workflow.parallel,
    "pipeline": agy_workflow.pipeline,
    "phase": agy_workflow.phase,
    "set_result": agy_workflow.set_result,
}

with open(script_file, "r", encoding="utf-8") as fh:
    code = compile(fh.read(), script_file, "exec")

try:
    exec(code, namespace, namespace)
    output_val = namespace.get("result", agy_workflow._FINAL_RESULT)
    with open(result_file, "w", encoding="utf-8") as rf:
        json.dump({"ok": True, "result": output_val}, rf, default=str)
except Exception as exc:
    tb = traceback.format_exc()
    with open(result_file, "w", encoding="utf-8") as rf:
        json.dump({"ok": False, "error": str(exc), "traceback": tb}, rf, default=str)
    sys.stderr.write(tb)
    sys.exit(1)
`;

function isInsideDir(root: string, target: string): boolean {
  const rel = path.relative(path.resolve(root), path.resolve(target));
  return rel === "" || (!rel.startsWith(`..${path.sep}`) && rel !== ".." && !path.isAbsolute(rel));
}

async function resolveSafeWorkspacePath(workspaceDir: string, rawPath: string): Promise<string> {
  const trimmed = rawPath.trim();
  if (!trimmed || [...trimmed].some((ch) => ch.charCodeAt(0) < 32)) {
    throw new Error("Invalid path.");
  }
  const rootReal = await fs.realpath(workspaceDir);
  const candidate = path.isAbsolute(trimmed)
    ? path.resolve(trimmed)
    : path.resolve(rootReal, trimmed);
  if (!isInsideDir(rootReal, candidate)) {
    throw new Error(`Path '${rawPath}' escapes workspace root.`);
  }
  try {
    const realTarget = await fs.realpath(candidate);
    if (!isInsideDir(rootReal, realTarget)) {
      throw new Error(`Symlink '${rawPath}' escapes workspace root.`);
    }
    return realTarget;
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      return candidate;
    }
    throw err;
  }
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.byteLength;
    if (total > 1024 * 1024) {
      throw new Error("RPC payload exceeds 1MB.");
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
}

export function createWorkflowToolExecutor(
  params: CreateWorkflowToolExecutorParams
): WorkflowToolExecutor {
  const timeoutMs = params.timeoutMs ?? 90_000;
  const pythonBinary = params.pythonBinary ?? process.env["PYTHON_BIN"]?.trim() ?? "python3";
  const records = new Map<string, WorkflowRunRecord>();
  const activeRuns = new Map<string, { child: ChildProcess; controller: AbortController }>();
  let disposed = false;

  const executeRunWorkflow = async (
    input: Record<string, unknown>
  ): Promise<{ content: string; isError?: boolean }> => {
    if (disposed) {
      return { content: "Error: Workflow executor is disposed.", isError: true };
    }
    const description =
      typeof input["Description"] === "string" ? input["Description"].trim().slice(0, 240) : "";
    if (!description) {
      return { content: "Error: Description is required.", isError: true };
    }

    const hasScript = typeof input["Script"] === "string" && input["Script"].trim().length > 0;
    const hasScriptPath =
      typeof input["ScriptPath"] === "string" && input["ScriptPath"].trim().length > 0;
    if (hasScript === hasScriptPath) {
      return {
        content: "Error: Set exactly one of Script or ScriptPath.",
        isError: true,
      };
    }

    const rawArgs = input["Args"];
    if (
      rawArgs !== undefined &&
      (typeof rawArgs !== "object" || rawArgs === null || Array.isArray(rawArgs))
    ) {
      return { content: "Error: Args must be a JSON object when provided.", isError: true };
    }

    const waitMsRaw = input["WaitMsBeforeAsync"];
    const waitMs =
      typeof waitMsRaw === "number" && Number.isFinite(waitMsRaw)
        ? Math.min(10_000, Math.max(0, Math.floor(waitMsRaw)))
        : 0;

    await fs.mkdir(params.workspaceDir, { recursive: true });

    let cwd = params.workspaceDir;
    if (typeof input["Cwd"] === "string" && input["Cwd"].trim()) {
      try {
        cwd = await resolveSafeWorkspacePath(params.workspaceDir, input["Cwd"]);
      } catch (err) {
        return {
          content: `Error: ${err instanceof Error ? err.message : "Invalid Cwd."}`,
          isError: true,
        };
      }
    }

    let scriptContent = "";
    if (hasScript) {
      scriptContent = String(input["Script"]);
    } else {
      try {
        const resolvedScript = await resolveSafeWorkspacePath(
          params.workspaceDir,
          String(input["ScriptPath"])
        );
        scriptContent = await fs.readFile(resolvedScript, "utf8");
      } catch (err) {
        return {
          content: `Error: Could not read ScriptPath (${err instanceof Error ? err.message : "unknown error"}).`,
          isError: true,
        };
      }
    }

    const workflowId = `wf-${randomUUID().slice(0, 8)}`;
    const record: WorkflowRunRecord = {
      workflowId,
      description,
      status: "running",
      startedAt: Date.now(),
      phases: [],
    };
    records.set(workflowId, record);

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "sara-workflow-"));
    const sdkPath = path.join(tempDir, "agy_workflow.py");
    const runnerPath = path.join(tempDir, "runner.py");
    const scriptPath = path.join(tempDir, "workflow_script.py");
    const resultPath = path.join(tempDir, "result.json");
    await fs.writeFile(sdkPath, PYTHON_SDK_SOURCE, "utf8");
    await fs.writeFile(runnerPath, PYTHON_RUNNER_SOURCE, "utf8");
    await fs.writeFile(scriptPath, scriptContent, "utf8");

    const token = randomBytes(24).toString("hex");
    const runController = new AbortController();
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const combinedSignal = params.signal
      ? AbortSignal.any([runController.signal, params.signal, timeoutSignal])
      : AbortSignal.any([runController.signal, timeoutSignal]);

    const server = http.createServer(async (req, res) => {
      if (req.headers["x-workflow-token"] !== token || req.method !== "POST") {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Forbidden" }));
        return;
      }
      try {
        const body = await readJsonBody(req);
        if (req.url === "/agent") {
          const out = await params.runAgentTask({
            prompt: String(body["prompt"] ?? ""),
            role: String(body["role"] ?? "Workflow Worker"),
            typeName: String(body["typeName"] ?? "self"),
            model: String(body["model"] ?? "inherit"),
            workspace: String(body["workspace"] ?? "inherit"),
            signal: combinedSignal,
          });
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(out));
          return;
        }
        if (req.url === "/call_tool") {
          const out = await params.callWorkflowTool(
            String(body["name"] ?? ""),
            (body["input"] as Record<string, unknown>) ?? {},
            combinedSignal
          );
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(out));
          return;
        }
        if (req.url === "/phase") {
          const phaseName = String(body["name"] ?? "")
            .trim()
            .slice(0, 80);
          const phaseStatus =
            body["status"] === "failed"
              ? "failed"
              : body["status"] === "completed"
                ? "completed"
                : "active";
          if (phaseName && !record.phases.includes(phaseName)) {
            record.phases.push(phaseName);
          }
          params.onProgress?.({
            type: "activity",
            id: `${workflowId}-phase-${record.phases.length}`,
            kind: "agent",
            summary: `Workflow phase: ${phaseName || "step"}`,
            status: phaseStatus,
          });
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
          return;
        }
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Unknown RPC endpoint" }));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ok: false,
            error: err instanceof Error ? err.message : "Workflow RPC error",
          })
        );
      }
    });

    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === "string") {
      server.close();
      await fs.rm(tempDir, { recursive: true, force: true });
      return { content: "Error: Failed to bind workflow RPC bridge.", isError: true };
    }

    const bridgeUrl = `http://127.0.0.1:${addr.port}`;
    const child = spawn(pythonBinary, [runnerPath], {
      cwd,
      env: {
        ...process.env,
        PYTHONPATH: process.env["PYTHONPATH"]
          ? `${tempDir}${path.delimiter}${process.env["PYTHONPATH"]}`
          : tempDir,
        SARA_WORKFLOW_BRIDGE_URL: bridgeUrl,
        SARA_WORKFLOW_BRIDGE_TOKEN: token,
        SARA_WORKFLOW_ARGS: JSON.stringify(rawArgs ?? {}),
        SARA_WORKFLOW_SCRIPT_PATH: scriptPath,
        SARA_WORKFLOW_RESULT_PATH: resultPath,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    activeRuns.set(workflowId, { child, controller: runController });

    const onAbort = () => {
      child.kill("SIGTERM");
    };
    combinedSignal.addEventListener("abort", onAbort, { once: true });

    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (chunk: Buffer | string) => {
      if (stdout.length < 32_000) stdout += String(chunk);
    });
    child.stderr?.on("data", (chunk: Buffer | string) => {
      if (stderr.length < 16_000) stderr += String(chunk);
    });

    let backgrounded = false;
    const completionPromise = new Promise<WorkflowRunRecord>((resolve) => {
      child.once("close", async (code) => {
        combinedSignal.removeEventListener("abort", onAbort);
        activeRuns.delete(workflowId);
        server.close();

        let parsedResult: { ok?: boolean; result?: unknown; error?: string } | null = null;
        try {
          const raw = await fs.readFile(resultPath, "utf8");
          parsedResult = JSON.parse(raw) as { ok?: boolean; result?: unknown; error?: string };
        } catch {
          parsedResult = null;
        }
        await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);

        record.finishedAt = Date.now();
        record.stdout = stdout.slice(0, 12_000);
        record.stderr = stderr.slice(0, 6_000);

        if (combinedSignal.aborted) {
          record.status = "aborted";
          record.error = "Workflow aborted or timed out.";
        } else if (code === 0 && parsedResult?.ok !== false) {
          record.status = "completed";
          record.result = parsedResult?.result ?? null;
        } else {
          record.status = "failed";
          record.error =
            parsedResult?.error || stderr.trim() || `Python exited with code ${String(code)}`;
        }

        if (backgrounded && !disposed && !params.signal?.aborted) {
          params.onWakeupNotification(
            `[Workflow ${record.workflowId} (${record.description}) | status=${record.status}]:\n${JSON.stringify(
              {
                status: record.status,
                phases: record.phases,
                ...(record.result !== undefined ? { result: record.result } : {}),
                ...(record.stdout ? { stdout: record.stdout } : {}),
                ...(record.error ? { error: record.error } : {}),
              }
            )}`
          );
        }
        resolve(record);
      });

      child.once("error", async (err) => {
        combinedSignal.removeEventListener("abort", onAbort);
        activeRuns.delete(workflowId);
        server.close();
        await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
        record.finishedAt = Date.now();
        record.status = "failed";
        record.error = err.message;
        if (backgrounded && !disposed && !params.signal?.aborted) {
          params.onWakeupNotification(
            `[Workflow ${record.workflowId} (${record.description}) | status=failed]:\nError: ${err.message}`
          );
        }
        resolve(record);
      });
    });

    if (waitMs > 0) {
      const settled = await Promise.race([
        completionPromise.then((rec) => ({ done: true as const, rec })),
        new Promise<{ done: false }>((resolve) =>
          setTimeout(() => resolve({ done: false }), waitMs)
        ),
      ]);
      if (settled.done) {
        return {
          content: JSON.stringify({
            workflowId,
            status: settled.rec.status,
            phases: settled.rec.phases,
            ...(settled.rec.result !== undefined ? { result: settled.rec.result } : {}),
            ...(settled.rec.stdout ? { stdout: settled.rec.stdout } : {}),
            ...(settled.rec.error ? { error: settled.rec.error } : {}),
          }),
          ...(settled.rec.status === "failed" || settled.rec.status === "aborted"
            ? { isError: true }
            : {}),
        };
      }
    }

    backgrounded = true;
    return {
      content: JSON.stringify({
        workflowId,
        status: "running",
        description,
        note: "Workflow is running in the background; you will be notified automatically when it completes.",
      }),
    };
  };

  return {
    executeRunWorkflow,
    hasActiveWorkflows: () => activeRuns.size > 0,
    getRecord: (workflowId) => records.get(workflowId),
    dispose: async () => {
      disposed = true;
      for (const { child, controller } of activeRuns.values()) {
        controller.abort("workflow_disposed");
        child.kill("SIGTERM");
      }
      activeRuns.clear();
    },
  };
}
