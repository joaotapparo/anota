#!/bin/sh
# Sobe um servidor local limpo e roda os testes do app no simulador, incluindo o fluxo offline → online.
set -eu
AQUI=$(cd "$(dirname "$0")" && pwd)
RAIZ=$(cd "$AQUI/../.." && pwd)
PORTA=${PORTA:-8795}
DADOS=$(mktemp -d)
DESTINO=${DESTINO:-"platform=iOS Simulator,name=iPhone 17 Pro"}

cd "$RAIZ/apps/server"
WRANGLER_HIDE_BANNER=true pnpm exec wrangler d1 migrations apply anota --local --persist-to "$DADOS" >/dev/null
WRANGLER_HIDE_BANNER=true pnpm exec wrangler dev --local --port $PORTA --var AUTH_TOKEN:token-ios --persist-to "$DADOS" >"$DADOS/wrangler.log" 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null; rm -rf "$DADOS"' EXIT
for _ in $(seq 1 60); do curl -s -o /dev/null "http://127.0.0.1:$PORTA/" && break; sleep 1; done

cd "$AQUI"
[ "${ACAO:-test}" = test ] && xcodegen generate --quiet
TEST_RUNNER_ANOTA_URL="http://127.0.0.1:$PORTA" TEST_RUNNER_ANOTA_TOKEN=token-ios \
  xcodebuild "${ACAO:-test}" -project Anota.xcodeproj -scheme Anota -destination "$DESTINO" ${DERIVADOS:+-derivedDataPath "$DERIVADOS"} "$@" 2>&1 \
  | grep -E "Test (Case|Suite)|error:|failed|passed|TEST (SUCCEEDED|FAILED)|✔|✘"
