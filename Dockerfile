FROM oven/bun:1-slim

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY . .

# Caller memory lives here; mount a volume on it to keep it between restarts
RUN mkdir -p data && chown -R bun:bun data

ENV PORT=8080
EXPOSE 8080

USER bun

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD bun -e "fetch('http://localhost:8080/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["bun", "src/index.js"]
