#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"
CLIENT_ID="${2:-script_visible_range}"
VISUALIZE_RAW="${3:-1}"
TIMEOUT_SEC="${4:-30}"
INCLUDE_RECTS_RAW="${5:-1}"
LABEL="${6:-script-visible-range}"
VISUAL_DURATION_MS="${7:-2500}"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required command: $1" >&2
    exit 1
  fi
}

to_bool() {
  local raw
  raw="$(printf '%s' "${1:-}" | tr '[:upper:]' '[:lower:]')"
  case "$raw" in
    1|true|yes|y|on) echo "true" ;;
    0|false|no|n|off) echo "false" ;;
    *) echo "true" ;;
  esac
}

submit_command() {
  local response
  local visualize
  local include_rects
  local body

  visualize="$(to_bool "$VISUALIZE_RAW")"
  include_rects="$(to_bool "$INCLUDE_RECTS_RAW")"

  body="$(node -e '
    const visualize = process.argv[1] === "true";
    const includeRects = process.argv[2] === "true";
    const label = String(process.argv[3] || "script-visible-range");
    const visualDurationMs = Math.max(200, Number(process.argv[4] || 2500) || 2500);
    process.stdout.write(JSON.stringify({
      type: "get_visible_range",
      payload: {
        visualize,
        includeRects,
        label,
        visualDurationMs
      }
    }));
  ' "$visualize" "$include_rects" "$LABEL" "$VISUAL_DURATION_MS")"

  response="$(
    curl -sS -X POST "$BASE_URL/__shared-api/agent/command" \
      -H 'content-type: application/json' \
      --data-binary "$body"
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

fetch_history() {
  curl -sS "$BASE_URL/__shared-api/agent/command/history?limit=50&type=get_visible_range&includeStats=1"
}

assert_result() {
  local command_id="$1"
  local response="$2"

  node -e '
    const commandId = process.argv[1];
    const payload = JSON.parse(process.argv[2] || "{}");

    if (!payload.ok || !Array.isArray(payload.items)) {
      console.error("history invalid:", JSON.stringify(payload, null, 2));
      process.exit(2);
    }

    const target = payload.items.find((item) => item && item.id === commandId);
    if (!target) {
      process.stdout.write("PENDING");
      process.exit(0);
    } else if (target.status === "completed") {
      console.log("COMPLETED");
      console.log(JSON.stringify({
        id: target.id,
        status: target.status,
        createdAt: target.createdAt,
        claimedBy: target.claimedBy || null,
        message: target.result?.message || "",
        data: target.result?.data ?? null,
        summary: payload.summary || null
      }, null, 2));
      process.exit(0);
    } else if (target.status === "failed") {
      console.error("FAILED");
      console.error(JSON.stringify({
        id: target.id,
        status: target.status,
        code: target.result?.code || "",
        message: target.result?.message || "",
        data: target.result?.data ?? null,
        summary: payload.summary || null
      }, null, 2));
      process.exit(1);
    } else {
      process.stdout.write(String(target.status || "pending").toUpperCase());
      process.exit(0);
    }
  ' "$command_id" "$response"
}

require_cmd curl
require_cmd node

echo "== Agent Visible Range Test =="
echo "BASE_URL=$BASE_URL"
echo "CLIENT_ID=$CLIENT_ID"
echo "VISUALIZE=$(to_bool "$VISUALIZE_RAW")"
echo "TIMEOUT_SEC=$TIMEOUT_SEC"

COMMAND_ID="$(submit_command)"
echo "command_id=$COMMAND_ID"

if [[ "$(to_bool "$VISUALIZE_RAW")" == "true" ]]; then
  echo "Hint: front-end will show a blue overlay rectangle when command executes."
fi

deadline=$(( $(date +%s) + TIMEOUT_SEC ))
while :; do
  now="$(date +%s)"
  if (( now >= deadline )); then
    echo "Timeout waiting for command completion: $COMMAND_ID" >&2
    echo "Please ensure the editor page is open and polling is running." >&2
    exit 1
  fi

  response="$(fetch_history)"
  result="$(assert_result "$COMMAND_ID" "$response")" || exit $?

  if [[ "$result" == COMPLETED* ]]; then
    echo "$result"
    echo "PASS: get_visible_range verified."
    exit 0
  fi

  sleep 1
done
