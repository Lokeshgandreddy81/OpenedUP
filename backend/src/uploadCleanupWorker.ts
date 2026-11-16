import { cleanupAbandonedUploads } from "./platform/storage/supabaseStorage.js";
import { ConversationRepository } from "./domains/conversations/repositories/conversationRepository.js";

let shuttingDown = false;
function registerShutdownSignal(signal: NodeJS.Signals): void {
  process.once(signal, () => {
    shuttingDown = true;
    console.info(JSON.stringify({ event: "abandoned-upload-cleanup-stopping", signal }));
  });
}
registerShutdownSignal("SIGTERM");
registerShutdownSignal("SIGINT");

async function main(): Promise<void> {
  if (shuttingDown) return;
  const deleted = await cleanupAbandonedUploads({
    olderThanMs: 24 * 60 * 60 * 1000,
    maxDeletes: 1000,
    preservedPaths: await new ConversationRepository().getReferencedUploadPaths(),
  });
  console.info(
    JSON.stringify({ event: "abandoned-upload-cleanup-finished", deleted, shuttingDown })
  );
}

main().catch((error: unknown) => {
  console.error(
    JSON.stringify({
      event: "abandoned-upload-cleanup-failed",
      errorType: error instanceof Error ? error.name : "UnknownError",
    })
  );
  process.exitCode = 1;
});
