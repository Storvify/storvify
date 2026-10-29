# Bygges fra repoets rod: docker build -f apps/api/Dockerfile .

FROM node:22-alpine AS base
# CI=true: ellers stopper `pnpm install --prod` og spørger, før den rydder node_modules.
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /repo

# Skær monorepoet ned til api og de pakker, den afhænger af.
FROM base AS prune
COPY . .
RUN pnpm dlx turbo@2.11.10 prune @storvify/api --docker

FROM base AS build
COPY --from=prune /repo/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY --from=prune /repo/out/full/ .
# turbo prune tager ikke disse rodfiler med, men build og varlock skal bruge dem.
COPY tsconfig.base.json .env.schema ./
RUN pnpm turbo run build --filter=@storvify/api
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod --offline

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /repo /repo
USER node
WORKDIR /repo/apps/api
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:4000/health >/dev/null || exit 1
# Migrér databasen, start så api'en. Fejler migrationen, starter api'en ikke, og
# Coolify beholder den gamle container (rolling update med healthcheck).
# Uden pnpm, som corepack ellers skulle hente ved opstart.
CMD ["sh", "-c", "node_modules/.bin/varlock run -- node dist/migrate.js && exec node_modules/.bin/varlock run -- node dist/main.js"]
