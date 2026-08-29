/**
 * 健康数值预警阈值判断（参考常见医学"需就医关注"区间，偏保守）。
 * 仅作提醒，不构成诊断。血压 mmHg，血糖 mmol/L。
 */

export type HealthWarnLevel = "normal" | "warning";

export interface HealthWarning {
  level: HealthWarnLevel;
  message: string; // 面向老人的提醒文案，normal 时为空
}

const NORMAL: HealthWarning = { level: "normal", message: "" };

/**
 * @param type   blood_pressure | blood_sugar | weight
 * @param value1 血压=收缩压；血糖=数值；体重=kg
 * @param value2 血压=舒张压
 */
export function evaluateHealth(
  type: string,
  value1: number,
  value2?: number | null
): HealthWarning {
  if (!Number.isFinite(value1)) return NORMAL;

  if (type === "blood_pressure") {
    const sys = value1;
    const dia = value2 ?? 0;
    if (sys >= 180 || dia >= 110) {
      return { level: "warning", message: "血压偏高，请注意休息，必要时就医。已提醒家属。" };
    }
    if (sys <= 90 || (dia > 0 && dia <= 60)) {
      return { level: "warning", message: "血压偏低，请缓慢起身、多喝水，必要时就医。已提醒家属。" };
    }
    return NORMAL;
  }

  if (type === "blood_sugar") {
    if (value1 >= 16.7) {
      return { level: "warning", message: "血糖偏高，请遵医嘱用药并注意饮食。已提醒家属。" };
    }
    if (value1 <= 3.9) {
      return { level: "warning", message: "血糖偏低，请尽快补充糖分。已提醒家属。" };
    }
    return NORMAL;
  }

  // 体重等其它类型不做单点医学预警
  return NORMAL;
}
