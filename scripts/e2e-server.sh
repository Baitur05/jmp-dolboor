#!/usr/bin/env bash
# Сервер для e2e: тестовая база (DATABASE_URL_TEST) → миграции → сид → продакшн-сборка → запуск.
# Рабочая база не трогается. Сборка — в .next-e2e.
set -euo pipefail
cd "$(dirname "$0")/.."

# Переменные из .env, если они не заданы окружением (в CI их задаёт сам CI)
if [ -f .env ]; then
  while IFS='=' read -r key value; do
    [[ -z "$key" || "$key" == \#* ]] && continue
    if [ -z "${!key:-}" ]; then export "$key=$(echo "$value" | sed -e 's/^"//' -e 's/"$//')"; fi
  done < <(grep -E '^[A-Z_][A-Z0-9_]*=' .env)
fi

: "${DATABASE_URL_TEST:?Укажите DATABASE_URL_TEST — отдельную базу для тестов}"
export DATABASE_URL="$DATABASE_URL_TEST"
export SEED_DATABASE_URL="$DATABASE_URL_TEST"
export NEXT_DIST_DIR=".next-e2e"
export PORT="${E2E_PORT:-3200}"
export APP_URL="http://localhost:$PORT"
export STORAGE_DRIVER=local

npx prisma migrate deploy
npx tsx prisma/seed.ts
rm -rf .next-e2e/cache/fetch-cache
if [ "${E2E_SKIP_BUILD:-0}" != "1" ]; then npx next build; fi
exec npx next start -p "$PORT"
