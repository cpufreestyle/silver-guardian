#!/usr/bin/env bash
# 银发守护 · 大陆服务器连通性自测
# 在你的国内服务器上运行，判断：
#   1) 能否稳连 Eazo 托管数据库 → 决定共用库 还是 单开大陆库
#   2) 能否访问 Eazo AI 网关     → 决定复用 AI 还是 关闭/替换
#
# 用法：
#   bash scripts/cn-connectivity-check.sh          # 用 .env.cn 里的值
#   DATABASE_URL=... AI_BASE=... bash scripts/cn-connectivity-check.sh
#
# 只依赖常见命令（bash / getent 或 nslookup / bash /dev/tcp / curl）。

set -u

# 载入 .env.cn（若存在）
if [ -f ".env.cn" ]; then
  # shellcheck disable=SC1091
  set -a; . ./.env.cn; set +a
fi

DB_URL="${DATABASE_URL:-}"
AI_BASE="${EAZO_APP_AI_API_BASE:-https://eazo.ai/creator}"
PLATFORM="${EAZO_PLATFORM_API_BASE:-https://eazo.ai}"

pass() { printf "  \033[32m✔ %s\033[0m\n" "$1"; }
warn() { printf "  \033[33m⚠ %s\033[0m\n" "$1"; }
fail() { printf "  \033[31m✗ %s\033[0m\n" "$1"; }

DB_OK=0
AI_OK=0

echo "==================================================="
echo " 银发守护 · 大陆连通性自测"
echo "==================================================="

# ---------- 1. 数据库 ----------
echo ""
echo "【1】数据库连通性"
if [ -z "$DB_URL" ]; then
  warn "未提供 DATABASE_URL，跳过数据库检测。"
else
  # 从 postgresql://user:pass@host:port/db 解析 host:port
  hostport="$(printf '%s' "$DB_URL" | sed -E 's#^[a-zA-Z]+://[^@]+@([^/]+)/.*#\1#')"
  host="$(printf '%s' "$hostport" | cut -d: -f1)"
  port="$(printf '%s' "$hostport" | cut -d: -f2)"
  [ "$port" = "$host" ] && port=5432
  echo "  目标：$host:$port"

  # DNS
  if getent hosts "$host" >/dev/null 2>&1 || nslookup "$host" >/dev/null 2>&1; then
    pass "DNS 解析成功"
  else
    fail "DNS 解析失败（可能被污染，考虑改用大陆本地库）"
  fi

  # TCP 连通 + 3 次测时延
  ok=0; total=0
  for i in 1 2 3; do
    start=$(date +%s%N)
    if timeout 5 bash -c "cat < /dev/null > /dev/tcp/$host/$port" 2>/dev/null; then
      end=$(date +%s%N); ms=$(( (end - start) / 1000000 ))
      total=$((total + ms)); ok=$((ok + 1))
    fi
  done
  if [ "$ok" -ge 2 ]; then
    avg=$((total / ok))
    if [ "$avg" -le 300 ]; then
      pass "TCP 可连，平均 ${avg}ms（延迟可接受，建议共用此库）"
      DB_OK=1
    else
      warn "TCP 可连，但平均 ${avg}ms 偏高（可用但慢，建议评估大陆本地库）"
      DB_OK=1
    fi
  else
    fail "TCP 连接失败（$ok/3）→ 建议在大陆单独开一个 PostgreSQL（RDS）"
  fi
fi

# ---------- 2. AI 网关 ----------
echo ""
echo "【2】Eazo AI 网关连通性"
code="$(curl -s -o /dev/null -m 8 -w '%{http_code}' "$AI_BASE" 2>/dev/null || echo 000)"
if [ "$code" = "000" ]; then
  fail "无法访问 $AI_BASE → 国内那份建议先关闭 AI，或替换为大陆可访问的模型服务"
else
  pass "可访问 $AI_BASE（HTTP $code）→ 可复用 AI"
  AI_OK=1
fi

# 平台 API（登录/通知用）
echo ""
echo "【3】Eazo 平台 API 连通性（登录/通知用，匿名模式非必需）"
pcode="$(curl -s -o /dev/null -m 8 -w '%{http_code}' "$PLATFORM" 2>/dev/null || echo 000)"
[ "$pcode" = "000" ] && warn "无法访问 $PLATFORM（匿名免登录不受影响）" || pass "可访问 $PLATFORM（HTTP $pcode）"

# ---------- 结论 ----------
echo ""
echo "==================================================="
echo " 结论 / 建议"
echo "==================================================="
if [ "$DB_OK" = 1 ]; then
  echo "  数据库：✔ 共用 Eazo 托管库（两边数据一致，最省心）"
else
  echo "  数据库：✗ 建议大陆本地 RDS（启用 compose 中的 db 服务；两边数据分离）"
fi
if [ "$AI_OK" = 1 ]; then
  echo "  AI    ：✔ 复用 Eazo AI 网关"
else
  echo "  AI    ：✗ 建议国内那份关闭 AI 或替换为大陆模型（找我改 AI 适配层即可）"
fi
echo ""
echo "把本脚本输出发我，我据此帮你定 .env.cn 的最终配置。"
