#!/usr/bin/env bash
set -euo pipefail
script="$(cd "$(dirname "$0")" && pwd)/decidir.sh"
pasta="$(mktemp -d)"
trap 'rm -rf "$pasta"' EXIT
cd "$pasta"
git init -q -b main
git config user.name teste
git config user.email teste@exemplo.invalid
git config commit.gpgsign false
falhas=0

grava() {
  mkdir -p "$(dirname "$1")"
  echo "$RANDOM$RANDOM" >> "$1"
  git add -A
  git commit -qm "$1"
}
confere() {
  local veio
  veio="$(bash "$script" 2>/dev/null || true)"
  if [ "$veio" = "$2" ]; then echo "ok: $1"; else echo "FALHOU: $1 (esperado $2, veio $veio)"; falhas=1; fi
}

grava README.md
grava apps/web/a.ts
confere "sem marca de publicação, publica" sim
git tag publicado
confere "nada novo desde a publicação" nao
grava CLAUDE.md
confere "só documentação" nao
grava apps/web/b.ts
grava CLAUDE.md
confere "web seguido de documentação no mesmo envio (regressão)" sim
git tag -f publicado > /dev/null
grava packages/shared/src/a.ts
confere "pacote compartilhado" sim
git tag -f publicado > /dev/null
grava apps/server/migrations/0007_x.sql
grava CLAUDE.md
confere "migração nova fica para o deploy manual" migracao
git tag -f publicado > /dev/null
git checkout -q HEAD~1
confere "commit mais antigo que o publicado" nao
exit "$falhas"
