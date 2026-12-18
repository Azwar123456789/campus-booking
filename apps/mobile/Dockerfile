# Web build of the student app for the demo environment (docs/MOBILE_DEPLOYMENT.md). Built in GitHub
# Actions for linux/amd64. Build context = repo root. `expo export` turns the React Native app into static
# files; a small Caddy serves them and sends every unknown path to index.html (web.output "single").

# Officielle Docker Hub-images via AWS-spejlet (Docker Hub gav 429 til GitHubs runnere).
FROM public.ecr.aws/docker/library/node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/mobile/package.json apps/mobile/
RUN npm ci -w @campus-booking/shared -w @campus-booking/mobile
COPY packages/shared packages/shared
COPY apps/mobile apps/mobile
# Copied into the app when it is built (EXPO_PUBLIC_): the API address, never a secret.
ARG EXPO_PUBLIC_API_URL=https://app.demo.booking.campuskoreskole.dk/api
ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL
RUN npm run build -w @campus-booking/shared \
  && cd apps/mobile && npx expo export --platform web --output-dir /app/web-dist

FROM public.ecr.aws/docker/library/caddy:2 AS runtime
COPY infra/demo/app.Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/web-dist /srv
EXPOSE 80
