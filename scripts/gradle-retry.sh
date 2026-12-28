#!/usr/bin/env bash
# Retry Gradle only for transient repository/network throttling. Real build or lint
# failures are returned immediately and are never hidden.
set -uo pipefail

if [[ $# -eq 0 ]]; then
  echo "Usage: gradle-retry.sh <command> [args...]" >&2
  exit 2
fi

max_attempts="${GRADLE_NETWORK_RETRY_ATTEMPTS:-4}"
delay_seconds=15

for ((attempt=1; attempt<=max_attempts; attempt++)); do
  log_file="$(mktemp)"
  echo "Gradle attempt ${attempt}/${max_attempts}: $*"
  "$@" 2>&1 | tee "$log_file"
  command_status=${PIPESTATUS[0]}

  if [[ $command_status -eq 0 ]]; then
    rm -f "$log_file"
    exit 0
  fi

  if ! grep -Eqi '(^|[^0-9])429([^0-9]|$)|Too Many Requests|HTTP (502|503|504)|status code (502|503|504)|temporarily unavailable|timed out|Connection reset' "$log_file"; then
    echo "Gradle failed for a non-transient reason (exit $command_status); not retrying." >&2
    rm -f "$log_file"
    exit "$command_status"
  fi

  rm -f "$log_file"
  if [[ $attempt -eq $max_attempts ]]; then
    echo "Gradle still hit a transient repository/network error after $max_attempts attempts." >&2
    exit "$command_status"
  fi

  echo "Transient dependency/network error detected. Waiting ${delay_seconds}s before retry..." >&2
  sleep "$delay_seconds"
  delay_seconds=$((delay_seconds * 2))
done
