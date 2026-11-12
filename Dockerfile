# ArcSale, single service image.
# Stage 1 builds the React frontend, stage 2 installs the backend,
# and the final image serves both from one process on $PORT.
# Railway detects this Dockerfile at the repo root automatically.

FROM node:20-alpine AS client-build
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:20-alpine AS server-deps
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=server-deps /app/server/node_modules ./server/node_modules
COPY server/ ./server/
COPY --from=client-build /app/client/dist ./client/dist
EXPOSE 5000
CMD ["node", "server/src/index.js"]
