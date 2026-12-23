FROM node:22-bookworm-slim

WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/admin-api/package.json apps/admin-api/package.json
RUN npm ci --omit=dev --no-audit --no-fund

COPY schemas ./schemas
COPY data ./data
COPY apps/admin-api ./apps/admin-api

ENV NODE_ENV=production
ENV MFTL_ADMIN_HOST=0.0.0.0
ENV MFTL_ADMIN_PORT=8787
ENV MFTL_ADMIN_DB_PATH=/var/lib/mftl/mftl-admin.sqlite
VOLUME ["/var/lib/mftl"]
EXPOSE 8787

CMD ["npm", "--workspace", "@mftl/admin-api", "run", "start"]
