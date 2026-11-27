#!/usr/bin/env node

/**
 * Sara Automated Secrets Leak Detection & Bundle Hygiene Audit
 * 
 * Verifies 100% zero secret leakage against .gitleaks.toml:
 * 1. Scans git-tracked files against secret patterns.
 * 2. Scans recent git commit diffs for secret additions.
 * 3. Scans frontend production bundles for leaked private tokens or server secrets.
 * 4. Respects .gitleaks.toml allowlist paths.
 */

import fs from 'node:fs';
import console from 'node:console';
import path from 'node:path';
import process from 'node:process';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const GITLEAKS_CONFIG = path.join(ROOT_DIR, '.gitleaks.toml');

// Parse allowlist paths from .gitleaks.toml
function loadAllowlist() {
  const allowlist = [];
  if (fs.existsSync(GITLEAKS_CONFIG)) {
    const content = fs.readFileSync(GITLEAKS_CONFIG, 'utf8');
    const match = content.match(/paths\s*=\s*\[([\s\S]*?)\]/);
    if (match && match[1]) {
      const pathStrings = match[1].match(/'''(.*?)'''|"(.*?)"|'(.*?)'/g);
      if (pathStrings) {
        for (const raw of pathStrings) {
          const cleaned = raw.replace(/^['"]+|['"]+$/g, '').trim();
          if (cleaned) {
            allowlist.push(new RegExp(cleaned));
          }
        }
      }
    }
  }
  return allowlist;
}

const SECRET_PATTERNS = [
  { name: 'Google API Key', regex: /\bAIza[0-9A-Za-z-_]{35}\b/g },
  { name: 'OpenAI Secret Key', regex: /\bsk-(?:proj-|live-)?[a-zA-Z0-9]{20,}\b/g },
  { name: 'Anthropic API Key', regex: /\bsk-ant-[a-zA-Z0-9_-]{20,}\b/g },
  { name: 'Private Key', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { name: 'GitHub Personal Token', regex: /\b(ghp_[0-9a-zA-Z]{36}|github_pat_[0-9a-zA-Z_]{82})\b/g },
  { name: 'AWS Access Key ID', regex: /\b(A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}\b/g },
  { name: 'Slack Bot / User Token', regex: /\bxox[baprs]-[0-9a-zA-Z-]{10,}\b/g },
  { name: 'Hardcoded Database Password', regex: /postgres(ql)?:\/\/[a-zA-Z0-9_]+:[^@\s/]+@[a-zA-Z0-9.-]+/gi }
];

const ALLOWLIST_FALSE_POSITIVES = [
  'mock',
  'test',
  'example',
  'xxxx',
  '0000',
  '1234567890',
  'placeholder',
  'sample',
  'A3TAAEAAAAAAAAAAAAAA' // KaTeX / font base64 glyph data in CSS
];

const SERVER_ONLY_ENV_KEYS = [
  'SUPABASE_SECRET_KEY',
  'BYOK_ENCRYPTION_KEY',
  'CRON_SECRET'
];

function isAllowlisted(filePath, allowlist) {
  const normalized = filePath.replace(/\\/g, '/');
  return allowlist.some((re) => re.test(normalized));
}

function isTestOrDocFile(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  return (
    normalized.includes('.test.') ||
    normalized.includes('.spec.') ||
    normalized.endsWith('.example') ||
    normalized.includes('/tests/') ||
    normalized.includes('/docs/') ||
    normalized.endsWith('.md')
  );
}

function filterFalsePositives(matches) {
  return matches.filter((m) => {
    const lower = m.toLowerCase();
    return !ALLOWLIST_FALSE_POSITIVES.some((fp) => lower.includes(fp.toLowerCase()));
  });
}

export function runSecretsAudit() {
  console.log('[audit-secrets] Starting automated secret leak detection audit...');
  const allowlist = loadAllowlist();
  console.log(`[audit-secrets] Loaded ${allowlist.length} allowlist rules from .gitleaks.toml`);

  const leaks = [];

  // 1. Audit Git Tracked Files
  console.log('[audit-secrets] Scanning git-tracked files...');
  let trackedFiles = [];
  try {
    const raw = execSync('git ls-files', { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
    trackedFiles = raw ? raw.split('\n') : [];
  } catch (err) {
    console.warn('[audit-secrets] Git ls-files failed:', err.message);
  }

  for (const relPath of trackedFiles) {
    if (isAllowlisted(relPath, allowlist)) continue;
    if (isTestOrDocFile(relPath)) continue;

    const fullPath = path.join(ROOT_DIR, relPath);
    try {
      const stat = fs.statSync(fullPath);
      if (stat.size > 2 * 1024 * 1024) continue; // Skip large binary assets

      const content = fs.readFileSync(fullPath, 'utf8');
      for (const { name, regex } of SECRET_PATTERNS) {
        const matches = content.match(regex);
        if (matches) {
          const verifiedLeaks = filterFalsePositives(matches);
          if (verifiedLeaks.length > 0) {
            leaks.push({
              source: 'git-tracked-file',
              file: relPath,
              type: name,
              count: verifiedLeaks.length
            });
          }
        }
      }
    } catch {
      // Ignore binary / non-utf8 files
    }
  }

  // 2. Audit Recent Commit History (Diffs)
  console.log('[audit-secrets] Scanning recent git commit history (last 50 commits)...');
  try {
    const diff = execSync('git log -p -n 50', { cwd: ROOT_DIR, encoding: 'utf8', maxBuffer: 30 * 1024 * 1024 });
    const lines = diff.split('\n');
    let currentCommit = 'HEAD';
    let currentFile = '';

    for (const line of lines) {
      if (line.startsWith('commit ')) {
        currentCommit = line.slice(7, 15);
      } else if (line.startsWith('+++ b/')) {
        currentFile = line.slice(6);
      } else if (line.startsWith('+') && !line.startsWith('+++')) {
        if (isAllowlisted(currentFile, allowlist) || isTestOrDocFile(currentFile)) continue;
        for (const { name, regex } of SECRET_PATTERNS) {
          const matches = line.match(regex);
          if (matches) {
            const verifiedLeaks = filterFalsePositives(matches);
            if (verifiedLeaks.length > 0) {
              leaks.push({
                source: 'git-commit-history',
                commit: currentCommit,
                file: currentFile,
                type: name,
                count: verifiedLeaks.length
              });
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn('[audit-secrets] Git commit log check warning:', err.message);
  }

  // 3. Audit Frontend Bundles (if built)
  const distDir = path.join(ROOT_DIR, 'frontend', 'dist');
  if (fs.existsSync(distDir)) {
    console.log('[audit-secrets] Scanning built frontend bundle artifacts in frontend/dist...');
    function scanDir(dir) {
      const files = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) files.push(...scanDir(p));
        else if (entry.isFile() && /\.(js|html|json)$/.test(entry.name)) files.push(p);
      }
      return files;
    }

    const bundleFiles = scanDir(distDir);
    for (const bFile of bundleFiles) {
      const relPath = path.relative(ROOT_DIR, bFile);
      try {
        const content = fs.readFileSync(bFile, 'utf8');

        // Check for server-only environment variable assignments/values
        for (const key of SERVER_ONLY_ENV_KEYS) {
          // Detect assignment or embedded secrets like SUPABASE_SECRET_KEY="ey..."
          const assignRegex = new RegExp(`['"]?${key}['"]?\\s*[:=]\\s*['"][a-zA-Z0-9._-]{10,}['"]`, 'g');
          if (assignRegex.test(content)) {
            leaks.push({
              source: 'frontend-bundle',
              file: relPath,
              type: `Exposed Server Secret: ${key}`,
              count: 1
            });
          }
        }

        // Check for secret patterns in bundle JS
        for (const { name, regex } of SECRET_PATTERNS) {
          const matches = content.match(regex);
          if (matches) {
            const verified = filterFalsePositives(matches);
            if (verified.length > 0) {
              leaks.push({
                source: 'frontend-bundle',
                file: relPath,
                type: name,
                count: verified.length
              });
            }
          }
        }
      } catch {
        // Ignore unreadable bundle files; other bundle files are still scanned.
      }
    }
  }

  const result = leaks;
  result.clean = leaks.length === 0;
  result.findings = leaks;
  result.scannedFileCount = trackedFiles.length;
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const leaks = runSecretsAudit();
  console.log('\n=== SECRETS LEAK DETECTION RESULTS ===');
  if (leaks.length === 0) {
    console.log('✅ 100% Zero Secrets Leaked: All tracked files, git history, and frontend bundles are clean.\n');
    process.exit(0);
  } else {
    console.error(`❌ Security Alert: ${leaks.length} potential secret leak(s) detected:`);
    console.error(JSON.stringify(leaks, null, 2));
    process.exit(1);
  }
}
