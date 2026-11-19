# syntax=docker/dockerfile:1
# Bygges fra repoets rod:
#   docker build -f apps/web/Dockerfile \
#     --build-arg INFISICAL_PROJECT_ID=… --build-arg INFISICAL_ENVIRONMENT=prod \
#     --build-arg INFISICAL_CLIENT_ID=… --secret id=INFISICAL_CLIENT_SECRET,env=INFISICAL_CLIENT_SECRET \
#     --secret id=_VARLOCK_ENV_KEY,env=_VARLOCK_ENV_KEY .
#
# Next bager ENV.* ind ved build, så Infisical-bootstrap skal med her. De tre
# ufarlige nøgler gives som build-args; client-secret og _VARLOCK_ENV_KEY som
# BuildKit-secrets, så de ikke havner i lag-metadata eller build-cache.
# Env'en fryses krypteret ind i buildet (freezeIntoBundle i next.config.ts), så
# runtime kun skal bruge _VARLOCK_ENV_KEY, ikke Infisical.

FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /repo

# Skær monorepoet ned til web og de pakker, den afhænger af.
FROM base AS prune
COPY . .
RUN pnpm dlx turbo@2.11.10 prune @storvify/web --docker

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
  --mount=type=secret,id=_VARLOCK_ENV_KEY,env=_VARLOCK_ENV_KEY \
  pnpm turbo run build --filter=@storvify/web

FROM node:22-alpine AS runtime
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
# Standalone-output ligger under apps/web, fordi tracing-roden er repoets rod.
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
# Standalone tager ikke public med, så video, logo og favicons skal kopieres selv.
COPY --from=build /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:3000/da >/dev/null || exit 1
# Coolify skal sætte _VARLOCK_ENV_KEY som env var, så den frosne env kan dekrypteres.
CMD ["node", "apps/web/server.js"]
