import { z } from "zod";

const finiteNumber = z.number().finite();
const nonEmptyText = z.string().trim().min(1);

export const GanttChartPayloadSchema = z
  .object({
    type: z.literal("gantt"),
    title: z.string().optional(),
    algorithm: z.string().optional(),
    timeUnit: z.string().optional(),
    processes: z
      .array(
        z.object({
          id: nonEmptyText,
          label: nonEmptyText,
          start: finiteNumber.nonnegative(),
          end: finiteNumber.nonnegative(),
          duration: finiteNumber.nonnegative(),
          arrivalTime: finiteNumber.nonnegative().optional(),
          color: z.string().optional(),
        })
      )
      .min(1)
      .max(500),
    metrics: z
      .object({
        averageWaitingTime: finiteNumber.optional(),
        averageTurnaroundTime: finiteNumber.optional(),
        totalExecutionTime: finiteNumber.optional(),
        cpuUtilization: z.string().optional(),
      })
      .optional(),
    table: z
      .array(
        z.object({
          id: nonEmptyText,
          burstTime: finiteNumber.nonnegative(),
          arrivalTime: finiteNumber.nonnegative().optional(),
          completionTime: finiteNumber.nonnegative(),
          turnaroundTime: finiteNumber.nonnegative(),
          waitingTime: finiteNumber,
        })
      )
      .max(500)
      .optional(),
  })
  .superRefine((payload, context) => {
    payload.processes.forEach((process, index) => {
      if (process.end < process.start) {
        context.addIssue({
          code: "custom",
          path: ["processes", index, "end"],
          message: "An interval cannot end before it starts.",
        });
      }
    });
    const processIds = new Set<string>();
    payload.table?.forEach((row, index) => {
      if (processIds.has(row.id)) {
        context.addIssue({
          code: "custom",
          path: ["table", index, "id"],
          message: "The schedule table must contain one row per process.",
        });
      }
      processIds.add(row.id);
    });
  });

export const ArrayVisualizerPayloadSchema = z
  .object({
    type: z.literal("array_visualization"),
    title: z.string().optional(),
    algorithm: z.string().optional(),
    target: z.union([z.number().finite(), z.string()]).optional(),
    array: z
      .array(z.union([z.number().finite(), z.string()]))
      .min(1)
      .max(500),
    steps: z
      .array(
        z.object({
          step: z.number().int().positive(),
          low: z.number().int().nonnegative().optional(),
          high: z.number().int().nonnegative().optional(),
          mid: z.number().int().nonnegative().optional(),
          examinedIndex: z.number().int().nonnegative().optional(),
          examinedValue: z.union([z.number().finite(), z.string()]).optional(),
          action: z.enum(["search_left", "search_right", "found", "not_found", "examine"]),
          explanation: z.string(),
        })
      )
      .max(500)
      .default([]),
    result: z
      .object({
        found: z.boolean(),
        index: z.number().int().optional(),
        totalComparisons: z.number().int().nonnegative(),
        timeComplexity: z.string(),
        spaceComplexity: z.string(),
      })
      .optional(),
  })
  .superRefine((payload, context) => {
    payload.steps.forEach((step, index) => {
      for (const field of ["low", "high", "mid", "examinedIndex"] as const) {
        const value = step[field];
        if (value !== undefined && value >= payload.array.length) {
          context.addIssue({
            code: "custom",
            path: ["steps", index, field],
            message: "The step points outside the displayed array.",
          });
        }
      }
      if (step.low !== undefined && step.high !== undefined && step.low > step.high) {
        context.addIssue({
          code: "custom",
          path: ["steps", index, "high"],
          message: "The active range must start at or before it ends.",
        });
      }
    });
    if (
      payload.result?.index !== undefined &&
      (payload.result.index < 0 || payload.result.index >= payload.array.length)
    ) {
      context.addIssue({
        code: "custom",
        path: ["result", "index"],
        message: "The result index points outside the displayed array.",
      });
    }
    if (payload.result?.found && payload.result.index === undefined) {
      context.addIssue({
        code: "custom",
        path: ["result", "index"],
        message: "A found result must include its array index.",
      });
    }
  });

export const ProcessLifecyclePayloadSchema = z
  .object({
    type: z.literal("process_lifecycle"),
    title: z.string().optional(),
    subtitle: z.string().optional(),
    initialStateId: z.string().optional(),
    states: z
      .array(
        z.object({
          id: nonEmptyText,
          name: nonEmptyText,
          shortDesc: z.string(),
          detailedExplanation: z.string(),
          pcbContext: z.string().optional(),
          activeHardware: z.string().optional(),
          transitionsTo: z
            .array(
              z.object({
                targetStateId: nonEmptyText,
                eventLabel: z.string(),
              })
            )
            .max(100),
        })
      )
      .min(1)
      .max(100),
  })
  .superRefine((payload, context) => {
    const stateIds = new Set<string>();
    payload.states.forEach((state, index) => {
      const id = state.id.toLowerCase();
      if (stateIds.has(id)) {
        context.addIssue({
          code: "custom",
          path: ["states", index, "id"],
          message: "Each process state must have a unique id.",
        });
      }
      stateIds.add(id);
    });
  });

export const ExecutionPipelinePayloadSchema = z.object({
  type: z.literal("execution_pipeline"),
  title: nonEmptyText,
  technology: nonEmptyText,
  criticalInsight: z.string().optional(),
  stages: z
    .array(
      z.object({
        id: nonEmptyText,
        title: nonEmptyText,
        subtitle: z.string().optional(),
        description: z.string(),
        inputFormat: z.string().optional(),
        outputFormat: z.string().optional(),
        internalMechanism: z.string(),
        runtimeRealityNote: z.string().optional(),
      })
    )
    .min(1)
    .max(100),
});

export const ComparisonTablePayloadSchema = z
  .object({
    type: z.literal("comparison_table"),
    title: z.string().optional(),
    takeaway: z.string().optional(),
    columns: z
      .array(
        z.object({
          key: nonEmptyText,
          header: nonEmptyText,
          isPrimary: z.boolean().optional(),
        })
      )
      .min(1)
      .max(30),
    rows: z
      .array(
        z
          .object({
            criterion: nonEmptyText,
          })
          .catchall(z.union([z.string(), z.number()]))
      )
      .min(1)
      .max(500),
  })
  .superRefine((payload, context) => {
    const keys = new Set<string>();
    payload.columns.forEach((column, index) => {
      if (keys.has(column.key)) {
        context.addIssue({
          code: "custom",
          path: ["columns", index, "key"],
          message: "Each comparison column must have a unique key.",
        });
      }
      keys.add(column.key);
    });
  });

export const ChartVisualPayloadSchema = z
  .object({
    type: z.literal("chart"),
    chartType: z.enum(["bar", "line", "area", "pie", "doughnut", "scatter", "radar"]),
    title: z.string().optional(),
    xAxisLabels: z.array(z.string()).max(500).optional(),
    series: z
      .array(
        z.object({
          label: nonEmptyText,
          values: z.array(finiteNumber).min(1).max(500),
          xValues: z.array(finiteNumber).min(1).max(500).optional(),
          color: z.string().optional(),
        })
      )
      .min(1)
      .max(24),
  })
  .superRefine((chart, context) => {
    chart.series.forEach((series, index) => {
      if (series.xValues && series.xValues.length !== series.values.length) {
        context.addIssue({
          code: "custom",
          path: ["series", index, "xValues"],
          message: "xValues must have one coordinate for every plotted value.",
        });
      }
    });
    if (chart.chartType === "scatter" && chart.series.some((series) => !series.xValues)) {
      context.addIssue({
        code: "custom",
        path: ["series"],
        message: "Scatter charts require xValues for every series.",
      });
    }
  });

export const MermaidPayloadSchema = z.object({
  type: z.literal("mermaid"),
  title: z.string().optional(),
  chart: nonEmptyText.max(100_000),
});
