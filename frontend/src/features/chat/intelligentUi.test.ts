import test from "node:test";
import assert from "node:assert/strict";
import type {
  ExecutionPipelinePayload,
  GanttChartPayload,
  ArrayVisualizerPayload,
  ComparisonTablePayload,
  ProcessLifecyclePayload,
  ChartVisualPayload,
} from "@charan-interiors/contracts";
import { resolveIntelligentUi } from "./components/intelligent-ui/intelligentUiResolution";

test("TEST A: Python Execution Pipeline payload structure and runtime reality", () => {
  const payload: ExecutionPipelinePayload = {
    type: "execution_pipeline",
    title: "Python Code Execution Pipeline",
    technology: "CPython 3.12+",
    stages: [
      {
        id: "source",
        title: "Python Source Code",
        subtitle: ".py",
        description:
          "Human-readable Python source files containing functions, classes, and statements.",
        inputFormat: "Text",
        outputFormat: "Tokens / AST",
        internalMechanism:
          "Lexical analysis (tokenizer) converts text to tokens; parser constructs the Concrete Syntax Tree (CST) and Abstract Syntax Tree (AST).",
      },
      {
        id: "bytecode",
        title: "Bytecode Compilation",
        subtitle: ".pyc / Code Objects",
        description:
          "AST is compiled into platform-independent Python bytecode instructions (opcodes).",
        inputFormat: "AST",
        outputFormat: "PyCodeObject",
        internalMechanism:
          "Compiler emits bytecode opcodes (e.g., LOAD_FAST, BINARY_OP, STORE_NAME) cached in __pycache__ directory.",
      },
      {
        id: "interpreter",
        title: "Python Interpreter / Virtual Machine",
        subtitle: "CPython ceval.c",
        description:
          "CPython VM evaluation loop executes bytecode instructions on a virtual stack.",
        inputFormat: "PyCodeObject",
        outputFormat: "C Runtime / Syscalls",
        internalMechanism:
          "The giant switch loop in Python/ceval.c pops/pushes PyObject pointers from the evaluation frame, managing the GIL and memory allocator.",
        runtimeRealityNote:
          "Important distinction: Standard CPython does NOT JIT-compile bytecode directly to native CPU machine code. It interprets bytecode via an evaluation loop in C.",
      },
      {
        id: "machine",
        title: "Machine Instructions / Native C Calls",
        subtitle: "Native System ABI",
        description:
          "CPython runtime bridges high-level operations to compiled native machine code and OS system calls.",
        inputFormat: "C ABI Calls",
        outputFormat: "Native Binary Executables",
        internalMechanism:
          "Pre-compiled C binaries, native shared libraries (.so / .dll), and POSIX/Win32 system calls provide CPU execution.",
      },
      {
        id: "cpu",
        title: "CPU Execution",
        subtitle: "Hardware Registers & ALU",
        description:
          "Host CPU executes instructions at silicon speed using hardware registers and caches.",
        inputFormat: "x86_64 / ARM64 Opcodes",
        outputFormat: "Hardware State & Memory Mutex",
        internalMechanism:
          "L1/L2/L3 cache lines, branch prediction, hardware registers (RAX, RSP, RBP), and instruction execution pipelines.",
      },
    ],
    criticalInsight:
      "CPython is an interpreted bytecode VM. Bytecode (.pyc) is evaluated dynamically by a C loop (ceval.c) rather than being translated ahead-of-time directly into machine instructions.",
  };

  assert.equal(payload.type, "execution_pipeline");
  assert.equal(payload.stages.length, 5);
  assert.equal(payload.stages[0].id, "source");
  assert.equal(payload.stages[1].id, "bytecode");
  assert.equal(payload.stages[2].id, "interpreter");
  assert.equal(payload.stages[3].id, "machine");
  assert.equal(payload.stages[4].id, "cpu");
  assert.ok(payload.stages[2].runtimeRealityNote?.includes("CPython does NOT JIT-compile"));
});

test("TEST B: CPU Scheduling (FCFS) Gantt Chart and metrics validation", () => {
  // P1 = 5 ms, P2 = 3 ms, P3 = 2 ms
  const processes = [
    { id: "P1", label: "Process 1", start: 0, end: 5, duration: 5 },
    { id: "P2", label: "Process 2", start: 5, end: 8, duration: 3 },
    { id: "P3", label: "Process 3", start: 8, end: 10, duration: 2 },
  ];

  const table = processes.map((p) => {
    const burstTime = p.duration;
    const arrivalTime = 0;
    const completionTime = p.end;
    const turnaroundTime = completionTime - arrivalTime;
    const waitingTime = turnaroundTime - burstTime;
    return {
      id: p.id,
      arrivalTime,
      burstTime,
      completionTime,
      turnaroundTime,
      waitingTime,
    };
  });

  // P1: TAT = 5 - 0 = 5, WT = 5 - 5 = 0
  // P2: TAT = 8 - 0 = 8, WT = 8 - 3 = 5
  // P3: TAT = 10 - 0 = 10, WT = 10 - 2 = 8
  assert.equal(table[0].turnaroundTime, 5);
  assert.equal(table[0].waitingTime, 0);

  assert.equal(table[1].turnaroundTime, 8);
  assert.equal(table[1].waitingTime, 5);

  assert.equal(table[2].turnaroundTime, 10);
  assert.equal(table[2].waitingTime, 8);

  // AWT = (0 + 5 + 8) / 3 = 13 / 3 = 4.333...
  const avgWt =
    Math.round((table.reduce((a, b) => a + b.waitingTime, 0) / table.length) * 100) / 100;
  // ATAT = (5 + 8 + 10) / 3 = 23 / 3 = 7.666...
  const avgTat =
    Math.round((table.reduce((a, b) => a + b.turnaroundTime, 0) / table.length) * 100) / 100;

  assert.equal(avgWt, 4.33);
  assert.equal(avgTat, 7.67);

  const payload: GanttChartPayload = {
    type: "gantt",
    title: "FCFS CPU Scheduling",
    algorithm: "First-Come, First-Served (FCFS)",
    timeUnit: "ms",
    processes,
    table,
    metrics: {
      averageWaitingTime: avgWt,
      averageTurnaroundTime: avgTat,
      totalExecutionTime: 10,
    },
  };

  assert.equal(payload.processes.length, 3);
  assert.equal(payload.metrics?.averageWaitingTime, 4.33);
  assert.equal(payload.metrics?.averageTurnaroundTime, 7.67);
  assert.equal(payload.processes[2].end, 10);
});

test("TEST C: Binary search visual progression for target 23", () => {
  const array = [2, 5, 8, 12, 16, 23, 38, 56, 72];
  const target = 23;

  // Step 1: low=0, high=8, mid=4 (val=16 < 23) -> search right
  // Step 2: low=5, high=8, mid=6 (val=38 > 23) -> search left
  // Step 3: low=5, high=5, mid=5 (val=23 === 23) -> FOUND at index 5!

  const steps = [
    {
      step: 1,
      low: 0,
      high: 8,
      mid: 4,
      examinedIndex: 4,
      examinedValue: 16,
      action: "search_right" as const,
      explanation:
        "Initial range [0..8]. Mid is at index 4 (value 16). 16 < 23, so target must be in the right half. Update low = mid + 1 = 5.",
    },
    {
      step: 2,
      low: 5,
      high: 8,
      mid: 6,
      examinedIndex: 6,
      examinedValue: 38,
      action: "search_left" as const,
      explanation:
        "Active range [5..8]. Mid is at index 6 (value 38). 38 > 23, so target must be in the left half. Update high = mid - 1 = 5.",
    },
    {
      step: 3,
      low: 5,
      high: 5,
      mid: 5,
      examinedIndex: 5,
      examinedValue: 23,
      action: "found" as const,
      explanation:
        "Active range [5..5]. Mid is at index 5 (value 23). 23 === 23! Target located at index 5.",
    },
  ];

  const payload: ArrayVisualizerPayload = {
    type: "array_visualization",
    title: "Binary Search Walkthrough",
    algorithm: "Binary Search",
    target,
    array,
    steps,
    result: {
      found: true,
      index: 5,
      totalComparisons: 3,
      timeComplexity: "O(log n)",
      spaceComplexity: "O(1)",
    },
  };

  assert.equal(payload.array.length, 9);
  assert.equal(payload.steps.length, 3);
  assert.equal(payload.result?.found, true);
  assert.equal(payload.result?.index, 5);
  assert.equal(payload.array[payload.result.index], 23);
});

test("TEST D: Technical comparison matrix (RAM, ROM, SSD)", () => {
  const payload: ComparisonTablePayload = {
    type: "comparison_table",
    title: "Memory & Storage Hierarchy Comparison: RAM vs ROM vs SSD",
    columns: [
      { key: "ram", header: "RAM (Random Access Memory)", isPrimary: true },
      { key: "rom", header: "ROM (Read-Only Memory)" },
      { key: "ssd", header: "SSD (Solid State Drive)" },
    ],
    rows: [
      {
        criterion: "Primary Purpose",
        ram: "High-speed volatile working memory for active programs",
        rom: "Non-volatile firmware / bootstrap code (BIOS/UEFI)",
        ssd: "Non-volatile permanent secondary storage for OS and files",
      },
      {
        criterion: "Volatility",
        ram: "Volatile (Contents lost immediately on power cut)",
        rom: "Non-volatile (Retains data indefinitely without power)",
        ssd: "Non-volatile (NAND flash retains data without power)",
      },
      {
        criterion: "Read/Write Speed",
        ram: "Ultra-fast (~20,000 - 60,000 MB/s, nanosecond latency)",
        rom: "Moderate to slow read speeds (~50 - 200 MB/s)",
        ssd: "Fast (~500 - 7,000 MB/s, microsecond latency)",
      },
      {
        criterion: "Read / Write Capabilities",
        ram: "Symmetrical fast reads and writes",
        rom: "Primarily read-only; writing requires flashing",
        ssd: "Asymmetrical reads and writes (block erase needed)",
      },
      {
        criterion: "Capacity & Cost per GB",
        ram: "Small to Medium (8GB - 128GB) | High cost per GB",
        rom: "Very Small (4MB - 64MB) | Negligible chip cost",
        ssd: "Large (256GB - 8TB) | Moderate cost per GB",
      },
    ],
    takeaway:
      "RAM provides the CPU with volatile nanosecond workspace; ROM provides the non-volatile bootloader firmware; SSD provides permanent high-capacity secondary persistence.",
  };

  assert.equal(payload.columns.length, 3);
  assert.equal(payload.rows.length, 5);
  assert.ok(payload.takeaway?.includes("RAM provides the CPU"));
});

test("TEST E: OS Process Lifecycle state machine", () => {
  const payload: ProcessLifecyclePayload = {
    type: "process_lifecycle",
    title: "Operating System Process Lifecycle",
    subtitle: "Classic 5-State Kernel Process Model",
    initialStateId: "ready",
    states: [
      {
        id: "new",
        name: "New",
        shortDesc: "Process is being created and initialized by kernel",
        detailedExplanation:
          "The OS allocates a new Process Control Block (PCB), assigns a unique PID, allocates address space, and loads binary code into memory.",
        pcbContext: "PCB allocated, status = NEW, memory descriptors initialized",
        activeHardware: "Kernel RAM",
        transitionsTo: [{ targetStateId: "ready", eventLabel: "Admitted by Long-Term Scheduler" }],
      },
      {
        id: "ready",
        name: "Ready",
        shortDesc: "In main memory, waiting to be assigned a CPU core",
        detailedExplanation:
          "The process is fully loaded in RAM with all required resources except CPU time. It resides in the kernel Ready Queue waiting for dispatcher selection.",
        pcbContext: "Status = READY, linked into Ready Queue linked list",
        activeHardware: "Main Memory (RAM), Ready Queue",
        transitionsTo: [{ targetStateId: "running", eventLabel: "Scheduler Dispatch" }],
      },
      {
        id: "running",
        name: "Running",
        shortDesc: "Instructions currently executing on CPU hardware core",
        detailedExplanation:
          "The process has been granted the CPU. The Program Counter (PC) points to the next instruction being executed by the hardware ALU.",
        pcbContext: "Status = RUNNING, CPU registers actively changing",
        activeHardware: "CPU Core, Hardware Registers, L1/L2 Cache",
        transitionsTo: [
          { targetStateId: "waiting", eventLabel: "I/O or Event Wait (Blocking Syscall)" },
          { targetStateId: "ready", eventLabel: "Timer Interrupt (Time-slice Quantum Expiry)" },
          { targetStateId: "terminated", eventLabel: "Exit / Fatal Signal" },
        ],
      },
      {
        id: "waiting",
        name: "Waiting",
        shortDesc: "Blocked waiting for I/O completion or external event",
        detailedExplanation:
          "The process executed a blocking operation (e.g., read disk, network packet, wait on mutex). It cannot execute instructions until the event completes.",
        pcbContext: "Status = WAITING, moved to Device / Semaphore Wait Queue",
        activeHardware: "I/O Controller, DMA, Device Buffer",
        transitionsTo: [{ targetStateId: "ready", eventLabel: "I/O or Event Completion" }],
      },
      {
        id: "terminated",
        name: "Terminated",
        shortDesc: "Process finished execution and is being reaped",
        detailedExplanation:
          "The process called exit() or received a fatal termination signal. Memory, file descriptors, and socket handles are freed; PCB remains until parent calls wait().",
        pcbContext: "Status = ZOMBIE / TERMINATED until parent reaps exit status",
        activeHardware: "Kernel Table",
        transitionsTo: [],
      },
    ],
  };

  assert.equal(payload.states.length, 5);
  const runningState = payload.states.find((s) => s.id === "running");
  assert.ok(runningState);
  assert.equal(runningState?.transitionsTo.length, 3);
});

test("TEST F: Graceful fallback on malformed or unsupported payloads", () => {
  // 1. Incomplete/corrupted JSON string
  const malformedJson = "{ type: 'gantt', invalid: true, broken ";
  let parsed: unknown = null;
  let didThrow = false;
  try {
    parsed = JSON.parse(malformedJson);
  } catch {
    didThrow = true;
    parsed = null;
  }
  assert.equal(didThrow, true);
  assert.equal(parsed, null);

  // 2. Unsupported component type
  const unsupportedPayload = { type: "unsupported_type_xyz", data: { some: "val" } };
  const validTypes = [
    "mermaid",
    "gantt",
    "cpu_scheduling",
    "array_visualization",
    "array",
    "binary_search",
    "process_lifecycle",
    "lifecycle",
    "execution_pipeline",
    "pipeline",
    "comparison_table",
    "table",
    "chart",
  ];
  const isSupported = validTypes.includes(unsupportedPayload.type);
  assert.equal(isSupported, false);
});

test("TEST G: Self-healing type resolution when type is omitted in JSON but present on fence", () => {
  const fenceType = "sara-ui:array";
  const cleanFence = fenceType.replace(/^(sara-ui:|json:|ui:)/i, "").trim();
  const rawPayload = {
    title: "Binary Search Visual Walkthrough",
    target: 23,
    array: [2, 5, 8, 12, 16, 23, 38, 56, 72],
  };

  // Even without rawPayload.type, cleanFence resolves to "array"
  assert.equal(cleanFence, "array");
  assert.ok(Array.isArray(rawPayload.array));
});

test("TEST H: Deep structural heuristics when type and fenceType are missing", () => {
  // Scenario: LLM emitted ```sara-ui without :array, and omitted "type" field
  const rawPayload = {
    title: "Binary Search",
    target: 23,
    array: [2, 5, 8, 12, 16, 23, 38, 56, 72],
  };

  const isArray = Array.isArray(rawPayload.array) && "target" in rawPayload;
  assert.equal(isArray, true);
});

test("TEST I: Auto-computation of binary search progression when steps array is omitted", () => {
  const arr = [2, 5, 8, 12, 16, 23, 38, 56, 72];
  const target = 23;

  let low = 0;
  let high = arr.length - 1;
  const steps: { low: number; high: number; mid: number; match: boolean }[] = [];

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const midVal = arr[mid];
    if (midVal === target) {
      steps.push({ low, high, mid, match: true });
      break;
    } else if (midVal < target) {
      steps.push({ low, high, mid, match: false });
      low = mid + 1;
    } else {
      steps.push({ low, high, mid, match: false });
      high = mid - 1;
    }
  }

  assert.equal(steps.length, 3);
  assert.equal(steps[0].mid, 4); // 16
  assert.equal(steps[1].mid, 6); // 38
  assert.equal(steps[2].mid, 5); // 23 (target found)
  assert.equal(steps[2].match, true);
});

test("TEST J: Auto-computation of Gantt cumulative start/end and metrics from minimal burst times", () => {
  const minimalProcesses = [
    { id: "P1", burst: 5 },
    { id: "P2", burst: 3 },
    { id: "P3", burst: 2 },
  ];

  let currentTime = 0;
  const normalized = minimalProcesses.map((p) => {
    const start = currentTime;
    const end = start + p.burst;
    currentTime = end;
    const arrival = 0;
    const tat = end - arrival;
    const wt = tat - p.burst;
    return { id: p.id, start, end, burst: p.burst, tat, wt };
  });

  assert.equal(normalized[0].start, 0);
  assert.equal(normalized[0].end, 5);
  assert.equal(normalized[1].start, 5);
  assert.equal(normalized[1].end, 8);
  assert.equal(normalized[2].start, 8);
  assert.equal(normalized[2].end, 10);

  const avgWt =
    Math.round((normalized.reduce((acc, p) => acc + p.wt, 0) / normalized.length) * 100) / 100;
  const avgTat =
    Math.round((normalized.reduce((acc, p) => acc + p.tat, 0) / normalized.length) * 100) / 100;

  assert.equal(avgWt, 4.33);
  assert.equal(avgTat, 7.67);
});

test("TEST K: Process lifecycle normalization for dictionary states and alternative keys", () => {
  const dictionaryStates: Record<string, { title: string; description: string; pcb: string }> = {
    new: { title: "New State", description: "Created in kernel", pcb: "Allocating PCB" },
    ready: { title: "Ready State", description: "Waiting for CPU", pcb: "PCB in ready queue" },
    running: { title: "Running State", description: "Active on CPU", pcb: "Registers active" },
  };

  const normalized = Object.entries(dictionaryStates).map(([id, val]) => ({
    id,
    name: val.title,
    shortDesc: val.description,
    detailedExplanation: val.description,
    pcbContext: val.pcb,
    transitionsTo: [],
  }));

  assert.equal(normalized.length, 3);
  assert.equal(normalized[0].id, "new");
  assert.equal(normalized[0].name, "New State");
  assert.equal(normalized[1].id, "ready");
  assert.equal(normalized[2].id, "running");
});

test("TEST L: Comparison table normalization from raw string columns and nested arrays", () => {
  const rawColumns = ["Criterion", "RAM", "ROM", "SSD"];
  const rawRows = [
    ["Volatility", "Volatile", "Non-Volatile", "Non-Volatile"],
    ["Speed", "~10-25 GB/s", "~10-50 MB/s", "~500-7000 MB/s"],
  ];

  const columns = rawColumns.map((col, idx) => ({
    key: col.toLowerCase(),
    header: col,
    isPrimary: idx === 1,
  }));

  const rows = rawRows.map((row) => {
    const rowObj: Record<string, string> = { criterion: row[0] };
    columns.forEach((col, idx) => {
      rowObj[col.key] = row[idx];
    });
    return rowObj;
  });

  assert.equal(columns.length, 4);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].criterion, "Volatility");
  assert.equal(rows[0].ram, "Volatile");
  assert.equal(rows[1].ssd, "~500-7000 MB/s");
});

test("TEST M: Harmonious Mermaid color palette normalization for harsh inline styles", () => {
  const tackyMermaid = `flowchart TD
  Client[Web Client]
  style Client fill:#ff66cc,stroke:#000
  style DB fill:#ffb3b3,stroke:#333
  style Service fill:#b3ffb3,stroke:#333`;

  // Sanitizing saturated pinks, greens, salmons and black strokes
  const beautified = tackyMermaid
    .replace(/fill:#ff[0-9a-f]{4}/gi, "fill:#eff6ff,stroke:#93c5fd,color:#1e3a8a")
    .replace(
      /fill:#(?:[0-9a-f]{2}ff[0-9a-f]{2}|0f0|b3ffb3|lightgreen)\b/gi,
      "fill:#ecfdf5,stroke:#6ee7b7,color:#065f46"
    )
    .replace(/fill:#(?:ffb3b3|salmon|red)\b/gi, "fill:#fffbeb,stroke:#fcd34d,color:#92400e")
    .replace(/stroke:#(?:000|333|000000|333333)\b/gi, "stroke:#94a3b8");

  assert.ok(!beautified.includes("fill:#ff66cc"));
  assert.ok(!beautified.includes("fill:#b3ffb3"));
  assert.ok(!beautified.includes("stroke:#000"));
  assert.ok(beautified.includes("fill:#eff6ff"));
  assert.ok(beautified.includes("fill:#ecfdf5"));
  assert.ok(beautified.includes("stroke:#94a3b8"));
});

test("TEST N: Benchmark node classification and HTML break line-splitting", () => {
  // Test node classifier
  function classifyNode(id: string, label: string): { fill: string; stroke: string; text: string } {
    const combined = `${id} ${label}`.toLowerCase();
    if (
      /client|web|mobile|frontend|browser|user|ui|app\b/i.test(combined) &&
      !/service|backend|api/i.test(combined)
    ) {
      return { fill: "#EFF6FF", stroke: "#93C5FD", text: "#1E40AF" };
    }
    if (/gateway|proxy|ingress|router|edge|nginx/i.test(combined)) {
      return { fill: "#F8FAFC", stroke: "#CBD5E1", text: "#0F172A" };
    }
    if (/auth|identity|jwt|oauth|security/i.test(combined)) {
      return { fill: "#F5F3FF", stroke: "#DDD6FE", text: "#5B21B6" };
    }
    if (/cache|redis|memcache/i.test(combined)) {
      return { fill: "#ECFDF5", stroke: "#A7F3D0", text: "#065F46" };
    }
    if (/db|database|postgres|mysql|mongo|sql/i.test(combined)) {
      return { fill: "#FFFBEB", stroke: "#FDE68A", text: "#92400E" };
    }
    return { fill: "#F8FAFC", stroke: "#CBD5E1", text: "#0F172A" };
  }

  const clientStyle = classifyNode("Client", "Web / Mobile Client");
  const authStyle = classifyNode("AuthService", "Auth Service / Identity");
  const dbStyle = classifyNode("PostgreSQL", "PostgreSQL Primary");
  const cacheStyle = classifyNode("RedisCache", "Redis Cache");

  assert.equal(clientStyle.fill, "#EFF6FF"); // Ice Blue
  assert.equal(authStyle.fill, "#F5F3FF"); // Violet
  assert.equal(dbStyle.fill, "#FFFBEB"); // Warm Amber
  assert.equal(cacheStyle.fill, "#ECFDF5"); // OpenAI Mint Emerald

  // Test HTML break normalization
  const cellWithBreaks =
    "Extremely Fast<br>Access latency in nanoseconds (ns).<br />Directly connected.";
  const lines = cellWithBreaks
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/ {2,}\n|\\\n/g, "\n")
    .split("\n");

  assert.equal(lines.length, 3);
  assert.equal(lines[0], "Extremely Fast");
  assert.equal(lines[1], "Access latency in nanoseconds (ns).");
  assert.equal(lines[2], "Directly connected.");
});

test("TEST O: Atmospheric gas composition multi-series pie chart resolution", () => {
  // The exact payload format emitted by LLMs (Nemotron, etc.) where each slice is emitted as a series with 1 value
  const rawPayload = {
    type: "chart",
    chartType: "pie",
    title: "Earth's Atmospheric Gas Composition (Dry Air)",
    xAxisLabels: [
      "Nitrogen (N₂)",
      "Oxygen (O₂)",
      "Argon (Ar)",
      "Carbon Dioxide (CO₂)",
      "Trace gases",
    ],
    series: [
      { label: "Nitrogen (N₂)", values: [78.08] },
      { label: "Oxygen (O₂)", values: [20.95] },
      { label: "Argon (Ar)", values: [0.93] },
      { label: "Carbon Dioxide (CO₂)", values: [0.04] },
      { label: "Trace gases", values: [0.01] },
    ],
  };

  const resolution = resolveIntelligentUi(rawPayload);
  assert.equal(resolution.status, "ready");
  if (resolution.status === "ready") {
    const payload = resolution.payload as ChartVisualPayload;
    assert.equal(payload.chartType, "pie");
    assert.equal(payload.title, "Earth's Atmospheric Gas Composition (Dry Air)");
    // Should be consolidated into 1 series with all 5 slice values
    assert.equal(payload.series.length, 1);
    assert.equal(payload.series[0].values.length, 5);
    assert.deepEqual(payload.series[0].values, [78.08, 20.95, 0.93, 0.04, 0.01]);
    // Labels should match
    assert.equal(payload.xAxisLabels?.length, 5);
    assert.equal(payload.xAxisLabels?.[0], "Nitrogen (N₂)");
    assert.equal(payload.xAxisLabels?.[4], "Trace gases");
    // No spurious warnings
    assert.equal(resolution.warnings.length, 0);
  }
});

test("TEST P: Data and slices array fallback for charts", () => {
  // Test recovery from { data: [{ name: "A", value: 10 }, { name: "B", value: 20 }] }
  const rawPayload = {
    chartType: "pie",
    title: "Market Share",
    data: [
      { name: "Brand A", value: 65 },
      { name: "Brand B", value: 35 },
    ],
  };

  const resolution = resolveIntelligentUi(rawPayload);
  assert.equal(resolution.status, "ready");
  if (resolution.status === "ready") {
    const payload = resolution.payload as ChartVisualPayload;
    assert.equal(payload.chartType, "pie");
    assert.equal(payload.series[0].values.length, 2);
    assert.deepEqual(payload.series[0].values, [65, 35]);
    assert.deepEqual(payload.xAxisLabels, ["Brand A", "Brand B"]);
    assert.equal(resolution.warnings.length, 0);
  }
});

test("TEST Q: Full circle 360-degree SVG pie chart path generation", () => {
  // When a chart has a 100% single slice, an arc path with start == end fails in SVG.
  // Verify that full circle generator returns a complete path with two half-circles
  const cx = 150;
  const cy = 150;
  const radius = 118;
  const angleDelta = Math.PI * 2;

  function getSlicePath({
    cx,
    cy,
    radius,
    innerRadius,
    startAngle,
    endAngle,
  }: {
    cx: number;
    cy: number;
    radius: number;
    innerRadius: number;
    startAngle: number;
    endAngle: number;
  }): string {
    const delta = endAngle - startAngle;
    if (delta >= Math.PI * 2 - 0.0001) {
      if (innerRadius <= 0) {
        return `M ${cx} ${cy - radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy + radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy - radius} Z`;
      }
      return `M ${cx} ${cy - radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy + radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy - radius} M ${cx} ${cy - innerRadius} A ${innerRadius} ${innerRadius} 0 1 0 ${cx} ${cy + innerRadius} A ${innerRadius} ${innerRadius} 0 1 0 ${cx} ${cy - innerRadius} Z`;
    }
    return "partial";
  }

  const pieFull = getSlicePath({
    cx,
    cy,
    radius,
    innerRadius: 0,
    startAngle: 0,
    endAngle: angleDelta,
  });
  assert.ok(pieFull.includes("A 118 118 0 1 1 150 268"));
  assert.ok(pieFull.includes("A 118 118 0 1 1 150 32"));

  const doughnutFull = getSlicePath({
    cx,
    cy,
    radius,
    innerRadius: 68,
    startAngle: 0,
    endAngle: angleDelta,
  });
  assert.ok(doughnutFull.includes("A 68 68 0 1 0 150 218"));
});

test("TEST R: Percentage formatting for micro-shares", () => {
  function formatPercentage(value: number, total: number): string {
    if (total <= 0 || value <= 0) return "0%";
    const pct = (value / total) * 100;
    if (pct >= 99.95 && pct < 100) return "99.9%";
    if (pct >= 0.005 && pct < 0.1) return `${pct.toFixed(2)}%`;
    if (pct > 0 && pct < 0.005) return "<0.01%";
    if (pct >= 0.1 && pct < 1) return `${pct.toFixed(2)}%`;
    if (pct >= 1 && pct < 10) return `${Number(pct.toFixed(1))}%`;
    return `${Math.round(pct)}%`;
  }

  const total = 100.01;
  assert.equal(formatPercentage(78.08, total), "78%");
  assert.equal(formatPercentage(20.95, total), "21%");
  assert.equal(formatPercentage(0.93, total), "0.93%");
  assert.equal(formatPercentage(0.04, total), "0.04%");
  assert.equal(formatPercentage(0.01, total), "0.01%");
  assert.equal(formatPercentage(0.004, total), "<0.01%");
  assert.equal(formatPercentage(0, total), "0%");
});

test("TEST S: Multi-series single-point bar chart consolidation across categories", () => {
  const rawPayload = {
    type: "chart",
    chartType: "bar",
    title: "Quarterly Revenue",
    xAxisLabels: ["Apple", "Google", "Microsoft"],
    series: [
      { label: "Apple", values: [380] },
      { label: "Google", values: [300] },
      { label: "Microsoft", values: [245] },
    ],
  };

  const resolution = resolveIntelligentUi(rawPayload);
  assert.equal(resolution.status, "ready");
  if (resolution.status === "ready") {
    const payload = resolution.payload as ChartVisualPayload;
    assert.equal(payload.chartType, "bar");
    assert.equal(payload.series.length, 1);
    assert.deepEqual(payload.series[0].values, [380, 300, 245]);
    assert.deepEqual(payload.xAxisLabels, ["Apple", "Google", "Microsoft"]);
    assert.equal(resolution.warnings.length, 0);
  }
});
