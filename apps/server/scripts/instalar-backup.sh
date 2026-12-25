#!/bin/zsh
set -euo pipefail
nome="app.anota.backup"
plist="$HOME/Library/LaunchAgents/$nome.plist"
script="${0:A:h}/backup.sh"
log="$HOME/Backups/anota/backup.log"

if [[ "${1:-}" == remover ]]; then
  launchctl bootout "gui/$UID/$nome" 2>/dev/null || true
  rm -f "$plist"
  print "backup automático desligado; as cópias continuam em ~/Backups/anota"
  exit 0
fi

mkdir -p "${log:h}" "${plist:h}"
cat >"$plist" <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$nome</string>
  <key>ProgramArguments</key><array><string>/bin/zsh</string><string>$script</string></array>
  <key>StartCalendarInterval</key><dict><key>Weekday</key><integer>0</integer><key>Hour</key><integer>12</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>$log</string>
  <key>StandardErrorPath</key><string>$log</string>
</dict>
</plist>
XML
plutil -lint "$plist" >/dev/null
launchctl bootout "gui/$UID/$nome" 2>/dev/null || true
launchctl bootstrap "gui/$UID" "$plist"
print "backup automático ligado: todo domingo ao meio-dia"
