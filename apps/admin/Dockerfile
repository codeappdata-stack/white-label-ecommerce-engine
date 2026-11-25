# Multi-stage Dockerfile for Next.js Admin Panel (Coolify / Self-hosted deployment)
FROM node:20-alpine AS base

# 1. Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy root monorepo files
COPY package.json tsconfig.base.json ./
COPY packages/core/package.json ./packages/core/
COPY packages/database/package.json ./packages/database/
COPY apps/admin/package.json ./apps/admin/

RUN npm install

# 2. Rebuild the source code
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build packages and admin app (fail closed on build error)
RUN npm run --workspace=@hg/core build
RUN npm run --workspace=@hg/database build
RUN npm run build --workspace=apps/admin

# 3. Production runner
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/apps/admin/public ./apps/admin/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/admin/.next ./apps/admin/.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/admin/package.json ./apps/admin/package.json
COPY --from=builder /app/package.json ./package.json

RUN mkdir -p /app/apps/admin/data /app/apps/admin/public/uploads && \
    chown -R nextjs:nodejs /app/apps/admin/data /app/apps/admin/public/uploads

USER nextjs

EXPOSE 3000

CMD ["npm", "run", "start", "--workspace=apps/admin"]
