import { useEffect, useState } from "react";

export type PluginCategory = "Productivity" | "Writing" | "Developer Tools" | "Research";

export type PluginId =
  | "document-grounding"
  | "workspace-context"
  | "executive-directness"
  | "code-runner"
  | "web-research"
  | "latex-formatter"
  | "git-companion";

export interface ChatPluginDefinition {
  id: PluginId;
  name: string;
  description: string;
  category: PluginCategory;
  featured: boolean;
  version?: string;
  author?: string;
  permissions: string[];
}

export const CHAT_PLUGINS: ChatPluginDefinition[] = [
  {
    id: "document-grounding",
    name: "Document Grounding",
    description: "Find relevant supplied document chapters and include source page ranges.",
    category: "Productivity",
    featured: true,
    version: "1.2.0",
    author: "OpenedUP Core",
    permissions: [
      "Read chapter metadata attached to this chat",
      "Inspect document summaries and references",
    ],
  },
  {
    id: "workspace-context",
    name: "Workspace Context",
    description:
      "Apply project instructions, inspect supplied file lists, and retain session variables.",
    category: "Productivity",
    featured: true,
    version: "1.1.0",
    author: "OpenedUP Core",
    permissions: [
      "Read project instructions",
      "Read attached file names",
      "Access workspace context",
    ],
  },
  {
    id: "executive-directness",
    name: "Executive Directness",
    description:
      "Prefer concise, actionable answers with the conclusion and recommendations first.",
    category: "Writing",
    featured: false,
    version: "1.0.4",
    author: "OpenedUP Core",
    permissions: ["Set response-format guidance", "Enforce executive summary hierarchy"],
  },
  {
    id: "code-runner",
    name: "Code Sandbox",
    description:
      "Execute and validate JavaScript, TypeScript, and Python snippets with safe execution boundaries.",
    category: "Developer Tools",
    featured: true,
    version: "1.3.1",
    author: "OpenedUP Core",
    permissions: [
      "Execute scratch scripts in ephemeral environment",
      "Capture stdout and stderr streams",
    ],
  },
  {
    id: "web-research",
    name: "Web Research Assistant",
    description:
      "Perform targeted web searches and fetch live source citations for fact verification.",
    category: "Research",
    featured: true,
    version: "1.0.2",
    author: "OpenedUP Core",
    permissions: ["Perform web searches", "Retrieve citation summaries and external references"],
  },
  {
    id: "latex-formatter",
    name: "LaTeX Math Typesetter",
    description:
      "Render complex formulas, math derivations, and technical proofs cleanly in KaTeX notation.",
    category: "Writing",
    featured: false,
    version: "1.0.1",
    author: "Community",
    permissions: ["Format mathematical equations with KaTeX", "Validate LaTeX syntax"],
  },
  {
    id: "git-companion",
    name: "Git Branch Insights",
    description:
      "Inspect repository commit history, compare branch changes, and generate clean commit messages.",
    category: "Developer Tools",
    featured: false,
    version: "1.0.0",
    author: "Community",
    permissions: ["Inspect repository commit history", "Generate conventional commit messages"],
  },
];

export const PLUGIN_CATEGORIES: PluginCategory[] = [
  "Productivity",
  "Writing",
  "Developer Tools",
  "Research",
];

const STORAGE_KEY = "openedup_installed_chat_plugins_v1";
const CHANGE_EVENT = "openedup-plugins-changed";

export function getInstalledPluginIds(): PluginId[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((id): id is PluginId => CHAT_PLUGINS.some((plugin) => plugin.id === id));
  } catch {
    return [];
  }
}

export function setPluginInstalled(id: PluginId, installed: boolean) {
  const current = new Set(getInstalledPluginIds());
  if (installed) current.add(id);
  else current.delete(id);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...current]));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function togglePluginInstalled(id: PluginId) {
  const current = new Set(getInstalledPluginIds());
  if (current.has(id)) current.delete(id);
  else current.add(id);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...current]));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useInstalledPluginIds(): PluginId[] {
  const [installed, setInstalled] = useState<PluginId[]>(getInstalledPluginIds);
  useEffect(() => {
    const refresh = () => setInstalled(getInstalledPluginIds());
    window.addEventListener(CHANGE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return installed;
}
