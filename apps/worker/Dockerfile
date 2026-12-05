# Bygges fra repoets rod: docker build -f apps/worker/Dockerfile .

# Debian, ikke Alpine: Remotion (grafik til vores opslag) kræver glibc.
FROM node:22-bookworm-slim AS base
# CI=true: ellers stopper `pnpm install --prod` og spørger, før den rydder node_modules.
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /repo

# Skær monorepoet ned til worker og de pakker, den afhænger af.
FROM base AS prune
COPY . .
RUN pnpm dlx turbo@2.11.10 prune @storvify/worker --docker

FROM base AS build
COPY --from=prune /repo/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY --from=prune /repo/out/full/ .
# turbo prune tager ikke disse rodfiler med, men build og varlock skal bruge dem.
COPY tsconfig.base.json .env.schema ./
RUN pnpm turbo run build --filter=@storvify/worker
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod --offline

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /repo /repo
# Stemmeprøven klippes ud af lydsvarene med ffmpeg (voice-sample). Resten er
# det, Remotions Chrome Headless Shell skal bruge (remotion.dev/docs/docker),
# plus en skrift, så tekst uden webfont ikke bliver usynlig.
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg ca-certificates fonts-dejavu-core \
    libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2 libxrandr2 libxkbcommon-dev \
    libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /repo/apps/worker
# Browseren hentes ved build, så første rendering ikke skal hente den.
RUN node -e "require('@remotion/renderer').ensureBrowser().then(() => console.log('Remotion browser ready'))" \
  && chown -R node:node node_modules/.remotion
USER node
# Ingen HTTP-server og dermed ingen healthcheck: workeren lytter kun på
# BullMQ-køer. Migrationer kører i api'en.
# Uden pnpm, som corepack ellers skulle hente ved opstart.
CMD ["node_modules/.bin/varlock", "run", "--", "node", "dist/main.js"]
