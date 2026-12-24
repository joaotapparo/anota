#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -f Config/Local.xcconfig ]; then
  echo "Falta Config/Local.xcconfig com DEVELOPMENT_TEAM = <time>." >&2
  exit 1
fi

PERFIS="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
DIAS="${ANOTA_RENOVAR_DIAS:-3}"
LIMITE=$(( $(date +%s) + DIAS * 86400 ))
BACKUP="$(mktemp -d "${TMPDIR:-/tmp}/anota-perfis.XXXXXX")"
DERIVADOS="${ANOTA_DERIVADOS:-$HOME/Library/Caches/anota-iphone}"

validade() {
  security cms -D -i "$1" 2>/dev/null | plutil -extract ExpirationDate raw -o - - 2>/dev/null
}

nome() {
  security cms -D -i "$1" 2>/dev/null | plutil -extract Name raw -o - - 2>/dev/null
}

movidos=0
if [ -d "$PERFIS" ]; then
  for f in "$PERFIS"/*.mobileprovision; do
    [ -e "$f" ] || continue
    case "$(nome "$f")" in
      *com.joaotapparo.anota*) ;;
      *) continue ;;
    esac
    vence=$(date -j -u -f "%Y-%m-%dT%H:%M:%SZ" "$(validade "$f")" +%s)
    if [ "$vence" -lt "$LIMITE" ]; then
      mv "$f" "$BACKUP/"
      movidos=$((movidos + 1))
    fi
  done
fi
echo "Perfis guardados para renovar: $movidos (backup em $BACKUP)"

devolver() {
  if [ "$movidos" -gt 0 ]; then
    for f in "$BACKUP"/*.mobileprovision; do
      [ -e "$PERFIS/$(basename "$f")" ] || mv "$f" "$PERFIS/"
    done
    echo "A compilação falhou; os perfis antigos voltaram." >&2
  fi
}
trap devolver ERR

command -v xcodegen >/dev/null && xcodegen generate --quiet

xcodebuild -project Anota.xcodeproj -scheme Anota -configuration Release \
  -destination 'generic/platform=iOS' -allowProvisioningUpdates \
  -derivedDataPath "$DERIVADOS" build -quiet

trap - ERR

APP="$DERIVADOS/Build/Products/Release-iphoneos/Anota.app"
LISTA="$(mktemp "${TMPDIR:-/tmp}/anota-aparelhos.XXXXXX")"
xcrun devicectl list devices --json-output "$LISTA" >/dev/null
APARELHO="${ANOTA_APARELHO:-$(python3 -I -c '
import json, sys
dados = json.load(open(sys.argv[1]))
for d in dados["result"]["devices"]:
    hw = d.get("hardwareProperties", {})
    if hw.get("platform") == "iOS" and hw.get("reality") == "physical" and d.get("connectionProperties", {}).get("pairingState") == "paired":
        print(d["identifier"])
        break
' "$LISTA")}"
rm -f "$LISTA"

if [ -z "$APARELHO" ]; then
  echo "Nenhum iPhone pareado encontrado. O app está em $APP." >&2
  exit 1
fi

for tentativa in 1 2 3 4; do
  if xcrun devicectl device install app --device "$APARELHO" "$APP" >/dev/null 2>&1; then break; fi
  if [ "$tentativa" -eq 4 ]; then
    echo "Não consegui instalar pelo Wi-Fi. Desbloqueie o iPhone e rode de novo; o app está em $APP." >&2
    exit 1
  fi
  sleep 10
done

vence=$(validade "$APP/embedded.mobileprovision")
local=$(date -j -u -f "%Y-%m-%dT%H:%M:%SZ" "$vence" +%s)
echo "Instalado. O perfil vale até $(date -r "$local" '+%d/%m/%Y %H:%M')."
