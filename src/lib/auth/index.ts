import { requireAuth as sdkRequireAuth } from "@eazo/sdk/server";
import type { User, AuthResult } from "@eazo/sdk/server";

export type { User, AuthResult };

// 服务端访客头（与客户端 src/lib/guest.ts 约定一致）
const GUEST_HEADER = "x-eazo-guest";

/**
 * 支持「打开即用、无需登录」的鉴权解析。
 *
 * 这是各 API 路由统一使用的 requireAuth：
 * 1. 若存在真实登录会话（Eazo Auth），使用真实用户；
 * 2. 否则回退到请求头 x-eazo-guest 携带的浏览器访客 ID，合成访客用户
 *    （id = guest_<访客ID>），数据即归属该访客名下；
 * 3. 只有既无会话、又无访客头时才返回 401（正常前端总会带访客头）。
 *
 * 返回结构与 SDK 的 requireAuth 完全一致（{ ok, user } | { ok:false, response }），
 * 因此所有路由无需改动调用方式即可获得匿名访客能力。
 */
export function requireAuth(req: Request): AuthResult {
  const auth = sdkRequireAuth(req);
  if (auth.ok) return auth;

  const guestId = req.headers.get(GUEST_HEADER)?.trim();
  if (guestId) {
    const user: User = {
      id: `guest_${guestId}`,
      name: null,
      email: null,
      avatarUrl: null,
    } as User;
    return { ok: true, user } as AuthResult;
  }

  return auth;
}
