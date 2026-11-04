import { ScheduledTaskService } from "./domains/scheduled/application/scheduledTaskService.js";
import { closePostgresPool } from "./platform/database/postgres.js";

const MAX_RUNS_PER_INVOCATION = 5;

let shuttingDown = false;
function registerShutdownSignal(signal: NodeJS.Signals): void {
  process.once(signal, () => {
    shuttingDown = true;
    console.info(JSON.stringify({ event: "scheduled-task-batch-stopping", signal }));
  });
}
registerShutdownSignal("SIGTERM");
registerShutdownSignal("SIGINT");

async function main(): Promise<void> {
  const service = new ScheduledTaskService();
  let completed = 0;
  try {
    await service.recoverAfterRestart();
    while (!shuttingDown && completed < MAX_RUNS_PER_INVOCATION && (await service.executeNext())) {
      completed += 1;
    }
    console.info(
      JSON.stringify({ event: "scheduled-task-batch-finished", completed, shuttingDown })
    );
  } finally {
    await closePostgresPool();
  }
}

main().catch((error: unknown) => {
  console.error(
    JSON.stringify({
      event: "scheduled-task-batch-failed",
      errorType: error instanceof Error ? error.name : "UnknownError",
    })
  );
  process.exitCode = 1;
});

