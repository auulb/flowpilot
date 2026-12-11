import type { ProcessTask, SolutionTrack, Dept } from "./types";

/** 每月人工总耗时（小时） */
export function monthlyHours(t: Pick<ProcessTask, "freq" | "minutes">): number {
  return (t.freq * t.minutes) / 60;
}

/**
 * 自动化优先级评分（0-100）
 * 逻辑：月耗时 × 标准化系数 × 出错放大系数，再做对数压缩，避免个别极端值拉满。
 * 这是"先做哪一件"的核心排序依据，面试时可以直接讲这套口径。
 */
export function priorityScore(
  t: Pick<ProcessTask, "freq" | "minutes" | "errorRate" | "standard">
): number {
  const hours = monthlyHours(t);
  const stdFactor = 0.45 + 0.55 * clamp01(t.standard);
  const errBoost = 1 + clamp01(t.errorRate) * 0.9;
  const raw = hours * stdFactor * errBoost;
  return Math.max(1, Math.min(100, Math.round(Math.sqrt(raw) * 13)));
}

export function scoreBreakdown(
  t: Pick<ProcessTask, "freq" | "minutes" | "errorRate" | "standard">
) {
  return {
    hours: round1(monthlyHours(t)),
    stdFactor: round1(0.45 + 0.55 * clamp01(t.standard)),
    errBoost: round1(1 + clamp01(t.errorRate) * 0.9),
  };
}

/** 规则化的工具选型：先用规则算出候选，再由大模型做方案文案 */
export function recommendTrack(t: ProcessTask): {
  track: SolutionTrack;
  alternatives: { track: SolutionTrack; reason: string }[];
  reason: string;
} {
  const text = `${t.name}${t.painPoints}${t.tools.join("")}`.toLowerCase();
  const has = (arr: string[]) => arr.some((k) => text.includes(k));

  const alts: { track: SolutionTrack; reason: string }[] = [];

  const semantic =
    has(["翻译", "邮件", "文案", "listing", "回复", "纪要", "总结", "写", "描述", "评价", "询盘"]);
  const ruleBased = has(["录入", "下载", "导出", "复制", "粘贴", "对账", "表格", "台账", "更新", "截图", "改尺寸", "水印"]);
  const multiSystem = has(["系统", "erp", "crm", "平台", "同步", "抓取", "采集", "爬", "比对", "通知"]);
  const qa = has(["知识", "查询", "问答", "手册", "规范", "条款", "资料", "文档", "找"]);
  const heavyData = has(["数据", "统计", "分析", "报表", "汇总", "清洗", "透视"]);

  let track: SolutionTrack = "大模型+Prompt";
  let reason = "以语言理解和生成为主，通用大模型 + 结构化 Prompt 性价比最高。";

  if (qa) {
    track = "知识库 RAG";
    reason = "答案沉淀在内部文档里，需要先建知识库再用检索增强生成，避免模型编造。";
    if (semantic) alts.push({ track: "大模型+Prompt", reason: "沉淀稳定后可把高频问题做成 Prompt 模板，降低检索成本。" });
  }
  if (multiSystem && (track === "大模型+Prompt" || track === "知识库 RAG")) {
    track = "智能体工作流";
    reason = "跨 2 个以上系统、需要定时触发和条件分支，用 n8n / Coze 编排比单点 Prompt 稳。";
    alts.push({ track: "代码/脚本", reason: "数据量大或需要自定义重试逻辑时，改用 Python 脚本更可控。" });
  }
  if (ruleBased && t.standard >= 0.7) {
    alts.push({ track: "RPA", reason: "界面固定、规则明确，RPA 不依赖系统接口，落地最快。" });
  }
  if (heavyData) {
    alts.push({ track: "低代码表格", reason: "数据量中等时，Excel Power Query / 飞书多维表格即可，无需开发。" });
  }
  if (semantic && track !== "知识库 RAG") {
    alts.push({ track: "智能体工作流", reason: "若要串联多语言渠道（邮件 + 平台消息 + WhatsApp），需要工作流编排。" });
  }

  // 标准化极高 + 纯机械操作 → RPA 优先
  if (ruleBased && t.standard >= 0.85 && t.errorRate >= 0.15) {
    track = "RPA";
    reason = "重复、规则明确且错误率高，RPA 能 1:1 复刻人工操作，验收最快。";
  }

  const uniq: { track: SolutionTrack; reason: string }[] = [];
  for (const a of alts) {
    if (a.track !== track && !uniq.some((u) => u.track === a.track)) uniq.push(a);
  }

  return { track, alternatives: uniq.slice(0, 2), reason };
}

/** 上线后预计节省：保守按自动化率折算 */
export function expectedSaveHours(t: ProcessTask, automationRate = 0.72): number {
  return round1(monthlyHours(t) * automationRate);
}

export function money(hours: number, hourlyCost: number): number {
  return Math.round(hours * hourlyCost);
}

export function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export const DEPT_COLOR: Record<Dept, string> = {
  外贸业务: "#4F46E5",
  跨境运营: "#0EA5E9",
  采购: "#0D9488",
  设计: "#8B5CF6",
  行政人事: "#F59E0B",
  财务: "#EF4444",
};

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}
