#!/usr/bin/env bash
# Hai luồng bảng phí từ xa (US-10) trên máy ảo Android, với Metro đã chạy và EXPO_PUBLIC_FEE_CONFIG_URL
# trỏ tới http://127.0.0.1:${FEE_PORT}/fees.json:
#   1. fees-offline: không có máy chủ ở cổng đó, như mất mạng; app dùng bản đóng gói.
#   2. fees-update: máy chủ tĩnh phục vụ tests/maestro/fixtures/fees/fees.json (phiên bản 2).
# Dùng: tests/maestro/fees-remote.sh <serial> <cổng Metro> [cổng máy chủ phí]
set -euo pipefail
SERIAL=${1:?serial máy ảo}
METRO_PORT=${2:?cổng Metro}
FEE_PORT=${3:-8092}
OUT=${MAESTRO_OUT:-.agents/evidence/maestro}
JUNIT=${MAESTRO_JUNIT_DIR:-.agents/evidence/maestro}
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
cd "$ROOT"
mkdir -p "$JUNIT"

adb -s "$SERIAL" reverse "tcp:$METRO_PORT" "tcp:$METRO_PORT" >/dev/null
adb -s "$SERIAL" reverse "tcp:$FEE_PORT" "tcp:$FEE_PORT" >/dev/null

if curl -s -o /dev/null --max-time 2 "http://127.0.0.1:$FEE_PORT/"; then
  echo "Cổng $FEE_PORT đang có máy chủ; luồng mất mạng cần cổng trống." >&2
  exit 2
fi
maestro --device "$SERIAL" test -e METRO_PORT="$METRO_PORT" --test-output-dir "$OUT" \
  --format junit --output "$JUNIT/junit-fees-offline.xml" tests/maestro/flows/fees-offline.yaml

python3 -m http.server "$FEE_PORT" --bind 127.0.0.1 --directory tests/maestro/fixtures/fees >/dev/null 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null || true' EXIT
for _ in $(seq 1 20); do
  curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$FEE_PORT/fees.json" && break
  sleep 0.25
done
maestro --device "$SERIAL" test -e METRO_PORT="$METRO_PORT" --test-output-dir "$OUT" \
  --format junit --output "$JUNIT/junit-fees-update.xml" tests/maestro/flows/fees-update.yaml
