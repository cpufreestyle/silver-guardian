"use client";

// 匿名访客身份：无需登录，打开即用。
// 首次访问时在浏览器本地生成一个稳定的访客 ID，持久化在 localStorage，
// 同一浏览器后续访问都复用它，数据即归属该访客名下。
// 该 ID 会随每个 API 请求通过 x-eazo-guest 头发给服务端，服务端在没有
// 真实登录会话时用它作为 userId。

const GUEST_KEY = "sg_guest_id";

function makeId(): string {
  try {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
  } catch {
    /* ignore */
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** 读取（必要时创建并持久化）当前浏览器的访客 ID。仅在浏览器可用。 */
export function getGuestId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(GUEST_KEY);
    if (!id) {
      id = makeId();
      window.localStorage.setItem(GUEST_KEY, id);
    }
    return id;
  } catch {
    // localStorage 不可用（隐私模式等）时，退化为本次会话内存 ID
    return makeId();
  }
}

/** 供服务端 userId 用的规范化访客标识（加前缀，避免与真实用户 ID 冲突）。 */
export function guestUserId(id: string): string {
  return `guest_${id}`;
}

// ---- React 集成：用 useSyncExternalStore 读取访客身份，避免 setState-in-effect ----
import { useSyncExternalStore } from "react";

// 访客 ID 一旦生成即固定，无需订阅变更；这里提供一个空订阅。
function subscribe(): () => void {
  return () => {};
}

// 缓存客户端快照对象，保证同一访客身份返回稳定引用，
// 否则 useSyncExternalStore 每次返回新对象会触发无限重渲染。
let cachedGuest: { id: string; name: null; email: null } | null = null;
function clientSnapshot(): { id: string; name: null; email: null } | null {
  if (cachedGuest) return cachedGuest;
  const id = getGuestId();
  cachedGuest = id ? { id: guestUserId(id), name: null, email: null } : null;
  return cachedGuest;
}
function serverSnapshot(): null {
  return null;
}

/**
 * 读取当前浏览器的匿名访客用户对象。
 * 用 useSyncExternalStore 保证：SSR 返回 null、客户端挂载后返回稳定访客身份，
 * 既不触发 setState-in-effect，也不产生水合不一致。
 */
export function useGuestUser(): { id: string; name: null; email: null } | null {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
}

