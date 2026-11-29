/**
 * 银发守护 · Cloudflare Worker 反代（免自有域名、免备案加速）
 *
 * 作用：把大陆用户对 `你起的名字.workers.dev` 的访问，就近经 Cloudflare
 *       境外节点反代到你的源站（Eazo/Vercel 自带域名），改善访问速度与稳定性。
 *
 * 部署见同目录 README.md。部署后只需把 ORIGIN 改成你的源站域名。
 */

// ⬇️ 只改这一行：填你的源站域名（不带斜杠）。正式发布后是平台分配的 xxx.eazo.dev 类域名。
const ORIGIN = "https://3000-i3aysk4v96pixb5gnh15y.e2b.app";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const origin = new URL(ORIGIN);

    // 把请求路径/查询原样拼到源站
    url.protocol = origin.protocol;
    url.hostname = origin.hostname;
    url.port = origin.port;

    // 透传原始请求（含方法、头、body），并把 Host 改成源站，
    // 保留真实来源信息，便于源站识别。
    const headers = new Headers(request.headers);
    headers.set("Host", origin.hostname);
    headers.set("X-Forwarded-Host", new URL(request.url).hostname);
    headers.set("X-Forwarded-Proto", "https");

    const proxied = new Request(url.toString(), {
      method: request.method,
      headers,
      body:
        request.method === "GET" || request.method === "HEAD"
          ? undefined
          : request.body,
      redirect: "manual",
    });

    const resp = await fetch(proxied);

    // 复制响应，去掉可能阻碍跨主机嵌套的响应头
    const respHeaders = new Headers(resp.headers);
    respHeaders.delete("content-security-policy");
    respHeaders.delete("x-frame-options");

    return new Response(resp.body, {
      status: resp.status,
      statusText: resp.statusText,
      headers: respHeaders,
    });
  },
};
