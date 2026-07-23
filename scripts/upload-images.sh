#!/usr/bin/env bash
# Syncs public/images/nikke/ to the R2 bucket root (flat, matching imageBaseUrl
# in public/universes/nikke.json — no "images/nikke/" prefix in object keys).
# Only uploads new/changed files on repeat runs.
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE=".env.dev.local"
if [ ! -f "$ENV_FILE" ]; then
  echo "Missing $ENV_FILE" >&2
  exit 1
fi
set -a
source "$ENV_FILE"
set +a

for var in R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET R2_ENDPOINT; do
  if [ -z "${!var:-}" ]; then
    echo "Missing $var in $ENV_FILE" >&2
    exit 1
  fi
done

AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" \
AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" \
aws s3 sync public/images/nikke "s3://$R2_BUCKET" \
  --endpoint-url "$R2_ENDPOINT" \
  --no-progress