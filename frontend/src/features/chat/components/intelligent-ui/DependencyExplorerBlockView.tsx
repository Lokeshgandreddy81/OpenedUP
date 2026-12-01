import React from "react";
import type { PresentationDependencyExplorerBlock } from "@charan-interiors/contracts";

const nodeTypeLabels: Record<PresentationDependencyExplorerBlock["nodes"][number]["type"], string> =
  {
    decision: "Decision",
    task: "Task",
    milestone: "Milestone",
  };

export const DependencyExplorerBlockView: React.FC<{
  block: PresentationDependencyExplorerBlock;
}> = ({ block }) => {
  const nodesById = new Map(block.nodes.map((node) => [node.id, node]));
  const dependenciesByDependent = new Map<
    string,
    PresentationDependencyExplorerBlock["dependencies"]
  >();
  block.dependencies.forEach((dependency) => {
    dependenciesByDependent.set(dependency.dependentId, [
      ...(dependenciesByDependent.get(dependency.dependentId) ?? []),
      dependency,
    ]);
  });

  return (
    <section
      className="space-y-3 py-1"
      data-presentation-block="dependency_explorer"
      aria-label={block.title}
    >
      <header className="space-y-1">
        <h3 className="font-serif text-[18px] leading-tight text-neutral-950">{block.title}</h3>
        <p className="text-[12px] text-neutral-600">
          {block.nodes.length} items <span aria-hidden="true">·</span> {block.dependencies.length}{" "}
          dependencies
        </p>
      </header>
      <ul
        aria-label="Declared dependencies"
        className="!list-none !p-0 divide-y divide-neutral-200"
      >
        {block.nodes.flatMap((node) =>
          (dependenciesByDependent.get(node.id) ?? []).map((dependency) => {
            const prerequisite = nodesById.get(dependency.prerequisiteId);
            if (!prerequisite) return [];
            return (
              <li
                key={`${dependency.prerequisiteId}-${dependency.dependentId}`}
                className="space-y-1.5 py-3 first:pt-1"
              >
                <h4 className="break-words text-[13px] font-medium text-neutral-900">
                  {node.title}
                </h4>
                <p className="break-words text-[12.5px] leading-5 text-neutral-700">
                  <span>{nodeTypeLabels[node.type]} depends on </span>
                  <span className="font-medium text-neutral-900">{prerequisite.title}</span>
                  <span className="text-neutral-600"> ({nodeTypeLabels[prerequisite.type]})</span>
                </p>
                {dependency.reason && (
                  <p className="break-words text-[12px] leading-5 text-neutral-600">
                    {dependency.reason}
                  </p>
                )}
              </li>
            );
          })
        )}
      </ul>
      <p className="text-[11px] text-neutral-500">
        Only dependencies included in the supplied plan are shown.
      </p>
    </section>
  );
};
