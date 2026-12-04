import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  AgentWorkspaceLayoutMenu,
  resolveAgentWorkspaceGridSpec,
} from "./AgentWorkspaceLayoutMenu.js";

test("resolveAgentWorkspaceGridSpec adapts auto layout cleanly across any agent count", () => {
  assert.deepEqual(resolveAgentWorkspaceGridSpec(1, "auto"), {
    columns: 1,
    rows: 1,
    scrollableRows: false,
    scrollableColumns: false,
    heroLeftTriple: false,
  });

  assert.deepEqual(resolveAgentWorkspaceGridSpec(2, "auto"), {
    columns: 1,
    rows: 2,
    scrollableRows: false,
    scrollableColumns: false,
    heroLeftTriple: false,
  });

  assert.deepEqual(resolveAgentWorkspaceGridSpec(3, "auto"), {
    columns: 2,
    rows: 2,
    scrollableRows: false,
    scrollableColumns: false,
    heroLeftTriple: true,
  });

  assert.deepEqual(resolveAgentWorkspaceGridSpec(6, "auto"), {
    columns: 2,
    rows: 3,
    scrollableRows: true,
    scrollableColumns: false,
    heroLeftTriple: false,
  });
});

test("resolveAgentWorkspaceGridSpec supports columns, grid, and full-view modes", () => {
  assert.deepEqual(resolveAgentWorkspaceGridSpec(4, "columns"), {
    columns: 4,
    rows: 1,
    scrollableRows: false,
    scrollableColumns: true,
    heroLeftTriple: false,
  });

  assert.deepEqual(resolveAgentWorkspaceGridSpec(4, "grid"), {
    columns: 2,
    rows: 2,
    scrollableRows: false,
    scrollableColumns: false,
    heroLeftTriple: false,
  });

  assert.deepEqual(resolveAgentWorkspaceGridSpec(3, "full"), {
    columns: 2,
    rows: 2,
    scrollableRows: false,
    scrollableColumns: false,
    heroLeftTriple: true,
  });

  assert.deepEqual(resolveAgentWorkspaceGridSpec(6, "full"), {
    columns: 3,
    rows: 2,
    scrollableRows: false,
    scrollableColumns: false,
    heroLeftTriple: false,
  });
});

test("AgentWorkspaceLayoutMenu renders arrange and full-view controls cleanly", () => {
  const markup = renderToStaticMarkup(
    createElement(AgentWorkspaceLayoutMenu, {
      layout: "auto",
      onChangeLayout: () => {},
    })
  );

  assert.match(markup, /data-testid="agent-layout-menu-trigger"/);
  assert.match(markup, /aria-label="Arrange agent views"/);
  assert.match(markup, /data-testid="agent-layout-full-toggle"/);
  assert.match(markup, /aria-label="Expand agents full width"/);
});
