# syntax=docker/dockerfile:1
# Bygges fra repoets rod:
#   docker build -f apps/admin/Dockerfile \
#     --build-arg INFISICAL_PROJECT_ID=… --build-arg INFISICAL_ENVIRONMENT=prod \
#     --build-arg INFISICAL_CLIENT_ID=… --secret id=INFISICAL_CLIENT_SECRET,env=INFISICAL_CLIENT_SECRET .
#
# Vite bager ENV.* ind ved build, så Infisical-bootstrap skal med her. De tre
# ufarlige nøgler gives som build-args; client-secret som BuildKit-secret, så
# den ikke havner i lag-metadata eller build-cache. Runtime er rent statisk.

FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /repo

# Skær monorepoet ned til admin og de pakker, den afhænger af.
FROM base AS prune
COPY . .
RUN pnpm dlx turbo@2.11.10 prune @storvify/admin --docker

FROM base AS build
COPY --from=prune /repo/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY --from=prune /repo/out/full/ .
# turbo prune tager ikke disse rodfiler med, men build og varlock skal bruge dem.
COPY tsconfig.base.json .env.schema ./
ARG INFISICAL_PROJECT_ID
ARG INFISICAL_ENVIRONMENT
ARG INFISICAL_CLIENT_ID
RUN --mount=type=secret,id=INFISICAL_CLIENT_SECRET,env=INFISICAL_CLIENT_SECRET \
  pnpm turbo run build --filter=@storvify/admin

FROM caddy:2-alpine AS runtime
COPY apps/admin/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/admin/dist /srv
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:80/ >/dev/null || exit 1
