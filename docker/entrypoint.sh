#!/bin/sh
set -e
echo "→ prisma migrate deploy"
until npx prisma migrate deploy; do echo "база ещё не готова, жду…"; sleep 2; done
if [ "${SEED_ON_START:-0}" = "1" ]; then
  echo "→ сид (полностью очищает базу)"
  npx tsx prisma/seed.ts
fi
if [ ! -f .next/BUILD_ID ] || [ "${REBUILD:-0}" = "1" ]; then
  echo "→ next build"
  npx next build
fi
echo "→ node server.mjs"
exec node server.mjs
