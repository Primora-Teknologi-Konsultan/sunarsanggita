#!/usr/bin/env sh
set -eu

BASE_URL="${1:-http://127.0.0.1:8000}"
if [ -z "${INTERNAL_API_KEY:-}" ]; then
  printf "Masukkan INTERNAL_API_KEY: " >&2
  stty -echo
  read -r INTERNAL_API_KEY
  stty echo
  printf "\n" >&2
fi

check_code() {
  name="$1"
  expected="$2"
  actual="$3"
  if [ "$actual" != "$expected" ]; then
    echo "FAIL [$name]: expected $expected, got $actual"
    exit 1
  fi
  echo "PASS [$name]: $actual"
}

code_health="$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/health")"
check_code "health" "200" "$code_health"

code_docs="$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/docs")"
check_code "docs_disabled" "404" "$code_docs"

code_metrics_no_key="$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/model/metrics")"
check_code "metrics_no_key" "401" "$code_metrics_no_key"

code_no_key="$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/ai/schedule-summary" -H "Content-Type: application/json" -d '{"tanggal":"2026-12-06","sesi":[]}')"
check_code "summary_no_key" "401" "$code_no_key"

code_wrong_key="$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/ai/schedule-summary" -H "Content-Type: application/json" -H "X-Internal-Key: salah" -d '{"tanggal":"2026-12-06","sesi":[]}')"
check_code "summary_wrong_key" "401" "$code_wrong_key"

code_ok="$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/ai/schedule-summary" -H "Content-Type: application/json" -H "X-Internal-Key: $INTERNAL_API_KEY" -d '{"tanggal":"2026-12-06","sesi":[]}')"
check_code "summary_ok" "200" "$code_ok"
