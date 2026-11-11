import assert from "node:assert/strict";
import test from "node:test";
import {
  deleteArtifactItem,
  getStoredArtifactVersions,
  getStoredArtifacts,
  saveArtifactItem,
  updateStoredArtifactOrganization,
} from "./artifactStore";

function createStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    clear: () => values.clear(),
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  };
}

test("deleting a local artifact also removes its saved version history", () => {
  const storage = createStorage();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: storage, dispatchEvent: () => true } as unknown as Window,
  });
  storage.setItem(
    "openedup_artifacts_v1",
    JSON.stringify([
      { id: "artifact-to-delete", title: "Delete me" },
      { id: "keep-artifact", title: "Keep me" },
    ])
  );
  storage.setItem(
    "openedup_artifact_versions_v1",
    JSON.stringify({
      "artifact-to-delete": [{ id: "old-version", content: "old" }],
      "keep-artifact": [{ id: "kept-version", content: "keep" }],
    })
  );

  deleteArtifactItem("artifact-to-delete");

  assert.deepEqual(JSON.parse(storage.getItem("openedup_artifacts_v1") || "[]"), [
    { id: "keep-artifact", title: "Keep me" },
  ]);
  assert.deepEqual(getStoredArtifactVersions("artifact-to-delete"), []);
  assert.deepEqual(getStoredArtifactVersions("keep-artifact"), [
    { id: "kept-version", content: "keep" },
  ]);
  delete (globalThis as { window?: Window }).window;
});

test("reserved legacy artifacts stay hidden from other accounts and anonymous writes", () => {
  const storage = createStorage();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: storage, dispatchEvent: () => true } as unknown as Window,
  });
  storage.setItem("openedup_artifacts_v1:import-owner", "account-a");
  const legacyArtifact = {
    id: "legacy-private-artifact",
    title: "Private legacy artifact",
    category: "Documents",
    content: "Account A content",
    createdAt: 1,
    updatedAt: 1,
  };
  storage.setItem("openedup_artifacts_v1", JSON.stringify([legacyArtifact]));

  assert.deepEqual(getStoredArtifacts("account-a"), [legacyArtifact]);
  assert.deepEqual(getStoredArtifacts("account-b"), []);
  assert.deepEqual(getStoredArtifacts(null), []);

  const anonymousArtifact = saveArtifactItem({
    title: "Anonymous artifact",
    category: "Documents",
    content: "Anonymous content",
  });

  assert.deepEqual(JSON.parse(storage.getItem("openedup_artifacts_v1") || "[]"), [legacyArtifact]);
  assert.deepEqual(getStoredArtifacts("account-b"), [
    {
      id: anonymousArtifact.id,
      title: anonymousArtifact.title,
      category: anonymousArtifact.category,
      content: anonymousArtifact.content,
      isShared: false,
      isFavorite: false,
      tags: [],
      createdAt: anonymousArtifact.createdAt,
      updatedAt: anonymousArtifact.updatedAt,
    },
  ]);
  assert.deepEqual(getStoredArtifacts(null), getStoredArtifacts("account-b"));
  delete (globalThis as { window?: Window }).window;
});

test("saving an existing artifact preserves creation time and pushes previous version to history", () => {
  const storage = createStorage();
  let eventDispatched = false;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: storage,
      dispatchEvent: (event: CustomEvent) => {
        if (event.type === "openedup-artifacts-sync") eventDispatched = true;
        return true;
      },
    } as unknown as Window,
  });

  const initial = saveArtifactItem({
    id: "art-custom-1",
    title: "Initial Artifact",
    category: "Code",
    content: "const a = 1;",
    language: "typescript",
  });

  assert.equal(initial.id, "art-custom-1");
  assert.equal(eventDispatched, true);

  // Update the artifact
  eventDispatched = false;
  const updated = saveArtifactItem({
    id: "art-custom-1",
    title: "Updated Artifact",
    category: "Code",
    content: "const a = 2;",
    language: "typescript",
  });

  assert.equal(updated.id, "art-custom-1");
  assert.equal(updated.title, "Updated Artifact");
  assert.equal(updated.createdAt, initial.createdAt);
  assert.equal(eventDispatched, true);

  // Check version history has recorded the previous version
  const versions = getStoredArtifactVersions("art-custom-1");
  assert.equal(versions.length, 1);
  assert.equal(versions[0]?.title, "Initial Artifact");
  assert.equal(versions[0]?.content, "const a = 1;");

  delete (globalThis as { window?: Window }).window;
});

test("updateStoredArtifactOrganization modifies favorite, collection, and normalizes tags", () => {
  const storage = createStorage();
  let syncDispatched = false;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: storage,
      dispatchEvent: (event: CustomEvent) => {
        if (event.type === "openedup-artifacts-sync") syncDispatched = true;
        return true;
      },
    } as unknown as Window,
  });

  saveArtifactItem({
    id: "art-org-1",
    title: "Organization Test",
    category: "Documents",
    content: "Important doc",
  });

  // Updating non-existent returns null
  assert.equal(
    updateStoredArtifactOrganization("non-existent-id", { isFavorite: true }),
    null
  );

  // Update existing artifact organization
  syncDispatched = false;
  const updated = updateStoredArtifactOrganization("art-org-1", {
    isFavorite: true,
    collection: "Architecture",
    tags: ["system", "System", " ARCH ", "", "database"],
  });

  assert.notEqual(updated, null);
  assert.equal(updated?.isFavorite, true);
  assert.equal(updated?.collection, "Architecture");
  // Tags should be trimmed, deduplicated case-insensitively, and empty entries omitted
  assert.deepEqual(updated?.tags, ["system", "ARCH", "database"]);
  assert.equal(syncDispatched, true);

  delete (globalThis as { window?: Window }).window;
});

test("artifactStore handles corrupt JSON and missing keys gracefully", () => {
  const storage = createStorage();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: storage, dispatchEvent: () => true } as unknown as Window,
  });

  // Corrupted artifacts JSON
  storage.setItem("openedup_artifacts_v1", "not-valid-json{{{");
  assert.deepEqual(getStoredArtifacts(null), []);

  // Corrupted version history JSON
  storage.setItem("openedup_artifact_versions_v1", "{corrupted");
  assert.deepEqual(getStoredArtifactVersions("art-1"), []);

  // Deleting non-existent ID does not throw
  assert.doesNotThrow(() => {
    deleteArtifactItem("never-existed-id");
  });

  delete (globalThis as { window?: Window }).window;
});

