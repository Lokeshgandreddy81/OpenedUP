#!/usr/bin/env bash
# Smoke test script for Charan Interiors (read-only curl probes)
# Usage: ./scripts/smoke.sh [BASE_URL]
# Example: ./scripts/smoke.sh https://www.tosara.in

set -euo pipefail

BASE_URL="${1:-${BASE_URL:-http://localhost:3000}}"
# Strip any trailing slash
BASE_URL="${BASE_URL%/}"

IS_LOCALHOST=0
if [[ "${BASE_URL}" == *"localhost"* ]] || [[ "${BASE_URL}" == *"127.0.0.1"* ]]; then
  IS_LOCALHOST=1
fi

echo "========================================================"
echo "Starting smoke tests against: ${BASE_URL}"
echo "========================================================"

FAILED=0

fail_test() {
  echo "❌ FAIL: $1"
  FAILED=1
}

pass_test() {
  echo "✅ PASS: $1"
}

# 1. Health check (/health)
echo ""
echo "--- 1. Probing /health ---"
HEALTH_RESPONSE=$(curl -s -w "\n%{http_code}" "${BASE_URL}/health" || true)
HEALTH_HTTP_CODE=$(echo "${HEALTH_RESPONSE}" | tail -n 1)
HEALTH_BODY=$(echo "${HEALTH_RESPONSE}" | sed '$d')

if [[ "${HEALTH_HTTP_CODE}" == "200" ]] && [[ "${HEALTH_BODY}" == *"\"database\":\"ok\""* ]]; then
  DRIVER=$(echo "${HEALTH_BODY}" | grep -o '"driver":"[^"]*"' | cut -d':' -f2 | tr -d '"' || echo "unknown")
  if [[ "${IS_LOCALHOST}" -eq 0 ]] && [[ "${DRIVER}" != "postgres" ]]; then
    fail_test "Remote deployment (${BASE_URL}) reported database driver '${DRIVER}' instead of 'postgres'! Production deployments must connect to PostgreSQL via DATABASE_URL."
  else
    pass_test "/health returned HTTP 200 with database:ok [DATABASE DRIVER: ${DRIVER}]"
  fi
else
  fail_test "/health expected HTTP 200 with 'database:ok', got HTTP ${HEALTH_HTTP_CODE}: ${HEALTH_BODY}"
fi

# 2. Readiness check (/readyz)
echo ""
echo "--- 2. Probing /readyz ---"
READYZ_RESPONSE=$(curl -s -w "\n%{http_code}" "${BASE_URL}/readyz" || true)
READYZ_HTTP_CODE=$(echo "${READYZ_RESPONSE}" | tail -n 1)
READYZ_BODY=$(echo "${READYZ_RESPONSE}" | sed '$d')

if [[ "${READYZ_HTTP_CODE}" == "200" ]]; then
  pass_test "/readyz returned HTTP 200"
else
  fail_test "/readyz expected HTTP 200, got HTTP ${READYZ_HTTP_CODE}: ${READYZ_BODY}"
fi

# 3. Unauthenticated API protection (must be 401 without token)
echo ""
echo "--- 3. Probing Unauthenticated API Routes ---"

for ROUTE in "/api/conversations" "/api/credentials" "/api/skills"; do
  ROUTE_RESPONSE=$(curl -s -w "\n%{http_code}" "${BASE_URL}${ROUTE}" || true)
  ROUTE_HTTP_CODE=$(echo "${ROUTE_RESPONSE}" | tail -n 1)
  ROUTE_BODY=$(echo "${ROUTE_RESPONSE}" | sed '$d')

  if [[ "${ROUTE_HTTP_CODE}" == "401" ]]; then
    # Check if the 401 is actually a Vercel Deployment Protection HTML page
    if echo "${ROUTE_BODY}" | grep -qiE "<html|<!DOCTYPE|Vercel Authentication|Deployment Protection|_vercel_jwt"; then
      fail_test "Deployment Protection is blocking the test on ${ROUTE}. Got Vercel protection page instead of application API 401."
    elif echo "${ROUTE_BODY}" | grep -q "\"error\""; then
      pass_test "${ROUTE} blocked unauthenticated request with application error JSON (HTTP 401)"
    else
      fail_test "${ROUTE} returned HTTP 401, but response body did not contain application error: ${ROUTE_BODY}"
    fi
  else
    fail_test "${ROUTE} expected HTTP 401, got HTTP ${ROUTE_HTTP_CODE}: ${ROUTE_BODY}"
  fi
done

# 4. Foreign Origin CORS check
echo ""
echo "--- 4. Checking CORS Isolation for Foreign Origin ---"
CORS_HEADERS=$(curl -s -I -H "Origin: https://malicious-attacker.com" "${BASE_URL}/api/conversations" || true)
if echo "${CORS_HEADERS}" | grep -iE "access-control-allow-origin:\s*(\*|https://malicious-attacker\.com)" > /dev/null; then
  fail_test "Foreign Origin was permitted by Access-Control-Allow-Origin header"
else
  pass_test "Foreign Origin is correctly denied (no Access-Control-Allow-Origin header for attacker)"
fi

# 5. Security Headers check
echo ""
echo "--- 5. Security Headers Inspection ---"
SERVER_HEADERS=$(curl -s -I "${BASE_URL}/health" || true)

print_header() {
  local HEADER_NAME="$1"
  local VAL
  VAL=$(echo "${SERVER_HEADERS}" | grep -i "^${HEADER_NAME}:" | head -n 1 | tr -d '\r' || true)
  if [[ -n "${VAL}" ]]; then
    echo "  [FOUND] ${VAL}"
  else
    echo "  [MISSING/EDGE-ONLY] ${HEADER_NAME}"
  fi
}

print_header "X-Content-Type-Options"
print_header "X-Frame-Options"
print_header "Referrer-Policy"
print_header "Permissions-Policy"
print_header "Content-Security-Policy-Report-Only"

# Enforcement for remote targets (non-localhost)
if [[ "${IS_LOCALHOST}" -eq 0 ]]; then
  echo ""
  echo "--- Remote Target Header Enforcement ---"
  
  # Check X-Content-Type-Options: nosniff
  if echo "${SERVER_HEADERS}" | grep -i "^X-Content-Type-Options:" | grep -iq "nosniff"; then
    pass_test "Remote target serves X-Content-Type-Options: nosniff"
  else
    fail_test "Remote target is missing X-Content-Type-Options: nosniff"
  fi

  # Check X-Frame-Options: DENY
  if echo "${SERVER_HEADERS}" | grep -i "^X-Frame-Options:" | grep -iq "DENY"; then
    pass_test "Remote target serves X-Frame-Options: DENY"
  else
    XFO_VAL=$(echo "${SERVER_HEADERS}" | grep -i "^X-Frame-Options:" | tr -d '\r' || echo "missing")
    fail_test "Remote target must serve X-Frame-Options: DENY (got '${XFO_VAL}')"
  fi
fi

echo ""
echo "========================================================"
if [[ "${FAILED}" -eq 0 ]]; then
  echo "🎉 ALL SMOKE TESTS PASSED"
  echo "========================================================"
  exit 0
else
  echo "⚠️ ONE OR MORE SMOKE TESTS FAILED"
  echo "========================================================"
  exit 1
fi
