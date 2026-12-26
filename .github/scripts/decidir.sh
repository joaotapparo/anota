#!/usr/bin/env bash
set -euo pipefail

if ! git rev-parse -q --verify refs/tags/publicado > /dev/null; then
  echo sim
  exit 0
fi
if git merge-base --is-ancestor HEAD publicado; then
  echo nao
  exit 0
fi

mudou="$(git diff --name-only publicado HEAD)"
if grep -q '^apps/server/migrations/' <<< "$mudou"; then
  echo migracao
elif grep -qE '^(apps/web/|apps/server/|packages/shared/)' <<< "$mudou"; then
  echo sim
else
  echo nao
fi
