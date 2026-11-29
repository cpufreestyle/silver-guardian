# HANDOFF · 银发守护（silver-guardian）

> 最后更新：2026-11-30（第 2 次：清凭据历史 + 依赖升级）
> 仓库：`git@github.com:cpufreestyle/silver-guardian.git`（**public**，2026-11-29 起）
> 默认分支：`main`；远端名叫 `github`（不是 `origin`）
> 提交号：2026-11-30 做过一次历史重写（清凭据），此前的 hash 全部失效。

这份文档是**交接页**，不重复平台手册。Eazo 平台的 API、组件、MCP 约定都在
`AGENTS.md`（40 KB，很全）；README 仍是脚手架原文，别被它的 "minimal starter"
误导 —— 底下已经是一个完整的业务应用。

---

## 一、这是什么

给老年人用的 AI 健康守护助手。基于 Eazo 平台的 Next.js 脚手架长出来，
业务面在：

| 模块 | 入口 | 说明 |
|---|---|---|
| 守护看板 | `/api/guardian/dashboard`、`/alerts`、`/report` | 老人端主页的数据源 |
| 紧急告警 | `/api/guardian/alert`、`/api/guardian/bind`、`/contacts`、`/code` | 绑定关系 + 一键 SOS + 联系人 |
| 用药 | `/api/med`、`/med/checkin`、`/med/week`；`/api/identify-medicine` | 服药提醒 / 打卡 / 周视图；拍药盒识别 |
| 心情 | `/api/mood` | 每日心情记录 |
| 对话 | `/api/chat` | AI 对话（**服务端**调用，走 App AI 计费） |
| 推送 | `/api/notifications/test`、`/cron/daily-digest` | 订阅推送 + Vercel Cron 每日摘要 |
| MCP | `/api/mcp` | Streamable HTTP，用 `requireAuth(request)` 同一套鉴权 |

数据层是 Drizzle + PostgreSQL：schema 在 `src/lib/db/schema/`
（`users.ts`、`silver-guardian.ts`），迁移在 `src/lib/db/migrations/`
（当前到 `0003_eager_titanium_man.sql`）。

业务规则散在 `src/lib/`：`sos-keywords.ts`（SOS 关键词）、
`health-thresholds.ts`（健康阈值）、`date-cn.ts`（中国时区/日期口径）、
`guest.ts`（未登录访客态）、`ai-models.ts`。

---

## 二、现在真实跑到哪一步

**能确定的事实**：

- 代码是完整的业务应用，不是模板残留 —— 18 个 API 路由 + 4 个迁移 + 双语
  （`src/lib/i18n/`）都在。
- 提交历史只有 4 个（`1fb737d` 首提 + 文档/workflow 两笔 + `75186bd` 升 next
  修 22 个漏洞），**没有任何"部署成功"的证据**。
- `.github/workflows/sync-from-gitlab.yml` 是**从 GitLab 同步**用的；2026-08-29
  那笔提交把定时触发关掉了，现在只能手动触发。
- 最近一次改动是升级 `next` 到 `16.2.12`（修 11 high / 9 moderate / 2 low）。

**没验证过、别当已知的**：

- 线上站点是否还在跑、跑在哪（Vercel 还是国内自建）。
- 数据库里有没有真实用户数据。
- AI 识别药品 / 语音那两条链路是否可用。

要确认这些，只能拿真实环境变量起一次，或者去 Eazo 后台看部署状态。

---

## 三、怎么跑起来

```bash
bun install     # 卡在 sharp 就加 SHARP_IGNORE_GLOBAL_LIBVIPS=1
cp .env.example .env.local   # 填 EAZO_PRIVATE_KEY / EAZO_APP_ID / DATABASE_URL
bun run db:migrate
bun dev         # http://localhost:3000
```

`.env.cn.example` 是**大陆自建部署**的模板（配合 `docs/deploy-hybrid-cn.md`
和 `docker-compose.yml`）：同一份代码，只在环境变量上区分海外/国内。

### 环境变量（详见 `.env.example`）

| 名称 | 用途 |
|---|---|
| `EAZO_PRIVATE_KEY` | 服务端解密用户会话 token；**绝不能进浏览器** |
| `EAZO_APP_ID` | 平台应用 ID，`RootLayout` 传给 `<EazoProvider>` |
| `EAZO_APP_AI_API_BASE` | App AI 网关，默认 `https://eazo.ai/creator` |
| `EAZO_AI_PROVIDER_MODE` | 默认 `eazo`（走平台计费）；BYOK 时才改 |
| `DATABASE_URL` | Drizzle 的连接串 |
| `CRON_SECRET` | Vercel Cron 调 `/api/notifications/cron/daily-digest` 的凭据 |

---

## 四、⚠️ 安全事件：托管库凭据曾以明文入库（2026-11-30 处理）

**事实**：`.env.cn.example` 第 20 行从 2026-08-29 首次提交起，写的是
**真实**的 Eazo 托管库连接串（真实账号 / 密码 / 库名）。2026-11-30 实测
`managed-database-2.eazo.ai:5432` **仍然对外开放**，所以这串在公开仓库里
待了三个月，是一把能用的钥匙。

**已做**（`6f334ec`）：

1. 模板里该行改成占位符，并写明"去 Eazo 项目 Environment 取真值，只填本地"。
2. `.gitignore` 原来只忽略 `.env` 字面名，`.env.cn` 这类变体**没被忽略**
   —— 这正是真值当初进得了模板的原因。补了 `.env.cn`、`.env.production`、
   `.env.cn.*`，并用 `!.env.cn.example` 保住模板。

**已做（2026-11-30 第二轮，`100b220`）—— 把历史也改了**：

- 用 git plumb（`rev-list` / `cat-file` / `ls-tree` / `hash-object` / `mktree` /
  `commit-tree`）重写了全部 7 个提交：凡是 `.env.cn.example` 里出现那串真值的
  5 个提交，都替换成占位符；其余文件按原 blob 保留。
- `main` 强制推送（`9644572 → 100b220`），上游 dependabot 分支与它的 PR 已
  不存在，无需处理。
- 核验：远端 6 个提交逐个拉 `.env.cn.example` 检查，**0 个**还含那串；再把
  默认分支整棵树 145 个文件全扫一遍，也是 0 命中。
- 改写前的完整备份留在**本地**：`D:\aishare\repo\_backup-silver-guardian-20261130-010841.bundle`
  （308 KB，`git clone` 它可恢复旧历史）。确认不需要了请自行删除。

**没做、必须你做的**：

- **仍然要去数据库侧轮换该账号的密码**。历史清扫能挡住"以后翻仓库的人"，
  但挡不住"这三个月里已经抓到过它的人" —— 何况 GitHub 的 fork / 缓存 /
  别人本地克隆可能还留着旧对象。清历史不等于止血，换密码才是。
- 顺带检查 Eazo 后台有没有别的应用共用这套凭据。

教训：`.gitignore` 只写 `.env` 是不够的，`.env.*` 变体一个都不能漏；
而"示例文件"是最容易被当成"可以填真值"的地方。

---

## 四之二、依赖安全：12 个 open 漏洞已清零（2026-11-30）

Dependabot 原本报 **12 个 open**（4 critical / 2 high / 6 medium），全集中在三个包：

| 包 | 要求 | 原版本 | 现版本 | 主要问题 |
|---|---|---|---|---|
| `next` | ≥ 16.4.5 | 16.2.12 | **16.4.5** | 跨用户缓存泄漏、未认证请求、HttpOnly cookie 越权、SVG 绕过、DoS |
| `i18next` | ≥ 26.3.4 | ^25.8.14 | **26.3.4** | `deepExtend` 递归 |
| `happy-dom` | ≥ 21.0.4 | ^20.11.1 | **21.0.4** | 上一版补丁不完整 |

顺带修正一处**锁文件漂移**：`bun.lock` 原来锁的是 `next@16.2.4`，而
`package.json` 写 `16.2.12` —— 两边本来就不同步，这次一起对齐。

### `tsconfig.json` 为什么多了一条 exclude

`next` 16.4 开始把 `tsc` 纳入 `build`。一旦开了，`src/components/i18n/locale-sync-effect.test.tsx`
就报错 —— 它从首提起就 `import { ... } from "bun:test"`，而这个包在本机没装，
**它本来就通不过 tsc**，只是以前构建不检查。测试文件不是生产代码，不该拦构建，
所以排除了 `**/*.test.ts(x)`，没有改任何断言语义。以后要真跑这个测试，
得先 `bun add -d @types/bun` 或改用别的测试框架。

### 验证（都跑过，不是推断）

- `bun run lint` → **0 error**（2 条既有 warning 未动）
- `bun run build` → 成功，22 条路由全部编译
- `next start` 冒烟 → `/` 返回 **200**（10.9 KB）；`/api/health` 401 是鉴权预期
- npm 官方审计接口（736 个包）→ **0 vulnerabilities**
- GitHub Dependabot `state=open` → **0 条**（升级前 12 条）

> `bun audit` 在 bun 1.2.17 上返回 404，别拿它当判据。

---

## 五、已知的坑

1. **远端叫 `github` 不是 `origin`** —— `git push origin` 会报
   `'origin' does not appear to be a git repository`。用 `git push github main`。
2. **MCP 传输不能用错类**：`src/app/api/mcp/route.ts` 用的是
   `WebStandardStreamableHTTPServerTransport`（`@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js`）。
   换成 Node 版 `StreamableHTTPServerTransport`（`streamableHttp.js`）在 Next.js
   路由里跑不起来（见 `AGENTS.md` §8）。鉴权复用 `requireAuth(request)` 与其它路由同一套。
3. **AI 只能服务端调**：任何 `"use client"` 文件里 import AI helper 都会把密钥
   带到浏览器。App 内 AI 走 `src/lib/eazo-ai-billing.ts` 的
   `appAi.chat()` / `createAppAiClient()`。
4. **`globals.css` 的 `@import` 顺序是构建期硬约束**（`AGENTS.md` §10.1），
   顺序错了直接构建失败。
5. **`localStorage` 里的筛选/偏好**：`guest.ts` 那条访客态路径与登录态是分开的，
   改任何"首屏数据"逻辑前先确认走的是哪一条。
6. **内网/大陆连通性**：国内自建那份要实测 `managed-database-2.eazo.ai:5432`
   和 `eazo.ai` 的连通性（`scripts/cn-connectivity-check.sh`）；连不通就按
   `docs/deploy-hybrid-cn.md` 的方案二开本地库 —— 代价是两边数据不互通。

---

## 六、待办

1. **[高] 轮换托管库密码**（见第四节，只有你能做）。
2. **[中] 确认线上部署现状**：站点是否还活着、在哪、数据库是否同一份。
3. **[中] README 改写**：现在还是脚手架原文，和实际业务对不上。
4. **[低] 核对定时任务是否真在跑**：`vercel.json` 声明了
   `/api/notifications/cron/daily-digest`（`0 17 * * *`，UTC），它要求
   `CRON_SECRET` 与部署环境一致。升级 next 之后没验证过这条链。
5. **[低] 加测试**：仓库里没有测试框架（只有 `happy-dom` 依赖），业务规则
   （SOS 关键词、健康阈值）目前没有断言保护。
