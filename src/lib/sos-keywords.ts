/**
 * 语音求救关键词检测。
 * 老人说出这些词时，首页语音入口会自动进入 SOS 求救流程（可取消倒计时后发送）。
 */

// 归一化：去掉标点/空格，便于匹配（含中文标点）
function normalize(text: string): string {
  return text.replace(/[\s\p{P}]/gu, "").toLowerCase();
}

// 高置信度求救关键词（命中即视为求救）
const SOS_KEYWORDS: string[] = [
  "救命",
  "求救",
  "快来人",
  "来人啊",
  "快来",
  "来人",
  "不舒服",
  "难受",
  "很难受",
  "我摔倒了",
  "摔倒了",
  "摔倒",
  "跌倒",
  "站不起来",
  "喘不上气",
  "喘不过气",
  "透不过气",
  "胸口疼",
  "胸口痛",
  "心脏难受",
  "心口疼",
  "头很晕",
  "晕倒",
  "要晕了",
  "叫救护车",
  "打120",
  "一二零",
  "急救",
  "帮帮我",
  "受不了了",
];

/** 判断一段识别文本是否包含求救意图。 */
export function detectSosIntent(text: string): boolean {
  if (!text) return false;
  const n = normalize(text);
  return SOS_KEYWORDS.some((k) => n.includes(normalize(k)));
}
