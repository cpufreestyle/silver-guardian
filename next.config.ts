import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 仅在大陆本地 Docker 构建时开启 standalone 产物（瘦身镜像、自带最小 server）。
  // 由环境变量 BUILD_STANDALONE=1 触发，不影响 Eazo 平台的 Vercel 发布。
  ...(process.env.BUILD_STANDALONE === "1"
    ? {
        output: "standalone" as const,
        // @eazo/sdk 是硬拷贝进 node_modules 的包，Next 的文件追踪默认追不到，
        // 显式纳入，避免 standalone 容器运行时报「找不到模块 @eazo/sdk」。
        outputFileTracingIncludes: {
          "/**": ["./node_modules/@eazo/sdk/**"],
        },
      }
    : {}),
  images: {
    unoptimized: true,
  },
  // Pull the local `@eazo/sdk` (hard-copied into node_modules by
  // `bun run sdk:sync`) into Next's watch + transpile graph. Without
  // this, changes inside `node_modules/@eazo/sdk/dist/` don't trigger
  // HMR — the `bun run sdk:watch` workflow would still require a manual
  // `next dev` restart on every SDK edit. With this flag, Turbopack
  // re-bundles + the browser refreshes automatically.
  transpilePackages: ["@eazo/sdk"],
  // RFC1918 LAN ranges + localhost for `next dev` HMR over Wi-Fi.
  allowedDevOrigins: [
    "*.e2b.app",
    "localhost",
    "127.0.0.1",
    "192.168.*.*",
    "10.*.*.*",
    "172.16.*.*",
    "172.17.*.*",
    "172.18.*.*",
    "172.19.*.*",
    "172.20.*.*",
    "172.21.*.*",
    "172.22.*.*",
    "172.23.*.*",
    "172.24.*.*",
    "172.25.*.*",
    "172.26.*.*",
    "172.27.*.*",
    "172.28.*.*",
    "172.29.*.*",
    "172.30.*.*",
    "172.31.*.*",
  ],
};

export default nextConfig;
