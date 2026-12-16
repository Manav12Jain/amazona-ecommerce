FROM node:24-bookworm-slim AS client
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/public ./public
COPY frontend/src ./src
RUN npm run build

FROM node:24-bookworm-slim AS production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir uploads && chown node:node uploads
COPY backend ./backend
COPY --from=client /app/frontend/build ./frontend/build
ENV NODE_ENV=production PORT=5000
USER node
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "backend/server.js"]
