export interface SecretFinding {
  file: string;
  type: string;
  detail: string;
}

export interface AuditSecretsResult extends Array<SecretFinding> {
  scannedFileCount: number;
  allowlistRules: string[];
  findings: SecretFinding[];
  clean: boolean;
}

export function runSecretsAudit(rootDir?: string): AuditSecretsResult;
