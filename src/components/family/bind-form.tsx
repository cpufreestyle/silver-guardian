"use client";

import { useState } from "react";
import { bindElderByCode } from "@/lib/api";
import { toast } from "sonner";

/** 家属端：输入老人的绑定码完成绑定。 */
export function BindForm({ onBound }: { onBound: () => void }) {
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (code.trim().length < 4) {
      toast("请输入完整的绑定码");
      return;
    }
    setBusy(true);
    try {
      const res = await bindElderByCode(code.trim(), label.trim() || undefined, phone.trim() || undefined);
      if (res.ok) {
        toast.success("绑定成功，开始守护 💛");
        setCode("");
        setLabel("");
        setPhone("");
        onBound();
      } else {
        toast.error(res.error);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sg-panel p-4 space-y-3">
      <div>
        <p className="font-heading text-xl text-[#FBEAD2]">绑定长辈</p>
        <p className="text-[rgba(251,234,210,0.6)] text-sm mt-1">
          输入长辈在「守护」页显示的绑定码，即可实时接收求救与情绪预警
        </p>
      </div>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="6 位绑定码，如 AB3K9M"
        maxLength={12}
        className="w-full h-14 px-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] placeholder-[rgba(251,234,210,0.4)] text-xl text-center tracking-[0.2em] outline-none focus:border-[rgba(232,48,42,0.6)]"
      />
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="我的称呼（可选，如 女儿）"
        maxLength={20}
        className="w-full h-12 px-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] placeholder-[rgba(251,234,210,0.4)] text-base outline-none"
      />
      <input
        type="tel"
        inputMode="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="我的电话（可选，长辈可一键拨打我）"
        maxLength={20}
        className="w-full h-12 px-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] placeholder-[rgba(251,234,210,0.4)] text-base outline-none"
      />
      <button
        onClick={submit}
        disabled={busy}
        className="w-full h-14 rounded-2xl bg-[#E8302A] text-white text-xl font-bold disabled:opacity-40"
      >
        {busy ? "绑定中..." : "确认绑定"}
      </button>
    </div>
  );
}
