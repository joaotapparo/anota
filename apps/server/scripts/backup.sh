#!/bin/zsh
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
export WRANGLER_HIDE_BANNER=true WRANGLER_SEND_METRICS=false CI=1

pasta="${ANOTA_BACKUPS:-$HOME/Backups/anota}"
manter="${ANOTA_BACKUPS_MANTER:-12}"
origem="${ANOTA_BACKUP_ORIGEM:---remote}"
servidor="${0:A:h:h}"
trabalho="$(mktemp -d)"

avisar() { [[ "${ANOTA_BACKUP_MUDO:-}" == 1 ]] || osascript -e "display notification \"$1\" with title \"Backup do Anota\"" >/dev/null 2>&1 || true }
terminar() {
  local codigo=$?
  rm -rf "$trabalho"
  (( codigo == 0 )) || { print -u2 "backup falhou"; avisar "Falhou. Veja ~/Backups/anota/backup.log" }
}
trap terminar EXIT

umask 077
mkdir -p "$pasta"
cd "$servidor"
if [[ "$origem" == /* ]]; then cp "$origem" "$trabalho/anota.sql"
else node_modules/.bin/wrangler d1 export anota "$origem" --output "$trabalho/anota.sql" >"$trabalho/saida" 2>&1 || { tail -5 "$trabalho/saida" >&2; exit 1 }
fi

{ print "PRAGMA foreign_keys=OFF;"; cat "$trabalho/anota.sql" } | sqlite3 -bail "$trabalho/conferir.db" >/dev/null
[[ "$(sqlite3 "$trabalho/conferir.db" 'PRAGMA integrity_check')" == ok ]] || { print -u2 "a cópia não abre como banco"; exit 1 }
tarefas="$(sqlite3 "$trabalho/conferir.db" 'SELECT COUNT(*) FROM tasks')"
lancamentos="$(sqlite3 "$trabalho/conferir.db" 'SELECT COUNT(*) FROM transactions')"
(( tarefas > 0 )) || { print -u2 "a cópia veio sem tarefas"; exit 1 }

destino="$pasta/semanal-$(date +%Y%m%d).sql.gz"
gzip -9 -c "$trabalho/anota.sql" >"$trabalho/pronto.gz"
gzip -t "$trabalho/pronto.gz"
mv -f "$trabalho/pronto.gz" "$destino"

antigos=("$pasta"/semanal-[0-9]*.sql.gz(NOn))
(( ${#antigos} > manter )) && rm -f -- "${antigos[@]:$manter}"
print "$(date '+%Y-%m-%d %H:%M') ${destino:t} · $tarefas tarefas · $lancamentos lançamentos"
