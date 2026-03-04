#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"
TIMEOUT_SEC="${2:-30}"
MAX_CHARS="${3:-20000}"
INCLUDE_TEXT_RAW="${4:-0}"
INCLUDE_BLOCKS_RAW="${5:-1}"
INCLUDE_MARKDOWN_RAW="${6:-1}"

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
  local body
  local response
  body="$(node -e '
    const maxChars = Math.max(1, Number(process.argv[1] || 20000) || 20000);
    const includeText = process.argv[2] === "true";
    const includeBlocks = process.argv[3] === "true";
    const includeMarkdown = process.argv[4] === "true";
    process.stdout.write(JSON.stringify({
      type: "get_visible_content",
      payload: {
        maxChars,
        includeText,
        includeBlocks,
        includeMarkdown
      }
    }));
  ' "$MAX_CHARS" "$(to_bool "$INCLUDE_TEXT_RAW")" "$(to_bool "$INCLUDE_BLOCKS_RAW")" "$(to_bool "$INCLUDE_MARKDOWN_RAW")")"

  response="$({
    curl -sS -X POST "$BASE_URL/__shared-api/agent/command" \
      -H 'content-type: application/json' \
      --data-binary "$body"
  })"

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
  curl -sS "$BASE_URL/__shared-api/agent/command/history?limit=50&type=get_visible_content&includeStats=1"
}

check_result() {
  local command_id="$1"
  local response="$2"
  local include_text
  local include_blocks
  local include_markdown
  include_text="$(to_bool "$INCLUDE_TEXT_RAW")"
  include_blocks="$(to_bool "$INCLUDE_BLOCKS_RAW")"
  include_markdown="$(to_bool "$INCLUDE_MARKDOWN_RAW")"

  node -e '
    const commandId = process.argv[1];
    const payload = JSON.parse(process.argv[2] || "{}");
    const includeText = process.argv[3] === "true";
    const includeBlocks = process.argv[4] === "true";
    const includeMarkdown = process.argv[5] === "true";

    if (!payload.ok || !Array.isArray(payload.items)) {
      console.error("history invalid:", JSON.stringify(payload, null, 2));
      process.exit(2);
    }

    const target = payload.items.find((item) => item && item.id === commandId);
    if (!target) {
      process.stdout.write("PENDING");
      process.exit(0);
    }

    if (target.status === "failed") {
      console.error("FAILED");
      console.error(JSON.stringify({
        id: target.id,
        status: target.status,
        code: target.result?.code || "",
        message: target.result?.message || "",
        data: target.result?.data ?? null
      }, null, 2));
      process.exit(1);
    }

    if (target.status !== "completed") {
      process.stdout.write(String(target.status || "pending").toUpperCase());
      process.exit(0);
    }

    const data = target.result?.data || {};
    const visible = data.visible === true;
    if (typeof data.visible !== "boolean") {
      console.error("invalid result: missing visible flag", JSON.stringify(data, null, 2));
      process.exit(1);
    }

    if (visible) {
      if (!Number.isInteger(data.from) || !Number.isInteger(data.to)) {
        console.error("invalid visible range:", JSON.stringify(data, null, 2));
        process.exit(1);
      }
      if (includeText && typeof data.text !== "string") {
        console.error("expected text but missing:", JSON.stringify(data, null, 2));
        process.exit(1);
      }
      if (includeBlocks && !Array.isArray(data.blocks)) {
        console.error("expected blocks but missing:", JSON.stringify(data, null, 2));
        process.exit(1);
      }
      if (includeMarkdown && typeof data.markdown !== "string") {
        console.error("expected markdown but missing:", JSON.stringify(data, null, 2));
        process.exit(1);
      }
    }

    console.log("COMPLETED");
    console.log(JSON.stringify({
      id: target.id,
      status: target.status,
      visible: data.visible,
      from: data.from ?? null,
      to: data.to ?? null,
      charCount: data.charCount ?? null,
      truncated: data.truncated ?? null,
      blockCount: Array.isArray(data.blocks) ? data.blocks.length : null
    }, null, 2));

    if (includeText && typeof data.text === "string") {
      console.log("--- FULL_TEXT_BEGIN ---");
      process.stdout.write(data.text);
      if (!data.text.endsWith("\n")) {
        process.stdout.write("\n");
      }
      console.log("--- FULL_TEXT_END ---");
    }
    if (includeMarkdown && typeof data.markdown === "string") {
      console.log("--- FULL_MARKDOWN_BEGIN ---");
      process.stdout.write(data.markdown);
      if (!data.markdown.endsWith("\n")) {
        process.stdout.write("\n");
      }
      console.log("--- FULL_MARKDOWN_END ---");
    }
  ' "$command_id" "$response" "$include_text" "$include_blocks" "$include_markdown"
}

require_cmd curl
require_cmd node

echo "== Agent Visible Content Test =="
echo "BASE_URL=$BASE_URL"
echo "TIMEOUT_SEC=$TIMEOUT_SEC"
echo "MAX_CHARS=$MAX_CHARS"
echo "INCLUDE_MARKDOWN=$(to_bool "$INCLUDE_MARKDOWN_RAW")"

COMMAND_ID="$(submit_command)"
echo "command_id=$COMMAND_ID"

deadline=$(( $(date +%s) + TIMEOUT_SEC ))
while :; do
  now="$(date +%s)"
  if (( now >= deadline )); then
    echo "Timeout waiting for command completion: $COMMAND_ID" >&2
    echo "Please ensure the editor page is open and polling is running." >&2
    exit 1
  fi

  response="$(fetch_history)"
  result="$(check_result "$COMMAND_ID" "$response")" || exit $?

  if [[ "$result" == COMPLETED* ]]; then
    echo "$result"
    echo "PASS: get_visible_content verified."
    exit 0
  fi

  sleep 1
done
