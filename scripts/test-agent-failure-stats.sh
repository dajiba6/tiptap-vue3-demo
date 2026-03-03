#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"
CLIENT_ID="${2:-script_failure_stats}"
FAIL_CODE="${3:-SIMULATED_FAILURE}"
FAIL_MSG="${4:-simulated failure for stats}"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required command: $1" >&2
    exit 1
  fi
}

submit_command() {
  local response
  response="$(
    curl -sS -X POST "$BASE_URL/__shared-api/agent/command" \
      -H 'content-type: application/json' \
      --data-binary '{"type":"select_range","payload":{"from":1,"to":1}}'
  )"

  node -e '
    const payload = JSON.parse(process.argv[1] || "{}");
    if (!payload.ok || !payload.id) {
      console.error("submit failed:", JSON.stringify(payload, null, 2));
      process.exit(1);
    }
    process.stdout.write(payload.id);
  ' "$response"
}

poll_command() {
  local command_id="$1"
  local response
  response="$(curl -sS "$BASE_URL/__shared-api/agent/command/poll?clientId=$CLIENT_ID")"

  node -e '
    const expectedId = process.argv[1];
    const payload = JSON.parse(process.argv[2] || "{}");
    if (!payload.ok || !payload.command || !payload.command.id) {
      console.error("poll failed:", JSON.stringify(payload, null, 2));
      process.exit(1);
    }
    if (payload.command.id !== expectedId) {
      console.error("unexpected command id:", payload.command.id, "expected:", expectedId);
      process.exit(1);
    }
  ' "$command_id" "$response"
}

report_failed_result() {
  local command_id="$1"
  local fail_code="$2"
  local fail_msg="$3"
  local response
  response="$(
    curl -sS -X POST "$BASE_URL/__shared-api/agent/command/result" \
      -H 'content-type: application/json' \
      --data-binary "{\"id\":\"$command_id\",\"clientId\":\"$CLIENT_ID\",\"result\":{\"ok\":false,\"code\":\"$fail_code\",\"message\":\"$fail_msg\",\"data\":{\"source\":\"script\"}}}"
  )"

  node -e '
    const payload = JSON.parse(process.argv[1] || "{}");
    if (!payload.ok || payload.status !== "failed") {
      console.error("report failed:", JSON.stringify(payload, null, 2));
      process.exit(1);
    }
  ' "$response"
}

assert_history_stats() {
  local fail_code="$1"
  local response
  response="$(curl -sS "$BASE_URL/__shared-api/agent/command/history?limit=50&status=failed&includeStats=1")"

  node -e '
    const expectedCode = process.argv[1];
    const payload = JSON.parse(process.argv[2] || "{}");
    if (!payload.ok || !payload.summary) {
      console.error("history invalid:", JSON.stringify(payload, null, 2));
      process.exit(1);
    }
    const failedByCode = payload.summary.failedByCode || {};
    const count = Number(failedByCode[expectedCode] || 0);
    if (count <= 0) {
      console.error("expected failedByCode to include", expectedCode, "but got", JSON.stringify(failedByCode, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify({
      expectedCode,
      count,
      failedByCode,
      failedByMessage: payload.summary.failedByMessage || {}
    }, null, 2));
  ' "$fail_code" "$response"
}

require_cmd curl
require_cmd node

echo "== Agent Failure Stats Test =="
echo "BASE_URL=$BASE_URL"
echo "CLIENT_ID=$CLIENT_ID"
echo "FAIL_CODE=$FAIL_CODE"

echo "[1/4] submit command"
COMMAND_ID="$(submit_command)"
echo "command_id=$COMMAND_ID"

echo "[2/4] poll command"
poll_command "$COMMAND_ID"

echo "[3/4] report failed result"
report_failed_result "$COMMAND_ID" "$FAIL_CODE" "$FAIL_MSG"

echo "[4/4] assert history failedByCode"
assert_history_stats "$FAIL_CODE"

echo "PASS: failure stats verified."
