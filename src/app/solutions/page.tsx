"use client";

import { useMemo, useState } from "react";
import { useDB, mutate } from "@/lib/store";
import type { Solution } from "@/lib/types";
import { DEPT_COLOR } from "@/lib/scoring";
import { fmtNum, fmtPct } from "@/lib/format";
import { Card, Badge, Segmented, Modal, Empty, CopyButton, KeyVal } from "@/components/ui";
import { Markdown } from "@/components/Markdown";
import { Icon } from "@/components/Icon";

const TRACK_TONE: Record<string, "brand" | "sky" | "ok" | "violet" | "warn" | "neutral"> = {
  "大模型+Prompt": "brand",
  "智能体工作流": "sky",
  RPA: "warn",
  "知识库 RAG": "violet",
  "代码/脚本": "ok",
  "低代码表格": "neutral",
};

const STATUS: Record<Solution["status"], { label: string; tone: "neutral" | "warn" | "ok" }> = {
  draft: { label: "草案", tone: "neutral" },
  piloting: { label: "试点中", tone: "warn" },
  live: { label: "已上线", tone: "ok" },
};

export default function SolutionsPage() {
  const db = useDB();
  const [filter, setFilter] = useState<"all" | Solution["status"]>("all");
  const [activeId, setActiveId] = useState<string | null>(db.solutions[0]?.id ?? null);
  const [gen, setGen] = useState<{ open: boolean; text: string; mode?: string; loading: boolean }>({
    open: false,
    text: "",
    loading: false,
  });

  const list = useMemo(
    () => db.solutions.filter((s) => filter === "all" || s.status === filter),
    [db.solutions, filter]
  );
  const active = db.solutions.find((s) => s.id === activeId) || list[0];

  const totalSave = db.solutions
    .filter((s) => s.status === "live")
    .reduce((a, b) => a + b.monthlySaveHours, 0);

  async function generate(s: Solution) {
    setGen({ open: true, text: "", loading: true });
    const task = db.tasks.find((t) => t.id === s.taskId);
    const payload = {
      taskName: s.taskName,
      dept: s.dept,
      track: s.track,
      goal: s.goal,
      reason: `按「语义理解 / 规则明确 / 是否跨系统 / 是否有沉淀文档」判定：${s.track}`,
      monthlyHours: task ? (task.freq * task.minutes) / 60 : s.monthlySaveHours / 0.72,
      monthlySaveHours: s.monthlySaveHours,
      painPoints: task?.painPoints || s.baseline,
      alternatives: s.alternatives,
    };
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "solution", payload }),
      });
      const data = await res.json();
      setGen({ open: true, text: data.text, mode: data.mode, loading: false });
    } catch {
      setGen({ open: true, text: "生成失败，请检查网络后重试。", loading: false });
    }
  }

  function setStatus(s: Solution, status: Solution["status"]) {
    mutate((d) => {
      const i = d.solutions.findIndex((x) => x.id === s.id);
      if (i >= 0) d.solutions[i].status = status;
      if (status === "live") {
        const t = d.tasks.find((x) => x.id === s.taskId);
        if (t) t.status = "live";
      }
      if (status === "piloting") {
        const t = d.tasks.find((x) => x.id === s.taskId);
        if (t && t.status === "pending") t.status = "piloting";
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card className="p-4">
          <div className="label">方案总数</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">{db.solutions.length}</div>
          <div className="sub mt-1.5">
            覆盖 {new Set(db.solutions.map((s) => s.dept)).size} 个部门
          </div>
        </Card>
        <Card className="p-4">
          <div className="label">已上线</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none text-[#0d9488]">
            {db.solutions.filter((s) => s.status === "live").length}
          </div>
          <div className="sub mt-1.5">
            试点 {db.solutions.filter((s) => s.status === "piloting").length} · 草案{" "}
            {db.solutions.filter((s) => s.status === "draft").length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="label">月度已释放</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">
            {fmtNum(totalSave, 1)}
            <span className="ml-1 text-[11px] font-normal text-muted">小时</span>
          </div>
          <div className="sub mt-1.5">仅统计已上线方案</div>
        </Card>
        <Card className="p-4">
          <div className="label">年化人力成本节省</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">
            ¥{fmtNum(totalSave * 12 * db.org.hourlyCost / 10000, 1)}
            <span className="ml-1 text-[11px] font-normal text-muted">万</span>
          </div>
          <div className="sub mt-1.5">按 ¥{db.org.hourlyCost}/小时 折算</div>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          value={filter}
          onChange={(v) => setFilter(v)}
          options={[
            { value: "all" as const, label: `全部 ${db.solutions.length}` },
            { value: "live" as const, label: "已上线" },
            { value: "piloting" as const, label: "试点中" },
            { value: "draft" as const, label: "草案" },
          ]}
          size="sm"
        />
        <span className="sub w-full sm:ml-auto sm:w-auto">
          点右侧「生成完整方案卡」由模型补全落地细节
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* 列表 */}
        <div className="space-y-2.5 lg:col-span-5">
          {list.length === 0 && (
            <Card>
              <Empty
                icon="layers"
                title="还没有方案"
                desc="去「流程盘点」给一个环节生成方案草案，这里就会出现"
              />
            </Card>
          )}
          {list.map((s) => {
            const isActive = active?.id === s.id;
            return (
              <button
                key={s.id}
                onClick={() => setActiveId(s.id)}
                className={`w-full rounded-xl2 border p-3.5 text-left transition-all ${
                  isActive
                    ? "border-[#c7ccff] bg-white shadow-card"
                    : "border-line bg-white/70 hover:border-[#dcdfef] hover:bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium">{s.taskName}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-[10.5px] text-muted">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: DEPT_COLOR[s.dept] }}
                      />
                      {s.dept}
                    </div>
                  </div>
                  <Badge tone={STATUS[s.status].tone} dot>
                    {STATUS[s.status].label}
                  </Badge>
                </div>
                <div className="mt-2.5 flex items-center gap-1.5">
                  <Badge tone={TRACK_TONE[s.track] || "neutral"}>{s.track}</Badge>
                  <span className="num ml-auto text-[11px] text-[#0d9488]">
                    -{fmtNum(s.monthlySaveHours, 1)} h/月
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* 详情 */}
        <div className="lg:col-span-7">
          {active ? (
            <Card className="fade-up">
              <div className="border-b border-line px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[15px] font-semibold tracking-tight">{active.taskName}</div>
                    <div className="sub mt-1">
                      {active.dept} · {active.track} · 预计每月释放{" "}
                      {fmtNum(active.monthlySaveHours, 1)} 小时
                    </div>
                  </div>
                  <button
                    className="btn-primary shrink-0"
                    onClick={() => generate(active)}
                    disabled={gen.loading}
                  >
                    <Icon name="spark" size={14} />
                    生成完整方案卡
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-muted">状态：</span>
                  <Segmented
                    value={active.status}
                    onChange={(v) => setStatus(active, v)}
                    options={[
                      { value: "draft" as const, label: "草案" },
                      { value: "piloting" as const, label: "试点" },
                      { value: "live" as const, label: "上线" },
                    ]}
                    size="sm"
                  />
                  <span className="sub sm:ml-auto">更新状态会同步「流程盘点」里该环节的状态</span>
                </div>
              </div>

              <div className="space-y-4 px-5 py-4">
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium">
                    <Icon name="target" size={13} className="text-[#4f46e5]" />
                    目标
                  </div>
                  <p className="text-[12.5px] leading-relaxed text-[#374151]">{active.goal}</p>
                </div>

                <div className="rounded-lg border border-[#f0e3cf] bg-[#fdfaf3] p-3">
                  <div className="mb-1 flex items-center gap-1.5 text-[11.5px] font-medium text-[#b45309]">
                    <Icon name="alert" size={12} />
                    现状基线
                  </div>
                  <p className="text-[12px] leading-relaxed text-[#6b5426]">{active.baseline}</p>
                </div>

                {active.alternatives.length > 0 && (
                  <div>
                    <div className="mb-1.5 text-[12px] font-medium">备选路线</div>
                    <div className="space-y-1.5">
                      {active.alternatives.map((a) => (
                        <div
                          key={a.track}
                          className="flex items-start gap-2 rounded-lg border border-line bg-[#fbfcff] px-2.5 py-2"
                        >
                          <Badge tone={TRACK_TONE[a.track] || "neutral"}>{a.track}</Badge>
                          <span className="pt-0.5 text-[11.5px] leading-snug text-[#5b6478]">
                            {a.reason}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-2 text-[12px] font-medium">实施步骤</div>
                  <div className="relative space-y-2.5 pl-5">
                    <div className="absolute bottom-1 left-[7px] top-1 w-px bg-[#e9ebf6]" />
                    {active.steps.map((st, i) => (
                      <div key={i} className="relative">
                        <span className="absolute -left-5 top-1 grid h-3.5 w-3.5 place-items-center rounded-full border-2 border-white bg-[#4f46e5] text-[8px] text-white" />
                        <div className="flex items-baseline gap-2">
                          <span className="text-[12.5px] font-medium">{st.title}</span>
                          <span className="num text-[10.5px] text-muted">{st.days} 人日</span>
                        </div>
                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#5b6478]">
                          {st.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 text-[10.5px] text-muted">
                    合计投入 {fmtNum(active.steps.reduce((a, b) => a + b.days, 0), 1)} 人日 ·
                    约{" "}
                    {fmtNum(
                      (active.steps.reduce((a, b) => a + b.days, 0) * 8) /
                        (active.monthlySaveHours || 1),
                      1
                    )}{" "}
                    个月回本
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-line p-3">
                    <div className="label mb-1.5">收益测算</div>
                    <KeyVal k="月度释放" v={`${fmtNum(active.monthlySaveHours, 1)} 小时`} />
                    <KeyVal
                      k="年化释放"
                      v={`${fmtNum(active.monthlySaveHours * 12, 0)} 小时`}
                    />
                    <KeyVal
                      k="年化折算"
                      v={`¥${fmtNum(active.monthlySaveHours * 12 * db.org.hourlyCost)}`}
                    />
                    <KeyVal k="目标准确率" v={fmtPct(active.accuracyTarget, 0)} />
                  </div>
                  <div className="rounded-lg border border-line p-3">
                    <div className="label mb-1.5">技术栈</div>
                    <div className="flex flex-wrap gap-1.5">
                      {active.stack.map((s) => (
                        <span
                          key={s}
                          className="rounded-md bg-[#f3f4fa] px-1.5 py-1 text-[10.5px] text-[#4b5563]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[12px] font-medium">风险与对策</div>
                  <div className="space-y-1.5">
                    {active.risks.map((r, i) => (
                      <div key={i} className="rounded-lg border border-line p-2.5">
                        <div className="flex items-start gap-1.5 text-[11.5px] font-medium text-[#dc2626]">
                          <Icon name="alert" size={12} className="mt-0.5 shrink-0" />
                          {r.risk}
                        </div>
                        <div className="mt-1 pl-[18px] text-[11.5px] leading-relaxed text-[#5b6478]">
                          对策：{r.fix}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <Card>
              <Empty icon="layers" title="选择一个方案查看详情" />
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={gen.open}
        onClose={() => setGen({ ...gen, open: false })}
        title="完整方案卡"
        desc="含选型依据、落地步骤、验收指标与风险对策，可直接贴进汇报文档"
        width={760}
        footer={
          <>
            <Badge tone={gen.mode === "online" ? "ok" : "warn"}>
              {gen.mode === "online" ? "在线模型生成" : "内置规则引擎生成"}
            </Badge>
            <div className="flex-1" />
            <CopyButton text={gen.text} label="复制全文" />
            <button className="btn-primary" onClick={() => setGen({ ...gen, open: false })}>
              完成
            </button>
          </>
        }
      >
        {gen.loading ? (
          <div className="space-y-2 py-2">
            <div className="h-4 w-1/3 rounded shimmer" />
            <div className="h-3 w-full rounded shimmer" />
            <div className="h-3 w-11/12 rounded shimmer" />
            <div className="h-3 w-4/5 rounded shimmer" />
            <div className="h-24 w-full rounded-lg shimmer" />
          </div>
        ) : (
          <div className="max-h-[62vh] overflow-y-auto pr-1">
            <Markdown text={gen.text} />
          </div>
        )}
      </Modal>
    </div>
  );
}
