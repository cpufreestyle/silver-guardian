# 银发守护 · 大陆本地部署镜像（多阶段构建）
# 用途：路径 3 的「大陆本地部署」那一份。备案通过后在国内服务器上构建运行。
# 说明：
#   - 与 Eazo 平台的 Vercel 发布互不影响；Vercel 走平台自己的构建流程。
#   - 开启 BUILD_STANDALONE=1 让 next.config 产出 standalone 产物，镜像更小、启动更快。
#   - 使用官方 node:20 镜像；国内服务器可将 registry 换成阿里云/腾讯云镜像源加速。

# ---------- 1. 依赖安装 ----------
FROM node:20-slim AS deps
WORKDIR /app
# 只复制清单，最大化利用缓存
COPY package.json package-lock.json* ./
# 国内构建可取消下一行注释走淘宝镜像加速：
# RUN npm config set registry https://registry.npmmirror.com
RUN npm install --no-audit --no-fund

# ---------- 2. 构建 ----------
FROM node:20-slim AS builder
WORKDIR /app
ENV BUILD_STANDALONE=1
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* 变量必须在构建期存在才能内联进前端包。
# 通过 --build-arg 传入（见 docker-compose.yml 的 build.args）。
ARG NEXT_PUBLIC_APP_TITLE
ARG NEXT_PUBLIC_APP_DESCRIPTION
ARG NEXT_PUBLIC_EAZO_APP_ID
ARG NEXT_PUBLIC_EAZO_API_BASE
ARG NEXT_PUBLIC_EAZO_PLATFORM_API_BASE
RUN npm run build

# ---------- 3. 运行 ----------
FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# 非 root 运行更安全
RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs

# standalone 产物：自带最小化 node_modules 与 server.js
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# 数据库迁移所需文件（容器启动时执行迁移）
COPY --from=builder --chown=nextjs:nodejs /app/src/lib/db/migrations ./src/lib/db/migrations
COPY --from=deps --chown=nextjs:nodejs /app/node_modules/postgres ./node_modules/postgres
COPY --from=deps --chown=nextjs:nodejs /app/node_modules/drizzle-orm ./node_modules/drizzle-orm
COPY --chown=nextjs:nodejs docker-migrate.mjs ./docker-migrate.mjs
COPY --chown=nextjs:nodejs docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh

USER nextjs
EXPOSE 3000

# 入口脚本：先跑迁移（幂等），再启动 standalone server
ENTRYPOINT ["./docker-entrypoint.sh"]
