#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
QUEUE_FILE="$REPO_ROOT/.shared-data/agent-command-queue.json"

BASE_URL="${1:-http://localhost:8080}"
CLIENT_ID="${2:-script_state_flow}"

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

report_result() {
  local command_id="$1"
  local response
  response="$(
    curl -sS -X POST "$BASE_URL/__shared-api/agent/command/result" \
      -H 'content-type: application/json' \
      --data-binary "{\"id\":\"$command_id\",\"clientId\":\"$CLIENT_ID\",\"result\":{\"ok\":true,\"message\":\"script-state-flow\",\"data\":{\"source\":\"script\"}}}"
  )"

  node -e '
    const payload = JSON.parse(process.argv[1] || "{}");
    if (!payload.ok || payload.status !== "completed") {
      console.error("report failed:", JSON.stringify(payload, null, 2));
      process.exit(1);
    }
  ' "$response"
}

verify_queue_state() {
  local command_id="$1"
  node -e '
    const fs = require("fs");
    const queueFile = process.argv[1];
    const commandId = process.argv[2];
    if (!fs.existsSync(queueFile)) {
      console.error("queue file missing:", queueFile);
      process.exit(1);
    }
    const store = JSON.parse(fs.readFileSync(queueFile, "utf8"));
    const command = (store.commands || []).find((item) => item.id === commandId);
    if (!command) {
      console.error("command not found in queue:", commandId);
      process.exit(1);
    }
    const checks = [
      command.status === "completed",
      Number(command.claimedAt) > 0,
      typeof command.claimedBy === "string" && command.claimedBy.length > 0,
      Number(command.completedAt) > 0,
      command.result && command.result.ok === true
    ];
    if (checks.some((item) => !item)) {
      console.error("queue state invalid:", JSON.stringify(command, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify({
      id: command.id,
      status: command.status,
      claimedBy: command.claimedBy,
      claimedAt: command.claimedAt,
      completedAt: command.completedAt,
      result: command.result
    }, null, 2));
  ' "$QUEUE_FILE" "$command_id"
}

require_cmd curl
require_cmd node

echo "== Agent Queue State Flow Test =="
echo "BASE_URL=$BASE_URL"
echo "CLIENT_ID=$CLIENT_ID"

echo "[1/4] submit command"
COMMAND_ID="$(submit_command)"
echo "command_id=$COMMAND_ID"

echo "[2/4] poll command (pending -> dispatched)"
poll_command "$COMMAND_ID"

echo "[3/4] report result (dispatched -> completed)"
report_result "$COMMAND_ID"

echo "[4/4] verify queue terminal state"
verify_queue_state "$COMMAND_ID"

echo "PASS: queue status flow verified."
