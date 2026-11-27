import console from "node:console";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";

const outfile = "dist/artifacts-rehearsal.js";
const result = await build({
  entryPoints: ["src/services/artifacts/server.ts"],
  outfile,
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  packages: "external",
  metafile: true,
});

const forbiddenInputs = [
  "src/platform/database/chatDatabase.ts",
  "src/platform/config/startupCheck.ts",
  "src/domains/credentials/application/credentialVault.ts",
];
const includedInputs = Object.keys(result.metafile.inputs);
const leakedInputs = forbiddenInputs.filter((forbidden) =>
  includedInputs.some((input) => input.endsWith(forbidden))
);
if (leakedInputs.length > 0) {
  throw new Error(
    `Artifacts rehearsal bundle imported forbidden monolith modules: ${leakedInputs.join(", ")}`
  );
}

const bundle = await readFile(outfile, "utf8");
const forbiddenMarkers = [
  "BYOK_ENCRYPTION_KEY",
  "CREATE TABLE IF NOT EXISTS provider_credentials",
  "CREATE TABLE IF NOT EXISTS conversations",
];
const leakedMarkers = forbiddenMarkers.filter((marker) => bundle.includes(marker));
if (leakedMarkers.length > 0) {
  throw new Error(
    `Artifacts rehearsal bundle contains forbidden monolith markers: ${leakedMarkers.join(", ")}`
  );
}

console.log(
  `Artifacts rehearsal bundle isolation verified (${includedInputs.length} source modules).`
);
