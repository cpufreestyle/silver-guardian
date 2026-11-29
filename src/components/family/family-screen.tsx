"use client";

import { useCallback, useEffect, useState } from "react";
import {
  fetchGuardianElders,
  fetchGuardianAlerts,
  fetchGuardianDashboard,
  fetchGuardianWeeklyReport,
  type GuardianElder,
  type GuardianAlertItem,
  type DashboardEntry,
  type ElderWeeklyReport,
} from "@/lib/api";
import { BindForm } from "./bind-form";
import { AlertFeed } from "./alert-feed";
import { ElderDashboard } from "./elder-dashboard";
import { WeeklyReport } from "./weekly-report";
import { PushToggle } from "@/components/guardian/push-toggle";

interface Props {
  user: { name?: string | null };
}

export function FamilyScreen(_props: Props) {
  const [elders, setElders] = useState<GuardianElder[]>([]);
  const [alerts, setAlerts] = useState<GuardianAlertItem[]>([]);
  const [dashboard, setDashboard] = useState<DashboardEntry[]>([]);
  const [reports, setReports] = useState<ElderWeeklyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [e, a, d, r] = await Promise.all([
        fetchGuardianElders(),
        fetchGuardianAlerts(),
        fetchGuardianDashboard(),
        fetchGuardianWeeklyReport(),
      ]);
      setElders(e);
      setAlerts(a);
      setDashboard(d);
      setReports(r);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const [refreshing, setRefreshing] = useState(false);
  const retry = useCallback(async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  }, [loadAll]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [e, a, d, r] = await Promise.all([
          fetchGuardianElders(),
          fetchGuardianAlerts(),
          fetchGuardianDashboard(),
          fetchGuardianWeeklyReport(),
        ]);
        if (!active) return;
        setElders(e);
        setAlerts(a);
        setDashboard(d);
        setReports(r);
        setLoadError(false);
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    // 轮询：每 20 秒刷新一次告警，跑通实时闭环
    const id = setInterval(() => {
      fetchGuardianAlerts().then(setAlerts).catch(() => {});
    }, 20000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const hasBinding = elders.length > 0;

  return (
    <div className="px-4 py-4 space-y-4 pb-6">
      <h2 className="font-heading text-2xl text-[#FBEAD2]">家属守护</h2>

      {loading ? (
        <div className="h-32 flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#E8302A] border-t-transparent animate-spin" />
        </div>
      ) : (
        <>
          {loadError && (
            <div className="sg-panel p-4 border border-[rgba(232,48,42,0.4)]">
              <p className="text-[#FBEAD2] text-base font-medium">
                ⚠️ 数据加载失败
              </p>
              <p className="text-[rgba(251,234,210,0.6)] text-sm mt-1">
                请检查网络后重试；已显示的数据可能不是最新。
              </p>
              <button
                onClick={retry}
                disabled={refreshing}
                className="mt-3 h-11 px-5 rounded-2xl bg-[#E8302A] text-white text-base font-bold active:opacity-80 disabled:opacity-50"
              >
                {refreshing ? "重试中…" : "重新加载"}
              </button>
            </div>
          )}

          {/* 绑定表单：始终可用，可继续绑定更多长辈 */}
          <BindForm onBound={loadAll} />

          {hasBinding ? (
            <>
              <AlertFeed alerts={alerts} onRefresh={loadAll} />
              <ElderCallList elders={elders} />
              <WeeklyReport reports={reports} />
              <ElderDashboard entries={dashboard} />
              <div className="sg-panel p-4">
                <PushToggle hint="开启后，长辈求救或情绪预警时手机会收到系统通知" />
              </div>
            </>
          ) : loadError ? null : (
            <div className="sg-panel p-6 text-center">
              <div className="text-5xl mb-3">🤝</div>
              <p className="text-[#FBEAD2] text-lg font-medium">还没有绑定长辈</p>
              <p className="text-[rgba(251,234,210,0.6)] text-base mt-1">
                输入长辈的绑定码，即可开始守护
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** 家属端：一键拨打已留电话的长辈。 */
function ElderCallList({ elders }: { elders: GuardianElder[] }) {
  const callable = elders.filter((e) => e.elderPhone);
  if (callable.length === 0) return null;
  return (
    <div className="sg-panel p-4 space-y-3">
      <p className="font-heading text-xl text-[#FBEAD2]">📞 一键拨打长辈</p>
      <div className="space-y-2">
        {callable.map((e) => (
          <a
            key={e.elderUserId}
            href={`tel:${e.elderPhone}`}
            className="flex items-center gap-3 h-16 px-4 rounded-2xl bg-[#E8302A] text-white active:opacity-80"
          >
            <span className="text-2xl">📱</span>
            <span className="text-xl font-bold flex-1">
              拨打 {e.elderName || "长辈"}
              {e.label && <span className="text-white/70 text-base ml-1">（{e.label}）</span>}
            </span>
            <span className="text-white/70 text-base">{e.elderPhone}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
