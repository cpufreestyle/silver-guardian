// 统一按中国时区（Asia/Shanghai, UTC+8）计算「日期」。
// 关键：服务端在 Vercel 上运行于 UTC，若直接用 new Date() 取本地日期，
// 凌晨 0–8 点会算成前一天，导致老人「今天已吃」被记到昨天、周报格子错位。
// 因此打卡写入、近 7 天窗口、客户端渲染统一走这里，确保口径一致。

const CN_TZ = "Asia/Shanghai";

// 传入一个 Date（时间戳），返回其在中国时区下的 YYYY-MM-DD。
export function cnDateStr(d: Date = new Date()): string {
  // en-CA 直接产出 YYYY-MM-DD 格式
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

// 中国时区下的「今天」YYYY-MM-DD。
export function cnToday(): string {
  return cnDateStr(new Date());
}

// 最近 7 天日期（旧→新，含今天），全部按中国时区。
export function cnLast7Days(): string[] {
  const out: string[] = [];
  const now = Date.now();
  for (let i = 6; i >= 0; i--) {
    out.push(cnDateStr(new Date(now - i * 86_400_000)));
  }
  return out;
}

// 某个 YYYY-MM-DD 对应的星期几（0=周日…6=周六），按中国时区。
export function cnWeekday(dateStr: string): number {
  // 用中午 12:00 UTC 反推，避免跨时区取到相邻日
  const wd = new Intl.DateTimeFormat("en-US", {
    timeZone: CN_TZ,
    weekday: "short",
  }).format(new Date(`${dateStr}T04:00:00Z`)); // 12:00 CST
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[wd] ?? 0;
}
