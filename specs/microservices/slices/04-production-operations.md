# Slice 04: Production Operations

## Contract unlocked

An extracted service can be safely deployed, observed, scaled, and rolled back without taking down unrelated product capabilities.

## API seam and ownership

The service deployment owns its configuration, secret references, health/readiness, structured telemetry, resource limits, and release/rollback procedure. The Vercel frontend remains the client entry. The gateway carries a correlation identifier and enforces bounded network timeouts; each service enforces its own authorization.

## Verification

- Deploy preview, production canary, and rollback are exercised.
- Dashboards expose request rate, latency, errors, saturation, and dependency health.
- Failure injection covers timeout, unavailable dependency, duplicate request, and partial downstream failure.
- No readiness probe claims a dependency is healthy when it is not.
- Alert ownership and a short incident runbook exist before increasing traffic.

## Decisions delegated

Metrics vendor and alert thresholds follow the selected runtime's capabilities and observed baseline. No service extraction begins without a named rollback owner and a verified rollback.
