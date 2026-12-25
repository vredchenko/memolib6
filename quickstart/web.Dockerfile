# Builds the web app and serves it, with the API routes, from Caddy.
# Build context is the repository root.

FROM docker.io/oven/bun:1.5.0 AS build
WORKDIR /repo
COPY package.json bun.lock bunfig.toml tsconfig.base.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/mcp/package.json packages/mcp/package.json
# --ignore-scripts: the postinstall step installs git hooks, and there is no
# git checkout in here.
RUN bun install --frozen-lockfile --ignore-scripts
COPY apps/web apps/web
COPY packages/ui packages/ui
ARG MEMOLIB_VERSION=quickstart
ENV MEMOLIB_VERSION=${MEMOLIB_VERSION}
# No Supabase URL or key at build time: the app reads them from /config.js,
# which Caddy generates when the container starts.
RUN bun --filter @memolib6/web build

FROM docker.io/library/caddy:2.10-alpine
COPY quickstart/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/web/dist /srv
EXPOSE 8600
