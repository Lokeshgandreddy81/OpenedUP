#!/bin/sh
set -eu

if [ ! -t 1 ]; then
  printf '%s\n' 'Refusing to print secrets unless stdout is a terminal.' >&2
  exit 1
fi

printf '%s\n' 'WARNING: Do not regenerate BYOK_ENCRYPTION_KEY if stored provider keys already exist. Existing credentials become unreadable.'
printf 'CRON_SECRET=%s\n' "$(openssl rand -hex 32)"
printf 'BYOK_ENCRYPTION_KEY=%s\n' "$(openssl rand -base64 32)"
