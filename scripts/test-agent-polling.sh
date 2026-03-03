#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
QUEUE_FILE="$REPO_ROOT/.shared-data/agent-command-queue.json"

BASE_URL="${1:-http://localhost:8080}"
SEARCH_TEXT="${2:-shared across LAN users}"
TIMEOUT_SECONDS="${3:-30}"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required command: $1" >&2
    exit 1
  fi
}

submit_command() {
  local type="$1"
  local payload_json="$2"

  local response
  response="$(
    curl -sS -X POST "$BASE_URL/__shared-api/agent/command" \
      -H 'content-type: application/json' \
      --data-binary "{\"type\":\"$type\",\"payload\":$payload_json}"
  )"

  node -e '
    const response = JSON.parse(process.argv[1] || "{}");
    if (!response.ok || !response.id) {
      console.error("Command submit failed:", JSON.stringify(response, null, 2));
      process.exit(1);
    }
    process.stdout.write(response.id);
  ' "$response"
}

get_command_status() {
  local command_id="$1"
  node -e '
    const fs = require("fs");
    const queueFile = process.argv[1];
    const commandId = process.argv[2];
    if (!fs.existsSync(queueFile)) {
      process.stdout.write("missing");
      process.exit(0);
    }
    const store = JSON.parse(fs.readFileSync(queueFile, "utf8"));
    const command = (store.commands || []).find((item) => item.id === commandId);
    process.stdout.write(command ? String(command.status || "unknown") : "missing");
  ' "$QUEUE_FILE" "$command_id"
}

wait_until_terminal_status() {
  local command_id="$1"
  local timeout_seconds="$2"
  local started_at
  started_at="$(date +%s)"

  while true; do
    local status
    status="$(get_command_status "$command_id")"
    if [[ "$status" == "completed" || "$status" == "failed" ]]; then
      printf '%s' "$status"
      return 0
    fi

    local now elapsed
    now="$(date +%s)"
    elapsed="$((now - started_at))"
    if (( elapsed > timeout_seconds )); then
      echo "timeout"
      return 1
    fi
    sleep 0.6
  done
}

print_command_snapshot() {
  local command_id="$1"
  node -e '
    const fs = require("fs");
    const queueFile = process.argv[1];
    const commandId = process.argv[2];
    if (!fs.existsSync(queueFile)) {
      console.error("Queue file not found:", queueFile);
      process.exit(1);
    }
    const store = JSON.parse(fs.readFileSync(queueFile, "utf8"));
    const command = (store.commands || []).find((item) => item.id === commandId);
    if (!command) {
      console.error("Command not found in queue:", commandId);
      process.exit(1);
    }
    const out = {
      id: command.id,
      type: command.type,
      status: command.status,
      claimedBy: command.claimedBy || null,
      result: command.result || null
    };
    console.log(JSON.stringify(out, null, 2));
  ' "$QUEUE_FILE" "$command_id"
}

extract_jump_range() {
  local command_id="$1"
  node -e '
    const fs = require("fs");
    const queueFile = process.argv[1];
    const commandId = process.argv[2];
    const store = JSON.parse(fs.readFileSync(queueFile, "utf8"));
    const command = (store.commands || []).find((item) => item.id === commandId);
    if (!command) {
      console.error("Command not found:", commandId);
      process.exit(1);
    }
    if (command.status !== "completed" || command.result?.ok !== true) {
      console.error("jump_text did not complete successfully:", JSON.stringify(command.result || {}, null, 2));
      process.exit(1);
    }
    const from = command.result?.data?.from;
    const to = command.result?.data?.to;
    if (!Number.isInteger(from) || !Number.isInteger(to)) {
      console.error("jump_text result does not contain valid from/to:", JSON.stringify(command.result || {}, null, 2));
      process.exit(1);
    }
    process.stdout.write(`${from} ${to}`);
  ' "$QUEUE_FILE" "$command_id"
}

require_cmd curl
require_cmd node

echo "== Agent Polling E2E Test =="
echo "BASE_URL=$BASE_URL"
echo "SEARCH_TEXT=$SEARCH_TEXT"
echo "TIMEOUT_SECONDS=$TIMEOUT_SECONDS"
echo

if [[ ! -f "$QUEUE_FILE" ]]; then
  echo "Queue file does not exist yet: $QUEUE_FILE"
  echo "Please start frontend first: npm run serve"
  exit 1
fi

echo "[1/4] Submit jump_text"
JUMP_PAYLOAD="$(node -e 'const text = process.argv[1]; process.stdout.write(JSON.stringify({ text, occurrence: 1, smooth: true }));' "$SEARCH_TEXT")"
JUMP_ID="$(submit_command "jump_text" "$JUMP_PAYLOAD")"
echo "jump_text command id: $JUMP_ID"

echo "[2/4] Wait jump_text result"
JUMP_STATUS="$(wait_until_terminal_status "$JUMP_ID" "$TIMEOUT_SECONDS")"
echo "jump_text status: $JUMP_STATUS"
print_command_snapshot "$JUMP_ID"

read -r FROM TO <<< "$(extract_jump_range "$JUMP_ID")"
echo "jump_text selected range: from=$FROM to=$TO"

echo "[3/4] Submit select_range"
SELECT_PAYLOAD="{\"from\":$FROM,\"to\":$TO}"
SELECT_ID="$(submit_command "select_range" "$SELECT_PAYLOAD")"
echo "select_range command id: $SELECT_ID"

echo "[4/4] Wait select_range result"
SELECT_STATUS="$(wait_until_terminal_status "$SELECT_ID" "$TIMEOUT_SECONDS")"
echo "select_range status: $SELECT_STATUS"
print_command_snapshot "$SELECT_ID"

if [[ "$JUMP_STATUS" != "completed" || "$SELECT_STATUS" != "completed" ]]; then
  echo "E2E test failed: expected both commands to be completed."
  exit 1
fi

echo
echo "PASS: jump_text and select_range both completed."
echo "Also confirm in browser that editor jumped and selected target text."
