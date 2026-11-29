"use client";

import { auth } from "@eazo/sdk";
import { getResolvedLocale } from "@/i18n";
import { appAIRequest } from "@/lib/api/app-ai-request";
import { getGuestId } from "@/lib/guest";

/**
 * Drop-in replacement for `fetch` that automatically injects `x-eazo-session`
 * and owns the common App AI unavailable toast for authenticated API calls.
 * The SDK resolves the current session header from either the host bridge
 * (Eazo Mobile) or localStorage (web).
 *
 * 同时注入 x-eazo-guest（本地访客 ID），实现「打开即用、无需登录」：
 * 无真实登录会话时，服务端会用该访客 ID 作为 userId。
 */
export async function request(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const sessionHeader = await auth.getSessionHeader();
  const headers = new Headers(init.headers);
  if (sessionHeader) headers.set("x-eazo-session", sessionHeader);
  const guestId = getGuestId();
  if (guestId) headers.set("x-eazo-guest", guestId);
  headers.set("x-app-locale", getResolvedLocale());

  return appAIRequest(input, {
    ...init,
    headers,
  });
}
