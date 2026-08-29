"use client";

import { useState, useEffect } from "react";

interface Props {
  displayName: string;
}

export function TopBar({ displayName }: Props) {
  const [timeStr, setTimeStr] = useState("");

  useEffect(() => {
    function update() {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false })
      );
    }
    update();
    const id = setInterval(update, 10000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="flex items-center justify-between gap-4 px-5 pt-3 pb-1 z-10 relative">
      <span className="font-heading text-[22px] text-[rgba(251,234,210,0.9)] leading-none">
        {displayName}
      </span>
      <div className="flex items-center gap-2 text-[rgba(251,234,210,0.68)] text-sm">
        <span>{timeStr} · 晴 18°</span>
        <span
          className="w-2 h-2 rounded-full bg-green-400 shrink-0"
          style={{ boxShadow: "0 0 10px rgba(122,224,131,0.8)" }}
        />
        <span>家属在线</span>
      </div>
    </header>
  );
}
