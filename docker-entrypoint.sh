#!/bin/sh
# 大陆本地部署容器入口：先跑数据库迁移（幂等），再启动应用。
set -e

echo "==> [entrypoint] 运行数据库迁移"
# 迁移失败不阻断启动（例如库已是最新 / 迁移已应用），但会打印日志便于排查。
node docker-migrate.mjs || echo "⚠️  迁移步骤返回非零（可能已是最新），继续启动应用。"

echo "==> [entrypoint] 启动 Next.js standalone 服务，端口 ${PORT:-3000}"
exec node server.js
