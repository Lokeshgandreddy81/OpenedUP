import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHAT_PLUGINS,
  getInstalledPluginIds,
  setPluginInstalled,
  togglePluginInstalled,
} from "./pluginStore";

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

test("plugin store returns empty array when no plugins are installed", () => {
  const storage = createStorage();
  const events: string[] = [];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: storage,
      dispatchEvent: (event: Event) => {
        events.push(event.type);
        return true;
      },
    } as unknown as Window,
  });

  assert.deepEqual(getInstalledPluginIds(), []);
});

test("installing and uninstalling plugins updates storage and dispatches change events", () => {
  const storage = createStorage();
  const events: string[] = [];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: storage,
      dispatchEvent: (event: Event) => {
        events.push(event.type);
        return true;
      },
    } as unknown as Window,
  });

  setPluginInstalled("document-grounding", true);
  assert.deepEqual(getInstalledPluginIds(), ["document-grounding"]);
  assert.equal(events.length, 1);
  assert.equal(events[0], "openedup-plugins-changed");

  togglePluginInstalled("workspace-context");
  assert.deepEqual(getInstalledPluginIds(), ["document-grounding", "workspace-context"]);
  assert.equal(events.length, 2);

  // Toggle off
  togglePluginInstalled("document-grounding");
  assert.deepEqual(getInstalledPluginIds(), ["workspace-context"]);
  assert.equal(events.length, 3);

  // Uninstall
  setPluginInstalled("workspace-context", false);
  assert.deepEqual(getInstalledPluginIds(), []);
  assert.equal(events.length, 4);
});

test("plugin store filters out invalid or corrupt IDs from storage", () => {
  const storage = createStorage();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: storage,
      dispatchEvent: () => true,
    } as unknown as Window,
  });

  storage.setItem(
    "openedup_installed_chat_plugins_v1",
    JSON.stringify(["invalid-plugin-id", "document-grounding", 12345])
  );

  assert.deepEqual(getInstalledPluginIds(), ["document-grounding"]);
});

test("all chat plugins conform to definition structure with valid categories", () => {
  for (const plugin of CHAT_PLUGINS) {
    assert.ok(plugin.id.length > 0);
    assert.ok(plugin.name.length > 0);
    assert.ok(plugin.description.length > 0);
    assert.ok(Array.isArray(plugin.permissions));
    assert.ok(["Productivity", "Writing", "Developer Tools", "Research"].includes(plugin.category));
  }
});
