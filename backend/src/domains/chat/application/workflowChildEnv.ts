import path from "node:path";

/**
 * Environment variables the Python workflow child is allowed to inherit.
 * Everything else — provider keys, BYOK_ENCRYPTION_KEY, Supabase/DATABASE_URL,
 * CRON_SECRET, etc. — is dropped so a workflow script cannot read or exfiltrate
 * server secrets via os.environ.
 */
const WORKFLOW_CHILD_ENV_ALLOWLIST: ReadonlySet<string> = new Set([
  "PATH",
  "HOME",
  "TMPDIR",
  "TMP",
  "TEMP",
  "LANG",
  "LC_ALL",
  "LC_CTYPE",
  "TZ",
  "PYTHONHOME",
  "PYTHONUSERBASE",
  "PYTHONIOENCODING",
  "SSL_CERT_FILE",
  "SSL_CERT_DIR",
  "REQUESTS_CA_BUNDLE",
  "SYSTEMROOT",
  "WINDIR",
]);

export interface WorkflowChildEnvParams {
  baseEnv: NodeJS.ProcessEnv;
  tempDir: string;
  bridgeUrl: string;
  bridgeToken: string;
  rawArgs: Record<string, unknown>;
  scriptPath: string;
  resultPath: string;
}

/**
 * Builds the minimal environment for the workflow child process. Secrets are
 * never copied; only the runtime plumbing the Python SDK needs is provided.
 */
export function buildWorkflowChildEnv(params: WorkflowChildEnvParams): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const key of WORKFLOW_CHILD_ENV_ALLOWLIST) {
    const value = params.baseEnv[key];
    if (value !== undefined) env[key] = value;
  }
  env["PYTHONPATH"] = params.baseEnv["PYTHONPATH"]
    ? `${params.tempDir}${path.delimiter}${params.baseEnv["PYTHONPATH"]}`
    : params.tempDir;
  env["SARA_WORKFLOW_BRIDGE_URL"] = params.bridgeUrl;
  env["SARA_WORKFLOW_BRIDGE_TOKEN"] = params.bridgeToken;
  env["SARA_WORKFLOW_ARGS"] = JSON.stringify(params.rawArgs);
  env["SARA_WORKFLOW_SCRIPT_PATH"] = params.scriptPath;
  env["SARA_WORKFLOW_RESULT_PATH"] = params.resultPath;
  return env;
}
