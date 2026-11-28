import type { SwarmRunTelemetry, SwarmTelemetrySink } from "./swarmTelemetry.js";

export function createSwarmTelemetrySink(
  writeInfo: (fields: { event: "swarm_run_telemetry"; telemetry: SwarmRunTelemetry }) => void
): SwarmTelemetrySink {
  return {
    record: (telemetry) => writeInfo({ event: "swarm_run_telemetry", telemetry }),
  };
}
