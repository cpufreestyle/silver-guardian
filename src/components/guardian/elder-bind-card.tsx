"use client";

import { useEffect, useState } from "react";
import { fetchElderLink, type ElderLinkInfo } from "@/lib/api";
import { toast } from "sonner";
import { PushToggle } from "./push-toggle";

/** 老人端：显示我的家属绑定码 + 已绑定家属 + 推送开关。 */
export function ElderBindCard() {
  const [info, setInfo] = useState<ElderLinkInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await fetchElderLink();
        if (active) setInfo(data);
      } catch {
        /* ignore */
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  function copyCode() {
    if (!info?.pendingCode) return;
    navigator.clipboard?.writeText(info.pendingCode).then(
      () => toast.success("绑定码已复制"),
      () => toast("请手动记下绑定码")
    );
  }

  return (
    <div className="sg-panel p-4 space-y-4">
      <div>
        <p className="font-heading text-xl text-[#FBEAD2]">家人守护绑定</p>
        <p className="text-[rgba(251,234,210,0.6)] text-sm mt-1">
          把下面的绑定码告诉子女，他们在「家属」页输入即可实时守护您
        </p>
      </div>

      {loading ? (
        <div className="h-16 flex items-center justify-center">
          <div className="w-6 h-6 rounded-full border-2 border-[#E8302A] border-t-transparent animate-spin" />
        </div>
      ) : (
        <>
          <button
            onClick={copyCode}
            className="w-full rounded-2xl bg-[rgba(232,48,42,0.15)] border-2 border-[rgba(232,48,42,0.4)] py-4 flex flex-col items-center gap-1"
          >
            <span className="text-[rgba(251,234,210,0.6)] text-sm">我的绑定码（点击复制）</span>
            <span className="text-[#FBEAD2] text-4xl font-bold tracking-[0.3em] font-heading">
              {info?.pendingCode ?? "——"}
            </span>
          </button>

          <div>
            <p className="text-[rgba(251,234,210,0.6)] text-sm mb-2">
              已绑定家属（{info?.guardians.length ?? 0}）
            </p>
            {info && info.guardians.length > 0 ? (
              <div className="space-y-2">
                {info.guardians.map((g) => (
                  <div
                    key={g.guardianUserId}
                    className="flex items-center gap-2 py-2 px-3 rounded-xl bg-[rgba(251,234,210,0.06)]"
                  >
                    <span className="text-xl">👨‍👩‍👧</span>
                    <span className="text-[#FBEAD2] text-base">{g.label || "家属"}</span>
                    <span className="ml-auto text-green-300 text-xs">守护中</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[rgba(251,234,210,0.4)] text-base py-3 text-center">
                还没有家属绑定，快把绑定码发给家人吧
              </p>
            )}
          </div>

          <div className="pt-2 border-t border-[rgba(251,234,210,0.12)]">
            <PushToggle hint="家属收到通知也需在其手机开启推送" />
          </div>
        </>
      )}
    </div>
  );
}
