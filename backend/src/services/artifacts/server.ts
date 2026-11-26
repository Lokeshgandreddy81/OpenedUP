import path from "node:path";
import { ArtifactRepository } from "../../domains/artifacts/repositories/artifactRepository.js";
import { createArtifactsServiceApp } from "./app.js";
import { openArtifactsFixtureDatabase } from "./fixtureDatabase.js";

if (process.env["VERCEL"] === "1" || process.env["NODE_ENV"] === "production") {
  throw new Error("The Artifacts rehearsal server is local-only and cannot run in production.");
}
if (process.env["DATABASE_URL"]?.trim()) {
  throw new Error(
    "The Artifacts rehearsal server refuses DATABASE_URL; use an isolated SQLite fixture database."
  );
}

const configuredDatabasePath = process.env["ARTIFACTS_REHEARSAL_DB_PATH"]?.trim();
if (!configuredDatabasePath) {
  throw new Error(
    "Set ARTIFACTS_REHEARSAL_DB_PATH to a disposable local fixture database before starting the rehearsal."
  );
}

const databasePath = path.resolve(configuredDatabasePath);
const { database, client } = openArtifactsFixtureDatabase(databasePath);
const repository = new ArtifactRepository(client, "sqlite");
const app = createArtifactsServiceApp({ repository });
const port = Number(process.env["ARTIFACTS_PORT"] || 4317);
const server = app.listen(port, "127.0.0.1", () => {
  console.info(JSON.stringify({ event: "artifacts-rehearsal-started", port }));
});

function shutdown(): void {
  server.close(() => {
    database.close();
    process.exit(0);
  });
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
