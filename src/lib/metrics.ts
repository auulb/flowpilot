import type { Database, Dept } from "./types";
import { monthlyHours, priorityScore } from "./scoring";
import { DEPTS } from "./types";

export interface Metrics {
  totalMonthlyHours: number;
  savedHours: number;
  coverage: number;
  savedMoney: number;
  liveSolutions: number;
  piloting: number;
  activeFlows: number;
  pendingTasks: number;
  adoption: number;
  accuracy: number;
  byDept: { dept: Dept; hours: number; saved: number; count: number }[];
  trend: { label: string; value: number }[];
}

export function computeMetrics(db: Database): Metrics {
  const totalMonthlyHours = db.tasks.reduce((s, t) => s + monthlyHours(t), 0);

  const savedBySolution = db.solutions
    .filter((s) => s.status === "live")
    .reduce((s, x) => s + x.monthlySaveHours, 0);

  // 工作流的节省 = 月运行次数 × 单次人工耗时 × 自动化率(0.76) / 60
  const flowHours = db.workflows
    .filter((w) => w.enabled)
    .reduce((s, w) => s + (w.monthlyRuns * w.manualMinutes * 0.76) / 60, 0);

  const savedHours = Math.round((savedBySolution + flowHours) * 10) / 10;

  const coverage = totalMonthlyHours > 0 ? Math.min(0.95, savedHours / totalMonthlyHours) : 0;

  const byDept = DEPTS.map((dept) => {
    const list = db.tasks.filter((t) => t.dept === dept);
    const hours = list.reduce((s, t) => s + monthlyHours(t), 0);
    const saved = db.solutions
      .filter((s) => s.dept === dept && s.status === "live")
      .reduce((s, x) => s + x.monthlySaveHours, 0);
    return { dept, hours: Math.round(hours * 10) / 10, saved: Math.round(saved * 10) / 10, count: list.length };
  }).sort((a, b) => b.hours - a.hours);

  const adopted = db.trainings.reduce((s, t) => s + t.adoptedPeople, 0);
  const target = db.trainings.reduce((s, t) => s + t.targetPeople, 0);
  const adoption = target ? adopted / target : 0;

  const accuracy = db.retros.length
    ? db.retros.reduce((s, r) => s + r.accuracyAfter, 0) / db.retros.length
    : 0;

  // 累计释放工时：按上线节奏推演的 6 个月斜坡（演示用，正式版应接真实运行日志）
  const ramp = [0.18, 0.34, 0.52, 0.68, 0.86, 1];
  const now = new Date();
  const trend = ramp.map((r, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return {
      label: `${d.getMonth() + 1}月`,
      value: Math.round(savedHours * r),
    };
  });

  return {
    totalMonthlyHours: Math.round(totalMonthlyHours * 10) / 10,
    savedHours,
    coverage,
    savedMoney: Math.round(savedHours * db.org.hourlyCost),
    liveSolutions: db.solutions.filter((s) => s.status === "live").length,
    piloting: db.solutions.filter((s) => s.status === "piloting").length + db.tasks.filter((t) => t.status === "piloting").length,
    activeFlows: db.workflows.filter((w) => w.enabled).length,
    pendingTasks: db.tasks.filter((t) => t.status === "pending").length,
    adoption,
    accuracy,
    byDept,
    trend,
  };
}

export function topPending(db: Database, n = 4) {
  return [...db.tasks]
    .filter((t) => t.status === "pending" || t.status === "piloting")
    .sort((a, b) => priorityScore(b) - priorityScore(a))
    .slice(0, n);
}
