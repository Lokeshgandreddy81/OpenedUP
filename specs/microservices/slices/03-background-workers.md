# Slice 03 — Scheduled and cleanup workers

## Contract unlocked

Each recurring workload has one independently operated worker/scheduler, observable run state, bounded retries, and a safe rollback without duplicate executions.

## Boundary

Use the existing scheduled-worker and upload-cleanup-worker entrypoints only after Slice 00 proves their production owner and schedule. Keep the Vercel API responsible for task create/list/cancel/status. The execution worker owns `scheduled_tasks` lease/claim transitions and `scheduled_task_runs`. Upload cleanup validates each object path and checks existing conversation references before deletion.

## Cross-domain workflow

Scheduled execution can create conversations. Before the worker is independently deployed as a microservice, define an owner-checked conversation API or durable event contract. The worker must not write conversation tables directly. Preserve existing lease recovery, unique `(task_id, scheduled_for)` idempotency, batch bounds, and shutdown behavior.

## Verification gate

Prove one scheduler owner, no duplicate active schedules, due-run age/backlog visibility, lease expiry/recovery, idempotent repeated invocation, failure reporting, bounded retry/dead-letter behavior, graceful shutdown, and no cleanup of referenced files. Rollback stops the new worker and restores the previously verified scheduler owner.

## Implementer discretion

Choose Vercel Daemons, Northflank scheduled jobs, or another already-approved runtime based on the verified production provider and workload. Do not move all timers to Vercel Cron without verifying current plan limits and run frequency.

## Human feedback that changes this slice

Only a changed scheduler provider, task frequency/SLO, or retention requirement changes the execution contract.
