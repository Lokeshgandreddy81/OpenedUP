import assert from "node:assert/strict";
import test from "node:test";
import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ModelCatalogModal, buildModelCatalogSections } from "./ModelCatalogModal.js";

test("buildModelCatalogSections distinguishes Free-key-required from ready and includes live discovered models", () => {
  const withoutOpenRouter = buildModelCatalogSections({
    hasKey: (provider) => provider === "google",
    hasAccessToFreeModels: false,
    query: "",
    filter: "all",
  });

  assert.equal(withoutOpenRouter[0]?.id, "free");
  assert.equal(withoutOpenRouter[0]?.label, "OpenRouter Free ($0/M)");
  assert.equal(withoutOpenRouter[0]?.connected, false);

  const connectedWithoutOpenRouter = buildModelCatalogSections({
    hasKey: (provider) => provider === "google",
    hasAccessToFreeModels: false,
    query: "",
    filter: "connected",
  });
  assert.deepEqual(
    connectedWithoutOpenRouter.map((section) => section.id),
    ["google"]
  );

  const withLiveDiscovery = buildModelCatalogSections({
    hasKey: (provider) => provider === "custom",
    hasAccessToFreeModels: true,
    discoveredModelsByProvider: {
      custom: [{ id: "openai/gpt-4o-mini", name: "GPT-4o mini" }],
    },
    query: "",
    filter: "connected",
  });
  assert.equal(withLiveDiscovery[0]?.id, "free");
  assert.equal(withLiveDiscovery[0]?.connected, true);
  assert.equal(withLiveDiscovery[1]?.id, "custom");
  assert.deepEqual(withLiveDiscovery[1]?.discoveredModels, [
    { id: "openai/gpt-4o-mini", name: "GPT-4o mini" },
  ]);
});

test("buildModelCatalogSections respects connected filter and search query", () => {
  const connectedOnlyWithoutFree = buildModelCatalogSections({
    hasKey: (provider) => provider === "google",
    query: "",
    filter: "connected",
  });

  assert.deepEqual(
    connectedOnlyWithoutFree.map((section) => section.id),
    ["google"]
  );

  const connectedOnlyWithFree = buildModelCatalogSections({
    hasKey: (provider) => provider === "google",
    hasAccessToFreeModels: true,
    query: "",
    filter: "connected",
  });

  assert.deepEqual(
    connectedOnlyWithFree.map((section) => section.id),
    ["free", "google"]
  );

  const filteredByQuery = buildModelCatalogSections({
    hasKey: () => false,
    query: "gemini-3.5-flash-lite",
    filter: "all",
  });
  assert.equal(filteredByQuery.length, 1);
  assert.equal(filteredByQuery[0]?.id, "google");
});

test("ModelCatalogModal renders OpenCode-style grouped catalog with Google listing badges", () => {
  const markup = renderToStaticMarkup(
    createElement(ModelCatalogModal, {
      selectedModel: "gemini-3.5-flash-lite",
      hasKey: (provider) => provider === "google",
      googleModelAvailability: {
        "gemini-3.5-flash-lite": true,
        "gemini-3.8-flash": false,
      },
      isCheckingGoogleModels: false,
      modalRef: createRef<HTMLElement>(),
      closeButtonRef: createRef<HTMLButtonElement>(),
      onSelectModel: () => {},
      onClose: () => {},
    })
  );

  assert.match(markup, /Search models or providers…/);
  assert.match(markup, /Catalog checked/);
  assert.match(markup, /Listed/);
  assert.match(markup, /Not listed for this Google key/);
  assert.match(markup, /Key required/);
});
