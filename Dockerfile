FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
# Ensure demo seed exists for BAHI_DEMO=1 on the server
RUN node scripts/seed_demo.ts || true
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/seed ./seed
COPY --from=build /app/locales ./locales
# Writable storage for encrypted files (ephemeral on free Render disks)
RUN mkdir -p /app/.storage && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "server.js"]
