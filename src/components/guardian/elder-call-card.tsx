"use client";

import { useEffect, useState } from "react";
import { request } from "@/lib/api/request";
import { toast } from "sonner";

interface Contact {
  label: string | null;
  phone: string | null;
}

/** 老人端：一键拨打已绑定家属 + 设置本人电话（供家属回拨）。 */
export function ElderCallCard() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await request("/api/guardian/contacts");
        if (active && res.ok) setContacts(await res.json());
      } catch { /* ignore */ }
    })();
    return () => { active = false; };
  }, []);

  async function savePhone() {
    if (!phone.trim()) { toast.error("请填写电话"); return; }
    setSaving(true);
    try {
      const res = await request("/api/guardian/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      if (res.ok) { toast.success("电话已保存，家属可一键回拨"); setEditing(false); }
    } finally { setSaving(false); }
  }

  const callable = contacts.filter((c) => c.phone);

  return (
    <div className="sg-panel p-4 space-y-3">
      <p className="font-heading text-xl text-[#FBEAD2]">📞 一键联系家人</p>

      {callable.length > 0 ? (
        <div className="space-y-2">
          {callable.map((c, i) => (
            <a
              key={i}
              href={`tel:${c.phone}`}
              className="flex items-center gap-3 h-16 px-4 rounded-2xl bg-[#E8302A] text-white active:opacity-80"
            >
              <span className="text-2xl">📱</span>
              <span className="text-xl font-bold flex-1">拨打 {c.label || "家属"}</span>
              <span className="text-white/70 text-base">{c.phone}</span>
            </a>
          ))}
        </div>
      ) : (
        <p className="text-[rgba(251,234,210,0.5)] text-sm">
          家属绑定时可留下电话，这里就能一键拨打了。
        </p>
      )}

      <div className="pt-2 border-t border-[rgba(251,234,210,0.12)]">
        {editing ? (
          <div className="flex gap-2">
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="我的电话，供家属回拨"
              className="flex-1 h-12 px-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] placeholder-[rgba(251,234,210,0.4)] text-base outline-none"
            />
            <button
              onClick={savePhone}
              disabled={saving}
              className="h-12 px-5 rounded-2xl bg-[#E8302A] text-white text-base font-bold disabled:opacity-40"
            >
              保存
            </button>
          </div>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="text-[#E8954A] text-sm font-medium"
          >
            + 设置我的电话（供家属回拨）
          </button>
        )}
      </div>
    </div>
  );
}
