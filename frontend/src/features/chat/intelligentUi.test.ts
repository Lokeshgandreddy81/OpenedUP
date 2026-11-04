import test from "node:test";
import assert from "node:assert/strict";
import type {
  ExecutionPipelinePayload,
  GanttChartPayload,
  ArrayVisualizerPayload,
  ComparisonTablePayload,
  ProcessLifecyclePayload,
} from "@charan-interiors/contracts";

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
        description: "Human-readable Python source files containing functions, classes, and statements.",
        inputFormat: "Text",
        outputFormat: "Tokens / AST",
        internalMechanism: "Lexical analysis (tokenizer) converts text to tokens; parser constructs the Concrete Syntax Tree (CST) and Abstract Syntax Tree (AST).",
      },
      {
        id: "bytecode",
        title: "Bytecode Compilation",
        subtitle: ".pyc / Code Objects",
        description: "AST is compiled into platform-independent Python bytecode instructions (opcodes).",
        inputFormat: "AST",
        outputFormat: "PyCodeObject",
        internalMechanism: "Compiler emits bytecode opcodes (e.g., LOAD_FAST, BINARY_OP, STORE_NAME) cached in __pycache__ directory.",
      },
      {
        id: "interpreter",
        title: "Python Interpreter / Virtual Machine",
        subtitle: "CPython ceval.c",
        description: "CPython VM evaluation loop executes bytecode instructions on a virtual stack.",
        inputFormat: "PyCodeObject",
        outputFormat: "C Runtime / Syscalls",
        internalMechanism: "The giant switch loop in Python/ceval.c pops/pushes PyObject pointers from the evaluation frame, managing the GIL and memory allocator.",
        runtimeRealityNote:
          "Important distinction: Standard CPython does NOT JIT-compile bytecode directly to native CPU machine code. It interprets bytecode via an evaluation loop in C.",
      },
      {
        id: "machine",
        title: "Machine Instructions / Native C Calls",
        subtitle: "Native System ABI",
        description: "CPython runtime bridges high-level operations to compiled native machine code and OS system calls.",
        inputFormat: "C ABI Calls",
        outputFormat: "Native Binary Executables",
        internalMechanism: "Pre-compiled C binaries, native shared libraries (.so / .dll), and POSIX/Win32 system calls provide CPU execution.",
      },
      {
        id: "cpu",
        title: "CPU Execution",
        subtitle: "Hardware Registers & ALU",
        description: "Host CPU executes instructions at silicon speed using hardware registers and caches.",
        inputFormat: "x86_64 / ARM64 Opcodes",
        outputFormat: "Hardware State & Memory Mutex",
        internalMechanism: "L1/L2/L3 cache lines, branch prediction, hardware registers (RAX, RSP, RBP), and instruction execution pipelines.",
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
  const avgWt = Math.round((table.reduce((a, b) => a + b.waitingTime, 0) / table.length) * 100) / 100;
  // ATAT = (5 + 8 + 10) / 3 = 23 / 3 = 7.666...
  const avgTat = Math.round((table.reduce((a, b) => a + b.turnaroundTime, 0) / table.length) * 100) / 100;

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
      explanation: "Initial range [0..8]. Mid is at index 4 (value 16). 16 < 23, so target must be in the right half. Update low = mid + 1 = 5.",
    },
    {
      step: 2,
      low: 5,
      high: 8,
      mid: 6,
      examinedIndex: 6,
      examinedValue: 38,
      action: "search_left" as const,
      explanation: "Active range [5..8]. Mid is at index 6 (value 38). 38 > 23, so target must be in the left half. Update high = mid - 1 = 5.",
    },
    {
      step: 3,
      low: 5,
      high: 5,
      mid: 5,
      examinedIndex: 5,
      examinedValue: 23,
      action: "found" as const,
      explanation: "Active range [5..5]. Mid is at index 5 (value 23). 23 === 23! Target located at index 5.",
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
        detailedExplanation: "The OS allocates a new Process Control Block (PCB), assigns a unique PID, allocates address space, and loads binary code into memory.",
        pcbContext: "PCB allocated, status = NEW, memory descriptors initialized",
        activeHardware: "Kernel RAM",
        transitionsTo: [{ targetStateId: "ready", eventLabel: "Admitted by Long-Term Scheduler" }],
      },
      {
        id: "ready",
        name: "Ready",
        shortDesc: "In main memory, waiting to be assigned a CPU core",
        detailedExplanation: "The process is fully loaded in RAM with all required resources except CPU time. It resides in the kernel Ready Queue waiting for dispatcher selection.",
        pcbContext: "Status = READY, linked into Ready Queue linked list",
        activeHardware: "Main Memory (RAM), Ready Queue",
        transitionsTo: [{ targetStateId: "running", eventLabel: "Scheduler Dispatch" }],
      },
      {
        id: "running",
        name: "Running",
        shortDesc: "Instructions currently executing on CPU hardware core",
        detailedExplanation: "The process has been granted the CPU. The Program Counter (PC) points to the next instruction being executed by the hardware ALU.",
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
        detailedExplanation: "The process executed a blocking operation (e.g., read disk, network packet, wait on mutex). It cannot execute instructions until the event completes.",
        pcbContext: "Status = WAITING, moved to Device / Semaphore Wait Queue",
        activeHardware: "I/O Controller, DMA, Device Buffer",
        transitionsTo: [{ targetStateId: "ready", eventLabel: "I/O or Event Completion" }],
      },
      {
        id: "terminated",
        name: "Terminated",
        shortDesc: "Process finished execution and is being reaped",
        detailedExplanation: "The process called exit() or received a fatal termination signal. Memory, file descriptors, and socket handles are freed; PCB remains until parent calls wait().",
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
