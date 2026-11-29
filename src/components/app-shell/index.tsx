"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslation } from "react-i18next";
import { useEazo } from "@eazo/sdk/react";
import { GuardScreen } from "@/components/guard/guard-screen";
import { ChatScreen } from "@/components/chat/chat-screen";
import { HealthScreen } from "@/components/health/health-screen";
import { DiaryScreen } from "@/components/diary/diary-screen";
import { FamilyScreen } from "@/components/family/family-screen";
import { useGuestUser } from "@/lib/guest";
import { LocaleControl } from "./locale-control";

type Tab = "guard" | "chat" | "health" | "diary" | "family";

// 屏幕使用的最小用户结构（真实用户或匿名访客都满足）。
type ShellUser = { id: string; name?: string | null; email?: string | null };

const TABS: { id: Tab; icon: string }[] = [
  { id: "guard", icon: "🛡️" },
  { id: "chat", icon: "🎙️" },
  { id: "health", icon: "💊" },
  { id: "diary", icon: "📓" },
  { id: "family", icon: "👨‍👩‍👧" },
];

const BG_URL =
  "https://cdn.eazo.ai/user-contents/design-variant-images/e7b34acd45654746bf9d0f4da1b74d80.png";

/** 固定满屏背景图（next/image fill，保留原 .sg-bg-img 的滤镜/覆盖效果）。 */
function BgImage() {
  return (
    <div className="sg-bg-img" aria-hidden>
      <Image src={BG_URL} alt="" fill priority sizes="100vw" style={{ objectFit: "cover" }} />
    </div>
  );
}

export function SilverGuardianApp() {
  const authUser = useEazo((s) => s.auth.user);
  const loading = useEazo((s) => s.auth.loading);
  const [activeTab, setActiveTab] = useState<Tab>("guard");
  const { t } = useTranslation();

  // 匿名访客身份：无真实登录时使用本地访客身份（SSR 首帧为 null，客户端挂载后就绪）。
  const guest = useGuestUser();
  const user: ShellUser | null = authUser ?? guest;

  // 会话仍在探测、且访客身份尚未就绪时，短暂显示加载态。
  if (loading && !user) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#2A1508]">
        <div className="w-10 h-10 rounded-full border-2 border-[#E8302A] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user) {
    // 访客身份挂载前的极短过渡（首帧）。
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#2A1508]">
        <div className="w-10 h-10 rounded-full border-2 border-[#E8302A] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh bg-[#2A1508] overflow-hidden">
      {/* Background */}
      <BgImage />
      <div className="sg-scrim" aria-hidden />
      <div className="sg-grain" aria-hidden />

      {/* Main content */}
      <div
        className="relative z-10 flex flex-col"
        style={{
          paddingTop: "max(56px, env(safe-area-inset-top, 0px))",
          paddingBottom: "max(34px, env(safe-area-inset-bottom, 0px))",
          minHeight: "100dvh",
        }}
      >
        {/* Language control, floats top-right */}
        <div className="absolute top-2 right-4 z-20" style={{ top: "calc(max(56px, env(safe-area-inset-top, 0px)) - 4px)" }}>
          <LocaleControl />
        </div>

        <div className="flex-1 overflow-y-auto">
          {activeTab === "guard"  && <GuardScreen user={user} />}
          {activeTab === "chat"   && <ChatScreen user={user} />}
          {activeTab === "health" && <HealthScreen user={user} />}
          {activeTab === "diary"  && <DiaryScreen user={user} />}
          {activeTab === "family" && <FamilyScreen user={user} />}
        </div>

        {/* Tab Bar */}
        <div className="shrink-0 px-4 pb-2 pt-1">
          <nav className="sg-tab-bar" aria-label={t("app.tabs.guard")}>
            {TABS.map((tab) => (
              <button
                key={tab.id}
                className={`sg-tab-item${activeTab === tab.id ? " active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
                aria-current={activeTab === tab.id ? "page" : undefined}
              >
                <span className="sg-tab-icon">{tab.icon}</span>
                <span className="text-sm">{t(`app.tabs.${tab.id}`)}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
