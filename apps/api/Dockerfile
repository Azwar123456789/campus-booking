# Production image for the API (ADR-024). Built in GitHub Actions for linux/amd64 (Hetzner CX23),
# never on the developer's ARM Mac. Build context = repo root (npm workspaces, one lockfile).

# --- 1. Build: all dependencies, compile shared + api ---
# Officielle Docker Hub-images via AWS-spejlet (Docker Hub gav 429 til GitHubs runnere).
FROM public.ecr.aws/docker/library/node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN npm ci -w @campus-booking/shared -w @campus-booking/api
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @campus-booking/shared && npm run build -w @campus-booking/api

# --- 2. Runtime: production dependencies and compiled JavaScript only (no source, no dev tools) ---
FROM public.ecr.aws/docker/library/node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN npm ci --omit=dev -w @campus-booking/shared -w @campus-booking/api && npm cache clean --force
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
# One-off tasks use the same image: node apps/api/dist/database/roles.js, migrations via typeorm, seed.
CMD ["node", "apps/api/dist/main.js"]
