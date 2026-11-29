"use client";

import { EmberCanvas } from "./ember-canvas";
import { SosButton } from "./sos-button";
import { TopBar } from "./top-bar";
import { StatusCard } from "./status-card";
import { HomeVoiceCard } from "./home-voice-card";
import { ElderBindCard } from "@/components/guardian/elder-bind-card";
import { ElderCallCard } from "@/components/guardian/elder-call-card";
import { FontScaleControl } from "@/components/app-shell/font-scale-control";

interface Props {
  user: { name?: string | null; email?: string | null };
}

export function GuardScreen({ user }: Props) {
  const displayName = user.name || user.email?.split("@")[0] || "朋友";

  return (
    <div className="relative flex flex-col min-h-[calc(100dvh-120px)]">
      <EmberCanvas />
      <TopBar displayName={displayName} />

      <div className="flex-1 flex flex-col items-center justify-center px-6 gap-6 py-8">
        {/* Breathing glow aura */}
        <div
          className="absolute w-[min(88vw,430px)] aspect-square rounded-full pointer-events-none"
          style={{
            background:
              "radial-gradient(circle, rgba(232,48,42,0.34) 0%, rgba(232,48,42,0.16) 30%, rgba(232,48,42,0.02) 62%, transparent 75%)",
            filter: "blur(12px)",
            animation: "sg-breathe 4.8s ease-in-out infinite",
          }}
          aria-hidden
        />

        <h1
          className="font-heading text-4xl md:text-5xl text-[#FBEAD2] font-medium text-center z-10"
          style={{ textShadow: "0 2px 26px rgba(0,0,0,0.42)" }}
        >
          夜间守护中
        </h1>

        <SosButton />
      </div>

      {/* Recent status */}
      <div className="px-4 pb-4 space-y-3 z-10">
        <StatusCard />
        <HomeVoiceCard />
        <ElderCallCard />
        <ElderBindCard />
        <FontScaleControl />
      </div>
    </div>
  );
}
