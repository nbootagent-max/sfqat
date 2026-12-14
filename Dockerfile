FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json ./
RUN npm install

# One-shot database bootstrap: apply the Prisma schema and ensure the first admin exists.
FROM node:20-alpine AS bootstrap
WORKDIR /app
ENV DATABASE_URL=postgresql://safqat:build_only@localhost:5432/safqat?schema=public
COPY package.json ./
RUN npm install
COPY prisma ./prisma
RUN npx prisma generate
CMD ["sh", "-c", "npx prisma db push && node --import tsx prisma/seed.ts"]

FROM node:20-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL=postgresql://safqat:build_only@localhost:5432/safqat?schema=public
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
RUN mkdir -p /app/private-uploads/receipts && chown -R nextjs:nodejs /app/private-uploads
USER nextjs
EXPOSE 3000
ENV PORT=3000
CMD ["node", "server.js"]
