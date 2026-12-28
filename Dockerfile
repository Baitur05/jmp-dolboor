# Образ для локального запуска всего сайта в Docker (не для Vercel).
# Часть страниц при сборке читает базу, поэтому `next build` выполняется при старте контейнера,
# когда база уже доступна (см. docker/entrypoint.sh).
FROM node:22-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Пул потоков для проверки паролей, файлов и сжатия (см. src/lib/password.ts)
ENV UV_THREADPOOL_SIZE=8
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npx prisma generate
EXPOSE 3000
ENTRYPOINT ["sh", "docker/entrypoint.sh"]
