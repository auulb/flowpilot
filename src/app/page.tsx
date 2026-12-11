"use client";

import Link from "next/link";
import { useDB } from "@/lib/store";
import { computeMetrics, topPending } from "@/lib/metrics";
import { priorityScore, DEPT_COLOR, monthlyHours } from "@/lib/scoring";
import { fmtNum, fmtPct, fmtDate } from "@/lib/format";
import { Card, Stat, SectionHead, Badge, Progress, Ring } from "@/components/ui";
import { TrendChart } from "@/components/charts";
import { Icon } from "@/components/Icon";

export default function DashboardPage() {
  const db = useDB();
  const m = computeMetrics(db);
  const pending = topPending(db, 5);
  const maxDeptHours = Math.max(...m.byDept.map((d) => d.hours), 1);

  const health = [
    {
      label: "自动化覆盖率",
      value: m.coverage,
      hint: "已释放工时 / 全部可盘点工时",
      color: "#4f46e5",
    },
    {
      label: "培训采纳率",
      value: m.adoption,
      hint: "已实际使用人数 / 覆盖目标人数",
      color: "#0d9488",
    },
    {
      label: "上线后准确率",
      value: m.accuracy,
      hint: "取最近复盘项目的平均水平",
      color: "#0ea5e9",
    },
    {
      label: "方案落地率",
      value:
        db.solutions.length > 0 ? m.liveSolutions / db.solutions.length : 0,
      hint: "已上线方案 / 全部方案",
      color: "#f59e0b",
    },
  ];

  return (
    <div className="space-y-4">
      {/* 概览条 */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat
          label="本月释放工时"
          value={fmtNum(m.savedHours, 1)}
          unit="小时"
          icon="clock"
          delta={{ v: "较上月 +18%", up: true }}
          sub={`≈ ¥${fmtNum(m.savedMoney)} 人力成本`}
          spark={m.trend.map((t) => t.value)}
        />
        <Stat
          label="自动化覆盖率"
          value={fmtPct(m.coverage, 0)}
          icon="target"
          tone="ok"
          sub={`${fmtNum(m.totalMonthlyHours, 1)} 小时待优化总量`}
        />
        <Stat
          label="已上线 / 试点中"
          value={`${m.liveSolutions} / ${m.piloting}`}
          icon="layers"
          tone="sky"
          sub={`${m.activeFlows} 条工作流在跑`}
        />
        <Stat
          label="待处理环节"
          value={m.pendingTasks}
          unit="个"
          icon="funnel"
          tone="warn"
          sub="按优先级评分排序处理"
        />
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* 趋势 */}
        <Card className="card-pad lg:col-span-8">
          <SectionHead
            title="累计释放工时"
            desc="按已上线方案与工作流的月度节省推演（演示数据，正式版接运行日志）"
            icon="repeat"
            right={<Badge tone="brand">近 6 个月</Badge>}
          />
          <TrendChart data={m.trend} />
          <div className="mt-1 flex items-center justify-between text-[10.5px] text-[#9aa1b4]">
            <span>单位：小时 / 月</span>
            <span>
              当前 <b className="num text-[#4338ca]">{fmtNum(m.savedHours, 1)}</b> 小时，较起点 +
              {fmtNum(
                m.savedHours - (m.trend[0]?.value ?? 0),
                1
              )}{" "}
              小时
            </span>
          </div>
        </Card>

        {/* 健康度 */}
        <Card className="card-pad lg:col-span-4">
          <SectionHead title="落地健康度" icon="target" />
          <div className="mt-4 space-y-3.5">
            {health.map((h) => (
              <div key={h.label}>
                <div className="mb-1.5 flex items-baseline justify-between">
                  <span className="text-[12.5px] text-[#374151]">{h.label}</span>
                  <span className="num text-[12.5px] font-semibold">{fmtPct(h.value, 0)}</span>
                </div>
                <Progress value={h.value} tone={h.color} />
                <div className="mt-1 text-[10.5px] text-[#9aa1b4]">{h.hint}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* 部门工时漏斗 */}
        <Card className="card-pad lg:col-span-5">
          <SectionHead
            title="部门工时分布"
            desc="每月人工投入（小时），越靠上越值得先做"
            icon="funnel"
            right={
              <Link href="/discovery" className="btn-ghost h-7 px-2.5 text-[11.5px]">
                去盘点
                <Icon name="chevron" size={12} />
              </Link>
            }
          />
          <div className="mt-4 space-y-3">
            {m.byDept.map((d) => (
              <div key={d.dept}>
                <div className="mb-1 flex items-baseline justify-between">
                  <span className="flex items-center gap-1.5 text-[12.5px]">
                    <span
                      className="h-2 w-2 rounded-[2px]"
                      style={{ background: DEPT_COLOR[d.dept] }}
                    />
                    {d.dept}
                    <span className="text-[10.5px] text-[#9aa1b4]">{d.count} 项</span>
                  </span>
                  <span className="num text-[12px] font-medium">
                    {fmtNum(d.hours, 1)}
                    <span className="ml-0.5 text-[10px] text-muted">h</span>
                  </span>
                </div>
                <div className="relative h-[7px] w-full overflow-hidden rounded-full bg-[#f1f2f8]">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${(d.hours / maxDeptHours) * 100}%`,
                      background: DEPT_COLOR[d.dept],
                      opacity: 0.28,
                    }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${(d.saved / maxDeptHours) * 100}%`,
                      background: DEPT_COLOR[d.dept],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3 border-t border-line pt-2.5 text-[10.5px] text-[#9aa1b4]">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-sm bg-[#4f46e5] opacity-30" /> 待优化
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-sm bg-[#4f46e5]" /> 已自动化
            </span>
          </div>
        </Card>

        {/* 待办 */}
        <Card className="lg:col-span-7">
          <div className="card-pad pb-3">
            <SectionHead
              title="下一步优先处理"
              desc="按「月耗时 × 标准化程度 × 出错风险」排序的评分结果"
              icon="bolt"
              right={
                <Link href="/discovery" className="btn-soft h-7 px-2.5 text-[11.5px]">
                  全部 {db.tasks.length} 项
                </Link>
              }
            />
          </div>
          <div className="divide-y divide-[#f1f3f8]">
            {pending.map((t) => {
              const score = priorityScore(t);
              return (
                <div key={t.id} className="row-hover flex items-center gap-3 px-5 py-2.5">
                  <Ring value={score} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium">{t.name}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ background: DEPT_COLOR[t.dept] }}
                      />
                      {t.dept} · {t.owner} · {fmtNum(monthlyHours(t), 1)} h/月
                    </div>
                  </div>
                  <div className="hidden w-[104px] shrink-0 text-right sm:block">
                    <div className="text-[10.5px] text-muted">出错率 {fmtPct(t.errorRate, 0)}</div>
                    <div className="text-[10.5px] text-muted">
                      标准化 {fmtPct(t.standard, 0)}
                    </div>
                  </div>
                  <Link
                    href="/solutions"
                    className="btn-ghost h-7 shrink-0 px-2 text-[11.5px]"
                  >
                    方案
                    <Icon name="chevron" size={11} />
                  </Link>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* 最近复盘 */}
      <Card className="card-pad">
        <SectionHead
          title="最近复盘"
          desc="把一次成功的做法固化成可复制的方法，是下一阶段提速的关键"
          icon="repeat"
          right={
            <Link href="/retro" className="btn-ghost h-7 px-2.5 text-[11.5px]">
              查看全部
            </Link>
          }
        />
        <div className="mt-3.5 grid gap-3 sm:grid-cols-3">
          {db.retros.slice(0, 3).map((r) => {
            const drop = r.beforeHours > 0 ? 1 - r.afterHours / r.beforeHours : 0;
            return (
              <div
                key={r.id}
                className="rounded-lg border border-line bg-[#fbfcff] p-3.5 transition-colors hover:border-[#d9ddf0]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[12.5px] font-medium leading-snug">{r.project}</div>
                  <Badge tone="ok" dot>
                    工时 -{Math.round(drop * 100)}%
                  </Badge>
                </div>
                <div className="mt-1 text-[10.5px] text-[#9aa1b4]">
                  {r.dept} · {r.period}
                </div>
                <div className="mt-2.5 flex items-baseline gap-1.5">
                  <span className="num text-[15px] font-semibold">{r.afterHours}</span>
                  <span className="text-[10.5px] text-muted">h / 月</span>
                  <span className="num ml-1 text-[11px] text-[#9aa1b4] line-through">
                    {r.beforeHours}
                  </span>
                  <span className="ml-auto text-[10.5px] text-muted">
                    准确率 {fmtPct(r.accuracyBefore, 0)}→{fmtPct(r.accuracyAfter, 0)}
                  </span>
                </div>
                <div className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-[#5b6478]">
                  {r.summary}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="pb-2 text-center text-[10.5px] text-[#a6adbd]">
        FlowPilot · 数据保存在浏览器本地（localStorage），刷新不丢、换设备不同步 · 最后更新{" "}
        {fmtDate(db.meta.updatedAt)}
      </div>
    </div>
  );
}
