import React, { useEffect, useRef, useState } from "react";

interface DiagramMiniMapProps {
  viewportRef: React.RefObject<HTMLDivElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
  zoom: number;
}

interface MiniMapGeometry {
  viewBox: [number, number, number, number];
  nodes: Array<{ x: number; y: number; width: number; height: number }>;
  edges: Array<{ path: string; transform: string }>;
}

interface ViewportPosition {
  left: number;
  top: number;
  width: number;
  height: number;
  clientWidth: number;
  clientHeight: number;
}

const EMPTY_POSITION: ViewportPosition = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  clientWidth: 0,
  clientHeight: 0,
};

export const DiagramMiniMap: React.FC<DiagramMiniMapProps> = ({
  viewportRef,
  contentRef,
  zoom,
}) => {
  const [geometry, setGeometry] = useState<MiniMapGeometry | null>(null);
  const [position, setPosition] = useState(EMPTY_POSITION);
  const mapRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const svg = contentRef.current?.querySelector("svg");
    if (!svg) {
      setGeometry(null);
      return;
    }

    const values = svg
      .getAttribute("viewBox")
      ?.trim()
      .split(/[\s,]+/)
      .map(Number);
    if (!values || values.length !== 4 || values.some((value) => !Number.isFinite(value))) {
      setGeometry(null);
      return;
    }

    const svgMatrix = svg.getCTM();
    const nodes = Array.from(svg.querySelectorAll<SVGGElement>("g.node")).flatMap((node) => {
      try {
        const box = node.getBBox();
        const nodeMatrix = node.getCTM();
        if (!box.width || !box.height || !svgMatrix || !nodeMatrix) return [];
        const relative = svgMatrix.inverse().multiply(nodeMatrix);
        const corners = [
          new DOMPoint(box.x, box.y),
          new DOMPoint(box.x + box.width, box.y),
          new DOMPoint(box.x, box.y + box.height),
          new DOMPoint(box.x + box.width, box.y + box.height),
        ].map((point) => point.matrixTransform(relative));
        const xs = corners.map((point) => point.x);
        const ys = corners.map((point) => point.y);
        return [
          {
            x: Math.min(...xs),
            y: Math.min(...ys),
            width: Math.max(...xs) - Math.min(...xs),
            height: Math.max(...ys) - Math.min(...ys),
          },
        ];
      } catch {
        return [];
      }
    });
    const edges = Array.from(svg.querySelectorAll<SVGPathElement>("g.edgePath path")).flatMap(
      (path) => {
        const edgePath = path.getAttribute("d");
        const edgeMatrix = path.getCTM();
        if (!edgePath || !svgMatrix || !edgeMatrix) return [];
        try {
          return [
            { path: edgePath, transform: svgMatrix.inverse().multiply(edgeMatrix).toString() },
          ];
        } catch {
          return [];
        }
      }
    );

    setGeometry({ viewBox: values as [number, number, number, number], nodes, edges });
  }, [contentRef, zoom]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const update = () =>
      setPosition({
        left: viewport.scrollLeft,
        top: viewport.scrollTop,
        width: viewport.scrollWidth,
        height: viewport.scrollHeight,
        clientWidth: viewport.clientWidth,
        clientHeight: viewport.clientHeight,
      });
    update();
    viewport.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    return () => {
      viewport.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [viewportRef, zoom]);

  if (!geometry || geometry.nodes.length === 0 || zoom <= 1 || !position.width) return null;

  const [x, y, width, height] = geometry.viewBox;
  const marker = {
    x: x + (position.left / position.width) * width,
    y: y + (position.top / position.height) * height,
    width: Math.min(width, (position.clientWidth / position.width) * width),
    height: Math.min(height, (position.clientHeight / position.height) * height),
  };

  const moveToPointer = (clientX: number, clientY: number) => {
    const viewport = viewportRef.current;
    const map = mapRef.current;
    if (!viewport || !map) return;
    const rect = map.getBoundingClientRect();
    const [, , viewWidth, viewHeight] = geometry.viewBox;
    const viewRatio = viewWidth / viewHeight;
    const mapRatio = rect.width / rect.height;
    const contentWidth = viewRatio > mapRatio ? rect.width : rect.height * viewRatio;
    const contentHeight = viewRatio > mapRatio ? rect.width / viewRatio : rect.height;
    const contentLeft = rect.left + (rect.width - contentWidth) / 2;
    const contentTop = rect.top + (rect.height - contentHeight) / 2;
    const xRatio = Math.max(0, Math.min(1, (clientX - contentLeft) / contentWidth));
    const yRatio = Math.max(0, Math.min(1, (clientY - contentTop) / contentHeight));
    viewport.scrollTo({
      left: xRatio * viewport.scrollWidth - viewport.clientWidth / 2,
      top: yRatio * viewport.scrollHeight - viewport.clientHeight / 2,
      behavior: "instant",
    });
  };

  return (
    <svg
      ref={mapRef}
      viewBox={geometry.viewBox.join(" ")}
      preserveAspectRatio="xMidYMid meet"
      role="group"
      aria-label="Diagram overview. Use arrow keys or drag to pan the preview."
      tabIndex={0}
      className="chat-diagram-minimap absolute bottom-4 right-4 z-10 h-[82px] w-[150px] touch-none overflow-hidden rounded-xl bg-white/95 border border-neutral-200/80 shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
      onPointerDown={(event) => {
        event.stopPropagation();
        draggingRef.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        moveToPointer(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (draggingRef.current) {
          event.stopPropagation();
          moveToPointer(event.clientX, event.clientY);
        }
      }}
      onPointerUp={() => (draggingRef.current = false)}
      onPointerCancel={() => (draggingRef.current = false)}
      onKeyDown={(event) => {
        const viewport = viewportRef.current;
        if (!viewport) return;
        const distance = Math.max(48, Math.round(80 / zoom));
        const offsets: Record<string, [number, number]> = {
          ArrowLeft: [-distance, 0],
          ArrowRight: [distance, 0],
          ArrowUp: [0, -distance],
          ArrowDown: [0, distance],
        };
        const offset = offsets[event.key];
        if (!offset) return;
        event.preventDefault();
        viewport.scrollBy({ left: offset[0], top: offset[1], behavior: "smooth" });
      }}
    >
      <g
        fill="none"
        stroke="#64748b"
        strokeOpacity="0.42"
        strokeWidth={Math.max(width, height) / 260}
      >
        {geometry.edges.map((path, index) => (
          <path key={`edge-${index}`} d={path.path} transform={path.transform} />
        ))}
      </g>
      <g
        fill="#e2e8f0"
        fillOpacity="0.8"
        stroke="#64748b"
        strokeOpacity="0.75"
        strokeWidth={Math.max(width, height) / 220}
      >
        {geometry.nodes.map((node, index) => (
          <rect key={`node-${index}`} {...node} rx={Math.max(width, height) / 220} />
        ))}
      </g>
      <rect
        x={marker.x}
        y={marker.y}
        width={marker.width}
        height={marker.height}
        fill="#0f172a"
        fillOpacity="0.08"
        stroke="#1e293b"
        strokeWidth={Math.max(width, height) / 120}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};
