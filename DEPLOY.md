# Production Deployment Guide

This document covers operational prerequisites, configuration, architecture constraints, and a pre-launch checklist for deploying Charan Interiors (`journal`).

---

## 1. Architecture & Single-Instance Constraint

> [!IMPORTANT]
> **The backend service MUST run as exactly ONE instance (single container / single process).**

- **In-Memory Rate Limiting & Concurrency**: Chat rate limits (`CHAT_RATE_LIMIT_PER_MINUTE`) and concurrent streaming response caps (`CHAT_MAX_CONCURRENT_STREAMS`) track active tokens and slots in process memory. Running multiple replicas without a shared Redis store splits limits across nodes.
- **SQLite Single-Writer**: The database uses SQLite in WAL mode. Running multiple application containers against a shared network filesystem (such as NFS or EFS) will cause database lock timeouts (`SQLITE_BUSY`) or database corruption.
- **Horizontal Scaling Path**: If multiple replicas are required in the future, migrate the SQLite database to managed Supabase PostgreSQL (see Section 6) and introduce Redis for distributed rate limiting.

---

## 2. Environment Variables Specification

All variables are loaded from the environment (or a `.env` file in local development). In production (`NODE_ENV=production`), the application validates critical settings on boot and **fails fast** if required variables are missing or misconfigured.

### Required Production Variables

| Variable Name | Purpose | Example Value | What Breaks If Missing / Insecure |
|---|---|---|---|
| `NODE_ENV` | Sets execution mode | `production` | If left in `development`, security assertions are bypassed and development header auth may be permitted. |
| `CHAT_DB_PATH` | File path to persistent SQLite database | `/var/data/journal/chat.sqlite` | **Fatal error on boot**. If set to a temporary directory (`/tmp`) or unset, the process halts immediately to prevent data loss on container restart. |
| `BYOK_ENCRYPTION_KEY` | AES-256-GCM primary encryption key for user API keys | `(32-byte random base64 string)` | **Fatal error on boot**. If missing or invalid length, the process refuses to start. If lost, all stored user API credentials become permanently unrecoverable. |
| `SUPABASE_URL` | Supabase project API URL | `https://xyzcompany.supabase.co` | User authentication token validation and storage uploads fail with 500/503 errors. |
| `SUPABASE_ANON_KEY` | Supabase public/publishable API key | `eyJhbGciOi...` | Frontend authentication and backend token verification calls fail. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase administrative service role key | `eyJhbGciOi...` | Pre-signed upload URL generation and background storage cleanup fail. |

### Optional Configuration Variables

| Variable Name | Purpose | Default | Example Value | What Breaks If Missing / Misconfigured |
|---|---|---|---|---|
| `PORT` | HTTP server listen port | `3000` | `8080` | Defaults to port 3000. |
| `TRUST_PROXY` | Express reverse proxy hop trust | `unset` | `1` | If behind a reverse proxy (Nginx, ALB, Cloudflare) and unset, all unauthenticated requests share IP bucket `127.0.0.1`, triggering collective 429s. Set to `1` for a single reverse proxy. |
| `ALLOW_DEV_HEADER_AUTH` | Enables `x-user-id` identity mocking | `false` | `false` | **Must be false in production**. If set to `true` with `NODE_ENV=production`, the application immediately halts on boot. |
| `CHAT_RATE_LIMIT_PER_MINUTE` | Per-user rate limit on chat endpoints | `30` | `60` | Limits requests to `/api/chat`, `/api/chat/stream`, `/api/chat/chapter`, and `/api/chat/chapter/stream`. |
| `CHAT_MAX_CONCURRENT_STREAMS` | Max simultaneous streams per user | `5` | `3` | Prevents a single user account from opening unbounded parallel LLM streams. |
| `USER_UPLOADS_PER_HOUR` | Max custom skill uploads per hour | `3` | `10` | Limits package uploads per user or IP address. |
| `BYOK_FALLBACK_ENCRYPTION_KEYS` | Secondary decryption keys for zero-downtime rotation | `unset` | `key1,key2` | Required only during encryption key rotation cycles. |
| `GEMINI_API_KEY` | Server-side Gemini API key for OCR/PDF processing | `unset` | `AIzaSy...` | Server-side PDF vision extraction falls back or fails; user chat uses client BYOK keys. |
| `SANDBOX_MODE` | Code execution sandbox driver for skills | `docker` | `docker` | If Docker daemon is unavailable and set to `docker`, custom code execution in skills fails. |

---

## 3. Server Startup Sequence

When `node dist/server.js` starts, execution follows this strict sequence:

```
1. assertProductionConfig()
   ├── Validates ALLOW_DEV_HEADER_AUTH !== "true"
   ├── Validates BYOK_ENCRYPTION_KEY is present & 32 bytes base64
   └── Validates CHAT_DB_PATH is set and NOT in /tmp, /var/tmp, or os.tmpdir()
2. Express App Initialization (createApp)
   ├── Configures security headers (nosniff, SAMEORIGIN, strict-origin)
   ├── Configures TRUST_PROXY if set
   ├── Registers request ID tracking & structured Pino logging
   └── Mounts health endpoints (/health, /healthz, /readyz) without auth
3. Database Initialization (chatDatabase)
   ├── Opens SQLite connection at CHAT_DB_PATH
   ├── Configures PRAGMA journal_mode = WAL
   ├── Configures PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;
   └── Runs schema migrations up to current version (v7)
4. Domain Services & Seed Builtins
   ├── Seeds built-in skills into database if missing
   └── Attaches Supabase token verification middleware to /api/*
5. HTTP Server Listener
   └── Binds to 0.0.0.0:${PORT} and begins accepting connections
```

---

## 4. Health Check Endpoints

| Endpoint | Auth Required | Success Response | Failure Response | Usage |
|---|---|---|---|---|
| `GET /health` (or `/healthz`) | **None** | `200 OK`<br>`{"status":"ok","database":"ok"}` | `503 Service Unavailable`<br>`{"status":"unhealthy","database":"error"}` | Container liveness & load balancer probe. Verifies SQLite responds to `SELECT 1 AS ok`. |
| `GET /readyz` | **None** | `200 OK`<br>`{"status":"ready",...}` | `503 Service Unavailable`<br>`{"status":"degraded",...}` | Readiness probe verifying database queries, encryption vault status, and Python tool availability. |

---

## 5. Pre-Launch Production Checklist

- [ ] **Persistent Volume Mounted**: Ensure `CHAT_DB_PATH` points to a persistent volume (e.g. `/var/data/journal/chat.sqlite`), **never** ephemeral container storage.
- [ ] **Master Encryption Key Secure**: Generate a 32-byte key (`openssl rand -base64 32`), store it in a secure secret manager (e.g. AWS Secrets Manager, 1Password, Doppler), and supply via `BYOK_ENCRYPTION_KEY`.
- [ ] **Reverse Proxy Configured**: Set `TRUST_PROXY=1` if running behind Nginx, AWS ALB, Caddy, or Cloudflare.
- [ ] **Development Flag Disabled**: Verify `ALLOW_DEV_HEADER_AUTH` is `false` or unset.
- [ ] **Single Instance Enforced**: Set container deployment replica count / max scale to `1`.
- [ ] **Health Check Configured**: Point orchestrator health check to `GET /health` with an initial delay of 5s and timeout of 3s.
- [ ] **Backups Enabled**: Configure automated SQLite backups via Litestream (see Section 6).

---

## 6. SQLite Litestream Backup Guide (S3-Compatible)

To protect against persistent volume failure, replicate SQLite changes in real-time to Amazon S3, Cloudflare R2, or MinIO using [Litestream](https://litestream.io/).

### Configuration (`/etc/litestream.yml`)

```yaml
dbs:
  - path: /var/data/journal/chat.sqlite
    replicas:
      - type: s3
        bucket: journal-sqlite-backups
        path: db
        endpoint: https://s3.amazonaws.com # or Cloudflare R2 endpoint
        access-key-id: ${AWS_ACCESS_KEY_ID}
        secret-access-key: ${AWS_SECRET_ACCESS_KEY}
```

### Running with Backend

In a container entrypoint script:
```bash
#!/bin/sh
set -e

# Restore database on fresh container start if missing from volume
if [ ! -f /var/data/journal/chat.sqlite ]; then
  echo "Restoring database from replica..."
  litestream restore -if-replica-exists -config /etc/litestream.yml /var/data/journal/chat.sqlite
fi

# Run Litestream replication as a sidecar process alongside node
litestream replicate -config /etc/litestream.yml &

# Start the application server
exec node dist/server.js
```

### Manual Disaster Recovery Restore Command

To restore the latest point-in-time state to a new server:
```bash
litestream restore \
  -config /etc/litestream.yml \
  -o /var/data/journal/chat.sqlite \
  https://journal-sqlite-backups.s3.amazonaws.com/db
```

### Verification & Testing Procedure

1. Insert a test record or conversation in the app.
2. Force a replication flush or wait 10 seconds.
3. Check S3 bucket: verify WAL generation chunks exist under `db/wal/`.
4. Delete the local SQLite file: `rm /var/data/journal/chat.sqlite*`.
5. Run the restore command above.
6. Verify file integrity: `sqlite3 /var/data/journal/chat.sqlite "PRAGMA integrity_check;"` should return `ok`.
