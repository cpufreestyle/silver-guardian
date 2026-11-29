# 银发守护 · 混合部署方案（海外 Vercel + 国内自建）

> 目标：**一份代码，两处部署**。海外用户走 Eazo 平台发布的 Vercel 站点；
> 大陆用户走你自建的、已备案的国内站点。两边共用同一套代码，仅环境变量不同。

---

## 一、你现在需要准备的清单（Checklist）

### 1. 国内服务器（二选一）
- **方案 A：云服务器 ECS（推荐，最省心）**
  - 阿里云 ECS / 腾讯云 CVM，2 核 4G 起（Node/Next.js 够用），Linux（Ubuntu 22.04）。
  - 需要公网 IP + 安全组放行 80/443。
- **方案 B：云函数 Serverless（阿里云函数计算 FC / 腾讯云 SCF）**
  - 免运维、按量计费，但 Next.js SSR 适配略复杂，冷启动有延迟。首版不建议。

### 2. 备案域名（必须，硬性合规要求）
- 在阿里云/腾讯云买一个域名（如 `yourbrand.cn`）。
- 完成 **ICP 备案**（挂在你的国内服务器上，约 7–20 个工作日）。
- 若涉及「健康」类内容，个别地区可能要求额外前置审批——以当地通管局为准。
- 备案完成后再解析域名到服务器公网 IP，并配 HTTPS 证书（可用免费的 Let's Encrypt 或云厂商证书）。

### 3. 数据库（关键决策点）
当前数据库是 **Eazo 托管 PostgreSQL**（`managed-database-2.eazo.ai`）。国内服务器能否稳定连它需要**实测**：
- **能连通** → 两边共用同一个库，用户数据完全一致（海外/国内看到同一份数据）。
- **连不通/太慢** → 国内单独开一个**大陆区 PostgreSQL**（阿里云 RDS / 腾讯云 TencentDB for PostgreSQL）。
  - ⚠️ 注意：此时国内和海外是**两个独立数据库**，数据不互通（一个用户在海外站和国内站的数据是分开的）。这通常没问题（用户一般只用其中一个入口），但需要你知晓。

### 4. AI 能力（识别药品 / 语音助手）
当前 AI 走 Eazo 网关（`eazo.ai/creator`）。国内服务器访问该网关需**实测连通性**：
- 能连通 → 直接复用。
- 连不通 → 国内那份可选择：① 关闭 AI 功能（免登录+健康记录+服药提醒仍完整可用）；② 换成大陆可访问的模型服务（如通义千问/文心，需要我改一处 AI 适配层）。

---

## 二、技术侧：为什么「一份代码」能同时跑两边

这份代码是标准 Next.js 应用，部署差异**只体现在环境变量**，不改业务代码：

| 环境变量 | 海外（Vercel） | 国内（自建） |
|---|---|---|
| `EAZO_APP_ID` | 平台真实值 | 同海外（或留空关闭平台功能） |
| `DATABASE_URL` | Eazo 托管库 | 同海外 **或** 大陆 RDS |
| `EAZO_APP_AI_API_BASE` | `eazo.ai/creator` | 同上 或 换国内网关 |
| `NEXT_PUBLIC_APP_TITLE` 等 | 已配置 | 相同 |

「打开即用、免登录」的访客机制**不依赖任何外部平台**（访客身份存在用户浏览器本地，
数据按访客 ID 走我们自己的 `/api`），所以国内那份即使完全不连 Eazo 平台，核心体验照样成立。

---

## 三、国内自建的上线步骤（拿到服务器+备案域名后）

以「ECS + Docker」为例，我会提供以下物料（届时一次性交付）：

1. **`Dockerfile`**：多阶段构建，产出可直接运行的生产镜像。
2. **`docker-compose.yml`**：一条命令启动应用（+可选本地 PostgreSQL）。
3. **`.env.cn` 模板**：国内那份的环境变量清单，你填好值即可。
4. **`deploy-cn.md`**：从零到上线的逐步命令（装 Docker → 拉代码 → 配 env → `docker compose up -d` → Nginx 反代 + HTTPS）。
5. **数据库连通性自测脚本**：一条命令测国内服务器能否连 Eazo 托管库和 AI 网关，据此决定是否要换大陆库/模型。

> 这些物料我现在就可以先生成放进仓库；只是**真正上线**要等你的服务器和备案域名到位。

---

## 四、推荐的推进顺序

1. **先修好海外主站（现在）**：你点 **Relaunch**，平台写回真实 `EAZO_APP_ID`，海外站 + AI 恢复正常。
2. **并行准备国内资源**：买服务器、买域名、提交 ICP 备案（备案最耗时，越早越好）。
3. **备案审批期间**：我把 Docker 部署物料 + 连通性自测脚本准备好，你先在服务器上跑自测，确定数据库/AI 走哪条路。
4. **备案通过后**：解析域名 + 配 HTTPS + `docker compose up`，国内站上线；我协助排查上线问题。

---

## 五、给你的一句话建议

- **最省心的组合**：ECS + 备案域名 + 共用 Eazo 托管库（若实测能连通）+ 复用 Eazo AI（若能连通）。这样两边数据一致、功能一致，你只维护一份代码。
- **最稳妥的组合**（若担心跨境连通性）：ECS + 备案域名 + 大陆 RDS + 关闭或替换 AI。代价是国内海外数据分离、AI 需额外适配。

先把备案启动起来（它最慢），其余我随时可以并行推进。

---

# 附：路径 3 实操手册（已确认走这条）

> 先上**免备案境外 CDN** 立即改善大陆访问；同时**大陆本地 Docker 物料已备好**，备案通过后一键切换。

## A. 现在就做：无自有域名的起步方案（零成本、零备案）

> 你当前**没有自有域名**。好消息：改善大陆访问并不强制要买域名，先用平台自带域名就能起步。

### A-1. 最快：直接用 Vercel 自带域名（今天就能对外）

你的 Eazo 站点已经有一个平台自带域名（形如 `xxx.eazo.dev` / `xxx.vercel.app`），
可以**直接分享给大陆用户**，无需任何额外操作、无需备案。
- 优点：零成本、立刻可用。
- 缺点：域名不好记、不够“正式”，大陆访问是「境外直连」，速度一般。

### A-2. 想更快：套一层 Cloudflare 免费子域加速（仍不需要自有域名）

不买域名也能加速——用 Cloudflare 免费的 `*.workers.dev`（或 Pages 的 `*.pages.dev`）子域做反代：
1. 注册 Cloudflare，进入 **Workers & Pages**，创建一个 Worker（会自动分配一个 `你起的名字.workers.dev` 子域）。
2. 在 Worker 里写一段反代脚本，把请求转发到你的 Vercel 自带域名（源站）。
3. 部署后，把 `你起的名字.workers.dev` 分享给大陆用户即可。

> 说明：这条路**不需要买域名、不需要备案、不需要新服务器**，靠 Cloudflare 境外节点就近加速。
> 若你觉得够用，甚至可以先不做下面的大陆本地部署。

### A-3.（将来有域名后）用自有域名 + Cloudflare

等你买了域名，再按标准流程：Cloudflare 添加站点 → 改 NS → 加 `CNAME` 指向你的 Vercel 域名并开橙色云朵 → SSL 选 Full。
届时把这里的“Vercel 自带域名”替换成你的自有域名即可。

> ⚠️ 重要：**大陆本地部署（下面 B 节）必须有「已备案」的自有域名**才能对外服务，这是国内法规硬要求。
> 因此在你买域名并完成 ICP 备案之前，走 A 节即可；B 节物料先备着。

## B. 并行准备：大陆本地部署 Docker 物料（备案通过后启用）

仓库里已生成以下文件，均可直接用：

| 文件 | 作用 |
|---|---|
| `Dockerfile` | 多阶段构建，产出 standalone 生产镜像（启动即自动跑 DB 迁移） |
| `docker-compose.yml` | 一条命令启动；含可选的本地 PostgreSQL（默认注释掉） |
| `.env.cn.example` | 国内那份的环境变量模板，复制成 `.env.cn` 填值 |
| `docker-migrate.mjs` / `docker-entrypoint.sh` | 容器启动时幂等执行数据库迁移 |
| `scripts/cn-connectivity-check.sh` | **上线前先跑**：测国内能否连库/连 AI，据此定方案 |

### 上线步骤（拿到大陆服务器 + 备案域名后）

```bash
# 0) 先自测连通性，决定共用库 还是 本地库、复用AI 还是 关AI
cp .env.cn.example .env.cn      # 填好 EAZO_PRIVATE_KEY 等真实值
bash scripts/cn-connectivity-check.sh

# 1) 构建并启动（standalone 由 Dockerfile 内 BUILD_STANDALONE=1 触发）
docker compose --env-file .env.cn up -d --build

# 2) 本机自检
curl -I http://127.0.0.1:3000

# 3) 前置 Nginx 反代 + HTTPS（示例见下）
```

Nginx 反代最小示例（`/etc/nginx/conf.d/silver-guardian.conf`）：

```nginx
server {
    listen 80;
    server_name your-domain.cn;         # 已备案域名
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

再用 `certbot --nginx -d your-domain.cn` 一键签发 HTTPS 证书。

### 数据库两种走法（由自测脚本结论决定）

- **共用 Eazo 托管库（推荐，脚本显示可稳连时）**：`.env.cn` 里 `DATABASE_URL` 保持指向
  `managed-database-2.eazo.ai...`，两边数据一致。
- **大陆本地库（脚本显示连不通时）**：取消 `docker-compose.yml` 中 `db` 服务与 `volumes`
  的注释，把 `DATABASE_URL` 改成 `postgresql://silver:...@db:5432/silver_guardian`。
  首次启动会自动建表；此时国内/海外数据相互独立。

### AI 两种走法

- 脚本显示可访问 `eazo.ai/creator` → 直接复用，无需改动。
- 访问不通 → 告诉我，我在 AI 适配层（`src/lib/eazo-ai-billing.ts` / `src/lib/ai-models.ts`）
  接一个大陆可访问的模型（如通义千问/文心）；在此之前国内那份可先关闭识别药品/语音功能，
  免登录 + 健康记录 + 服药提醒等核心能力不受影响。

## C. 切换时机

- 备案未过：大陆用户走 **A（Cloudflare）**。
- 备案通过：把域名解析切到大陆服务器（B），Cloudflare 可保留做静态资源加速或直接停用。
- 整个过程**代码不变**，只切部署目标与环境变量。

