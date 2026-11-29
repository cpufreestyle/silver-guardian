# Cloudflare Worker 反代 —— 免域名、免备案加速大陆访问

用一个 Cloudflare 免费的 `你起的名字.workers.dev` 子域，把大陆用户就近反代到你的源站（Eazo/Vercel 自带域名），提升访问速度与稳定性。**不需要买域名、不需要 ICP 备案、不需要服务器。**

## 你会得到什么
- 一个形如 `silver-guardian.<你的账号>.workers.dev` 的公开地址，分享给大陆用户即可。
- 源站保持不变（仍是你的 Eazo/Vercel 站点），Worker 只做转发。

## 方式一：网页控制台（最简单，不用装任何东西）

1. 注册并登录 [Cloudflare](https://dash.cloudflare.com)。
2. 左侧进入 **Workers & Pages** → **Create** → **Create Worker**。
3. 给 Worker 起个名字（这会决定你的子域，如 `silver-guardian`）→ **Deploy**。
4. 点 **Edit code**，把本目录 `worker.js` 的全部内容粘贴进去，覆盖默认代码。
5. 把文件里的 `ORIGIN` 改成你的源站域名（当前预览源站示例）：
   ```js
   const ORIGIN = "https://3000-i3aysk4v96pixb5gnh15y.e2b.app";
   ```
   > 正式发布后，把它替换成平台分配的正式域名（形如 `xxx.eazo.dev`）。
6. 点 **Deploy**。访问 `https://silver-guardian.<你的账号>.workers.dev` 验证。

## 方式二：命令行（Wrangler，可版本化管理）

```bash
npm install -g wrangler
cd deploy/cloudflare-worker
wrangler login
wrangler deploy worker.js --name silver-guardian
```

## 说明与注意
- **免费额度**：Cloudflare Workers 免费档每天 10 万次请求，个人/小范围使用足够。
- **仅改善、非最优**：这是境外节点就近加速，比裸连快且稳，但仍不如「大陆本地部署 + 备案域名」。要最优体验请走仓库根目录 `docs/deploy-hybrid-cn.md` 的 B 节。
- **换源站**：以后源站域名变了，只改 `worker.js` 里的 `ORIGIN` 一行，重新 Deploy 即可。
- **登录/AI 功能**：本应用已支持免登录匿名使用，反代不影响核心功能；若个别接口依赖来源校验出现异常，把现象发我，我在源站侧放行。
