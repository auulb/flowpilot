export type Dept =
  | "外贸业务"
  | "跨境运营"
  | "采购"
  | "设计"
  | "行政人事"
  | "财务";

export const DEPTS: Dept[] = [
  "外贸业务",
  "跨境运营",
  "采购",
  "设计",
  "行政人事",
  "财务",
];

export type TaskStatus = "pending" | "piloting" | "live" | "dropped";

export type SolutionTrack =
  | "大模型+Prompt"
  | "智能体工作流"
  | "RPA"
  | "知识库 RAG"
  | "代码/脚本"
  | "低代码表格";

export interface ProcessTask {
  id: string;
  name: string;
  dept: Dept;
  owner: string;
  /** 每月执行次数 */
  freq: number;
  /** 单次耗时（分钟） */
  minutes: number;
  /** 出错率 0-1 */
  errorRate: number;
  /** 标准化程度 0-1（1 = 规则明确、可完全标准化） */
  standard: number;
  /** 依赖的系统/工具 */
  tools: string[];
  painPoints: string;
  status: TaskStatus;
  createdAt: string;
}

export interface SolutionStep {
  title: string;
  detail: string;
  /** 预估人日 */
  days: number;
}

export interface Solution {
  id: string;
  taskId: string;
  taskName: string;
  dept: Dept;
  track: SolutionTrack;
  alternatives: { track: SolutionTrack; reason: string }[];
  goal: string;
  baseline: string;
  steps: SolutionStep[];
  monthlySaveHours: number;
  accuracyTarget: number;
  risks: { risk: string; fix: string }[];
  stack: string[];
  status: "draft" | "piloting" | "live";
  createdAt: string;
}

export type NodeType = "trigger" | "extract" | "ai" | "transform" | "output";

export interface FlowNode {
  id: string;
  type: NodeType;
  label: string;
  detail: string;
}

export interface FlowRun {
  id: string;
  at: string;
  status: "success" | "failed";
  seconds: number;
  savedMinutes: number;
  summary: string;
  output: string;
}

export interface Workflow {
  id: string;
  name: string;
  scenario: string;
  dept: Dept;
  nodes: FlowNode[];
  enabled: boolean;
  /** 每月运行次数 */
  monthlyRuns: number;
  /** 单次人工耗时（分钟） */
  manualMinutes: number;
  lastRunAt?: string;
  runs: FlowRun[];
}

export interface KbChunk {
  id: string;
  text: string;
}

export interface KbDoc {
  id: string;
  title: string;
  dept: Dept;
  tags: string[];
  chunks: KbChunk[];
  updatedAt: string;
  /** 命中次数，用于"知识库健康度" */
  hits: number;
}

export interface TrainingItem {
  id: string;
  title: string;
  dept: Dept;
  audience: string;
  sop: string[];
  status: "未开始" | "进行中" | "已完成";
  /** 目标覆盖人数 */
  targetPeople: number;
  /** 已认可使用人数 */
  adoptedPeople: number;
  quizPassRate: number;
}

export interface Retro {
  id: string;
  project: string;
  dept: Dept;
  period: string;
  beforeHours: number;
  afterHours: number;
  accuracyBefore: number;
  accuracyAfter: number;
  summary: string;
  reusable: string[];
  createdAt: string;
}

export interface OrgSettings {
  company: string;
  /** 人均月有效工时 */
  monthlyWorkHours: number;
  /** 综合人力成本（元/小时） */
  hourlyCost: number;
  /** 大模型 token 单价（元/千 token），用于成本核算 */
  tokenPricePerK: number;
}

export interface Database {
  meta: { schemaVersion: number; updatedAt: string };
  org: OrgSettings;
  tasks: ProcessTask[];
  solutions: Solution[];
  workflows: Workflow[];
  docs: KbDoc[];
  trainings: TrainingItem[];
  retros: Retro[];
}
