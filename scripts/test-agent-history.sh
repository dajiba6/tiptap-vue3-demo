#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"
LIMIT="${2:-20}"
STATUS="${3:-}"
TYPE="${4:-}"
INCLUDE_STATS="${5:-1}"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required command: $1" >&2
    exit 1
  fi
}

require_cmd curl
require_cmd node

QUERY="limit=${LIMIT}&includeStats=${INCLUDE_STATS}"
if [[ -n "$STATUS" ]]; then
  QUERY+="&status=${STATUS}"
fi
if [[ -n "$TYPE" ]]; then
  QUERY+="&type=${TYPE}"
fi

URL="$BASE_URL/__shared-api/agent/command/history?$QUERY"

echo "== Agent Command History Check =="
echo "URL: $URL"

RESPONSE="$(curl -sS "$URL")"

echo "$RESPONSE" | node -e '
const fs = require("fs");
const raw = fs.readFileSync(0, "utf8");
let payload = null;
try {
  payload = JSON.parse(raw);
} catch (error) {
  console.error("Invalid JSON response");
  process.exit(1);
}
if (!payload || payload.ok !== true || !Array.isArray(payload.items)) {
  console.error("History response invalid:", JSON.stringify(payload, null, 2));
  process.exit(1);
}
const summary = payload.summary && typeof payload.summary === "object" ? payload.summary : null;
console.log(`items=${payload.items.length}`);
if (summary) {
  console.log(`summary.total=${summary.total}`);
  console.log("summary.byStatus=", JSON.stringify(summary.byStatus || {}, null, 2));
  console.log("summary.failedByCode=", JSON.stringify(summary.failedByCode || {}, null, 2));
  console.log("summary.failedByMessage=", JSON.stringify(summary.failedByMessage || {}, null, 2));
}
const first = payload.items[0] || null;
if (first) {
  console.log("latest=", JSON.stringify({
    id: first.id,
    type: first.type,
    status: first.status,
    createdAt: first.createdAt,
    claimedBy: first.claimedBy || null,
    dispatchLatencyMs: first.dispatchLatencyMs ?? null,
    executionLatencyMs: first.executionLatencyMs ?? null,
    message: first.result && first.result.message ? first.result.message : ""
  }, null, 2));
}
'
