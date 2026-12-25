# The MCP server as a container image. Build context is the repository root:
#
#   docker build -f packages/mcp/Dockerfile -t memolib6-mcp .
#
# The client starts it with standard input attached and the four MEMOLIB6_*
# variables passed in (see packages/mcp/README.md):
#
#   docker run -i --rm -e MEMOLIB6_URL -e MEMOLIB6_PUBLISHABLE_KEY \
#     -e MEMOLIB6_EMAIL -e MEMOLIB6_PASSWORD memolib6-mcp

FROM docker.io/oven/bun:1.5.0 AS build
WORKDIR /repo
COPY package.json bun.lock bunfig.toml tsconfig.base.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/mcp/package.json packages/mcp/package.json
# --ignore-scripts: the postinstall step installs git hooks, and there is no
# git checkout in here.
RUN bun install --frozen-lockfile --ignore-scripts
COPY packages/mcp packages/mcp
# One file with every dependency inside it, so the final image needs no
# node_modules.
RUN bun build packages/mcp/src/main.ts --target=bun --outfile=/out/main.js

FROM docker.io/oven/bun:1.5.0-slim
COPY --from=build /out/main.js /app/main.js
USER bun
ENTRYPOINT ["bun", "/app/main.js"]
