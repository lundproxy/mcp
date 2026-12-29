# This locked dependency tree is pure JS. Build once on the native builder.
ARG NODE_IMAGE=node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM ${NODE_IMAGE}
LABEL io.modelcontextprotocol.server.name="io.github.lundproxy/mcp" \
      org.opencontainers.image.title="LundProxy MCP" \
      org.opencontainers.image.source="https://github.com/lundproxy/mcp" \
      org.opencontainers.image.licenses="LicenseRef-LundProxy-Image" \
      org.opencontainers.image.version="0.1.0"
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json IMAGE-LICENSE.txt ./
COPY bin/ ./bin/
COPY src/ ./src/
USER node
ENTRYPOINT ["node", "/app/bin/lundproxy-mcp.js"]
