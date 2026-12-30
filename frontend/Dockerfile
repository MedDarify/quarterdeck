# syntax=docker/dockerfile:1
FROM node:24-alpine AS base
WORKDIR /app
# Where the back end is: the name of its Service in the cluster. The build needs it, because Next.js fixes there where
# /api/* is passed on to.
ARG API_URL=http://backend:5200
ENV NEXT_TELEMETRY_DISABLED=1 API_URL=${API_URL}

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Lint, types and unit tests: docker build --target check -t check . && docker run --rm check
FROM deps AS check
ENV CI=true
COPY . .
CMD ["npm", "run", "check"]

FROM deps AS build
COPY . .
RUN npm run build

FROM base
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
