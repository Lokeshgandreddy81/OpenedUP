import fs from "node:fs";
import console from "node:console";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRepoRoot = path.resolve(scriptDir, "..");
const sourceExtensions = new Set([".ts", ".tsx", ".mts", ".cts"]);
const fallbackCompilerOptions = {
  module: ts.ModuleKind.NodeNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  allowImportingTsExtensions: true,
};

function getCompilerOptions(repoRoot) {
  const configPath = path.join(repoRoot, "backend", "tsconfig.json");
  if (!fs.existsSync(configPath)) return fallbackCompilerOptions;
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  if (config.error) return fallbackCompilerOptions;
  return ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(configPath)).options;
}

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return walk(fullPath);
    return sourceExtensions.has(path.extname(entry.name)) ? [fullPath] : [];
  });
}

function getDomainName(repoRoot, filePath) {
  const relativePath = path.relative(repoRoot, filePath).split(path.sep).join("/");
  const match = relativePath.match(/^backend\/src\/domains\/([^/]+)\//);
  return match?.[1];
}

function collectModuleSpecifiers(sourceFile) {
  const specifiers = [];
  const visit = (node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      specifiers.push(node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      specifiers.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return specifiers;
}

export function collectDomainBoundaryViolations(repoRoot = defaultRepoRoot) {
  const domainsRoot = path.join(repoRoot, "backend", "src", "domains");
  if (!fs.existsSync(domainsRoot)) return [];

  const violations = [];
  const compilerOptions = getCompilerOptions(repoRoot);
  for (const sourcePath of walk(domainsRoot)) {
    if (/\.(test|spec)\.[cm]?tsx?$/.test(sourcePath)) continue;
    const sourceDomain = getDomainName(repoRoot, sourcePath);
    if (!sourceDomain) continue;

    const sourceText = fs.readFileSync(sourcePath, "utf8");
    const sourceFile = ts.createSourceFile(sourcePath, sourceText, ts.ScriptTarget.Latest, true);
    for (const specifier of collectModuleSpecifiers(sourceFile)) {
      const resolved = ts.resolveModuleName(specifier, sourcePath, compilerOptions, ts.sys)
        .resolvedModule?.resolvedFileName;
      if (!resolved) continue;
      const targetDomain = getDomainName(repoRoot, resolved);
      if (targetDomain && targetDomain !== sourceDomain) {
        violations.push({
          source: path.relative(repoRoot, sourcePath).split(path.sep).join("/"),
          target: path.relative(repoRoot, resolved).split(path.sep).join("/"),
          sourceDomain,
          targetDomain,
          specifier,
        });
      }
    }
  }
  return violations;
}

export function compareToBaseline(violations, baseline) {
  const actual = new Map(violations.map((edge) => [`${edge.source} -> ${edge.target}`, edge]));
  const approved = new Map(
    (baseline.allowedEdges ?? []).map((edge) => [`${edge.source} -> ${edge.target}`, edge])
  );
  return {
    added: [...actual].filter(([key]) => !approved.has(key)).map(([, edge]) => edge),
    removed: [...approved].filter(([key]) => !actual.has(key)).map(([, edge]) => edge),
    total: actual.size,
  };
}

export function main(repoRoot = defaultRepoRoot) {
  const violations = collectDomainBoundaryViolations(repoRoot);
  const baselinePath = path.join(repoRoot, "scripts", "backend-domain-boundary-baseline.json");
  const baseline = fs.existsSync(baselinePath)
    ? JSON.parse(fs.readFileSync(baselinePath, "utf8"))
    : { allowedEdges: [] };
  const delta = compareToBaseline(violations, baseline);
  if (delta.added.length === 0 && delta.removed.length === 0) {
    console.log(
      `Backend domain boundaries verified: ${delta.total} existing cross-domain edges are tracked; no new edges.`
    );
    return 0;
  }

  console.error("Backend domain dependency baseline changed:");
  for (const violation of delta.added) {
    console.error(`- ${violation.source} imports ${violation.target} (${violation.specifier})`);
  }
  for (const edge of delta.removed) {
    console.error(`- Remove resolved baseline edge: ${edge.source} -> ${edge.target}`);
  }
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
