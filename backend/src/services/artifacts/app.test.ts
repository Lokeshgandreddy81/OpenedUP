import assert from "node:assert/strict";
import type { RequestHandler } from "express";
import test from "node:test";
import { ArtifactRepository } from "../../domains/artifacts/repositories/artifactRepository.js";
import { createArtifactsServiceApp } from "./app.js";
import { openArtifactsFixtureDatabase } from "./fixtureDatabase.js";

test("isolated Artifacts service preserves auth, owner writes, shared reads, history, and imports", async () => {
  const { database, client } = openArtifactsFixtureDatabase(":memory:");
  const fixtureTables = database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all() as Array<{ name: string }>;
  assert.deepEqual(
    fixtureTables.map(({ name }) => name),
    ["chat_artifact_versions", "chat_artifacts"]
  );
  const repository = new ArtifactRepository(client, "sqlite");
  const authenticate: RequestHandler = (req, res, next) => {
    const userId = req.header("x-fixture-user");
    if (!userId) {
      res.status(401).json({ error: "Fixture identity required." });
      return;
    }
    req.principal = { uid: userId };
    next();
  };
  const app = createArtifactsServiceApp({ repository, authenticate });
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const request = (path: string, user?: string, init: RequestInit = {}) =>
    fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(user ? { "X-Fixture-User": user } : {}),
        ...init.headers,
      },
    });

  try {
    const health = await request("/healthz");
    assert.deepEqual(await health.json(), {
      status: "ok",
      service: "artifacts",
      storageDriver: "sqlite",
    });
    const ready = await request("/readyz");
    assert.deepEqual(await ready.json(), {
      status: "ready",
      service: "artifacts",
      storageDriver: "sqlite",
      durableStorage: false,
    });
    assert.equal((await request("/api/artifacts")).status, 401);

    const created = await request("/api/artifacts", "owner-1", {
      method: "POST",
      body: JSON.stringify({ title: "Shared fixture", category: "Code", content: "v1" }),
    });
    assert.equal(created.status, 201);
    const { artifact } = (await created.json()) as { artifact: { id: string } };

    const updated = await request(`/api/artifacts/${artifact.id}`, "owner-1", {
      method: "PUT",
      body: JSON.stringify({
        title: "Shared fixture",
        category: "Code",
        content: "v2",
        isShared: true,
      }),
    });
    assert.equal(updated.status, 200);
    assert.equal((await request(`/api/artifacts/${artifact.id}`, "other-user")).status, 404);
    const sharedList = (await (await request("/api/artifacts", "other-user")).json()) as {
      artifacts: Array<{ id: string; content: string }>;
    };
    assert.ok(sharedList.artifacts.some((item) => item.id === artifact.id));

    const versions = (await (
      await request(`/api/artifacts/${artifact.id}/versions`, "owner-1")
    ).json()) as {
      versions: Array<{ content: string }>;
    };
    assert.equal(versions.versions[0]?.content, "v1");

    const importPayload = {
      artifacts: [
        {
          legacyId: "legacy-fixture-1",
          title: "Imported fixture",
          category: "Documents",
          content: "imported",
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    };
    const firstImport = await request("/api/artifacts/import", "owner-1", {
      method: "POST",
      body: JSON.stringify(importPayload),
    });
    const secondImport = await request("/api/artifacts/import", "owner-1", {
      method: "POST",
      body: JSON.stringify(importPayload),
    });
    assert.deepEqual(await firstImport.json(), { imported: 1, skipped: 0 });
    assert.deepEqual(await secondImport.json(), { imported: 0, skipped: 1 });
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    database.close();
  }
});
