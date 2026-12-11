"use client";

import { useMemo, useState } from "react";
import { useDB, mutate } from "@/lib/store";
import type { Workflow, Dept, FlowNode } from "@/lib/types";
import { DEPTS } from "@/lib/types";
import { DEPT_COLOR, uid } from "@/lib/scoring";
import { fmtNum, relTime, fmtDateTime } from "@/lib/format";
import { Card, Badge, Modal, Field, Empty, CopyButton, Segmented } from "@/components/ui";
import { Markdown } from "@/components/Markdown";
import { Icon } from "@/components/Icon";

const NODE_STYLE: Record<
  FlowNode["type"],
  { label: string; color: string; bg: string }
> = {
  trigger: { label: "触发", color: "#0284c7", bg: "#e8f4fe" },
  extract: { label: "抽取", color: "#0d9488", bg: "#e7f8f1" },
  ai: { label: "AI", color: "#4f46e5", bg: "#eef0ff" },
  transform: { label: "处理", color: "#b45309", bg: "#fef3e2" },
  output: { label: "输出", color: "#7c3aed", bg: "#f2ecfe" },
};

const TEMPLATES: { key: string; name: string; scenario: string; dept: Dept; nodes: FlowNode[] }[] = [
  {
    key: "email",
    name: "询盘回复助手",
    scenario: "邮件进来 → 识别意图 → 查产品库 → 生成草稿 → 推送审阅",
    dept: "外贸业务",
    nodes: [
      { id: "n1", type: "trigger", label: "新邮件", detail: "监听带 inquiry 关键字的邮件" },
      { id: "n2", type: "extract", label: "提取字段", detail: "客户、国家、产品、数量、目标价" },
      { id: "n3", type: "ai", label: "意图分类 + 草稿", detail: "引用产品知识库生成双草稿" },
      { id: "n4", type: "transform", label: "合规校验", detail: "拦截认证承诺与低于底价" },
      { id: "n5", type: "output", label: "推送审阅", detail: "企业微信卡片 + 邮件草稿箱" },
    ],
  },
  {
    key: "minutes",
    name: "会议纪要助手",
    scenario: "转写文本 → 切分议题 → 抽行动项 → 生成纪要 → 同步群",
    dept: "行政人事",
    nodes: [
      { id: "n1", type: "trigger", label: "粘贴转写", detail: "ASR 文本或手工记录" },
      { id: "n2", type: "extract", label: "切分议题", detail: "按话题切换切段" },
      { id: "n3", type: "ai", label: "抽决议与行动项", detail: "识别负责人与截止日" },
      { id: "n4", type: "transform", label: "排期", detail: "按截止日排序并标冲突" },
      { id: "n5", type: "output", label: "纪要 + 待办", detail: "Markdown 可复制到群" },
    ],
  },
  {
    key: "data",
    name: "数据同步与日报",
    scenario: "定时 → 拉取多源数据 → 清洗对齐 → 生成日报 → 推送",
    dept: "跨境运营",
    nodes: [
      { id: "n1", type: "trigger", label: "每日定时", detail: "Cron 08:30" },
      { id: "n2", type: "extract", label: "拉取数据", detail: "平台后台 + ERP 导出" },
      { id: "n3", type: "transform", label: "清洗对齐", detail: "统一口径与日期维度" },
      { id: "n4", type: "ai", label: "异常归因", detail: "输出一句话判断与建议" },
      { id: "n5", type: "output", label: "推送日报", detail: "企业微信机器人" },
    ],
  },
];

export default function WorkflowsPage() {
  const db = useDB();
  const [activeId, setActiveId] = useState<string | null>(db.workflows[0]?.id ?? null);
  const active = db.workflows.find((w) => w.id === activeId) || db.workflows[0];

  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<{
    open: boolean;
    text: string;
    mode?: string;
    seconds?: number;
  }>({ open: false, text: "" });
  const [newOpen, setNewOpen] = useState(false);
  const [tpl, setTpl] = useState(TEMPLATES[0].key);
  const [form, setForm] = useState({ name: "", runs: "20", minutes: "30" });
  const [expandRun, setExpandRun] = useState<string | null>(null);

  const totals = useMemo(() => {
    const activeFlows = db.workflows.filter((w) => w.enabled);
    const runs = activeFlows.reduce((s, w) => s + w.monthlyRuns, 0);
    const saved = activeFlows.reduce(
      (s, w) => s + (w.monthlyRuns * w.manualMinutes * 0.76) / 60,
      0
    );
    const allRuns = db.workflows.flatMap((w) => w.runs);
    const success = allRuns.filter((r) => r.status === "success").length;
    return {
      count: activeFlows.length,
      runs,
      saved: Math.round(saved * 10) / 10,
      rate: allRuns.length ? success / allRuns.length : 1,
      totalRuns: allRuns.length,
    };
  }, [db.workflows]);

  async function runFlow(w: Workflow) {
    setRunning(true);
    const seconds = 8 + Math.floor(Math.random() * 9);
    const payload = {
      name: w.name,
      scenario: w.scenario,
      manualMinutes: w.manualMinutes,
      nodes: w.nodes.map((n) => ({ type: n.type, label: n.label, detail: n.detail })),
      seconds,
    };
    let text = "";
    let mode = "";
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "workflow", payload }),
      });
      const data = await res.json();
      text = data.text;
      mode = data.mode;
    } catch {
      text = "运行请求失败，请检查网络后重试。";
    }

    const savedMinutes = Math.max(0, Math.round(w.manualMinutes - seconds / 60));
    mutate((d) => {
      const target = d.workflows.find((x) => x.id === w.id);
      if (!target) return;
      target.lastRunAt = new Date().toISOString();
      target.runs.unshift({
        id: uid("r"),
        at: new Date().toISOString(),
        status: "success",
        seconds,
        savedMinutes,
        summary: `按「${w.nodes.length} 节点」链路完成本次运行，释放 ${savedMinutes} 分钟人工耗时。`,
        output: text,
      });
    });
    setRunning(false);
    setRunResult({ open: true, text, mode, seconds });
  }

  function toggle(w: Workflow) {
    mutate((d) => {
      const t = d.workflows.find((x) => x.id === w.id);
      if (t) t.enabled = !t.enabled;
    });
  }

  function create() {
    const t = TEMPLATES.find((x) => x.key === tpl)!;
    mutate((d) => {
      d.workflows.unshift({
        id: uid("w"),
        name: form.name.trim() || t.name,
        scenario: t.scenario,
        dept: t.dept,
        nodes: t.nodes.map((n) => ({ ...n, id: uid("n") })),
        enabled: true,
        monthlyRuns: Math.max(1, Number(form.runs) || 20),
        manualMinutes: Math.max(1, Number(form.minutes) || 30),
        runs: [],
      });
    });
    setNewOpen(false);
    setForm({ name: "", runs: "20", minutes: "30" });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card className="p-4">
          <div className="label">在跑工作流</div>
          <div className="num mt-1.5 flex items-baseline gap-1 text-[22px] font-semibold leading-none">
            {totals.count}
            <span className="text-[11px] font-normal text-muted">
              / {db.workflows.length}
            </span>
          </div>
          <div className="sub mt-1.5">自动化链路覆盖 5 类场景</div>
        </Card>
        <Card className="p-4">
          <div className="label">月度运行次数</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">{totals.runs}</div>
          <div className="sub mt-1.5">平均每工作日 {Math.round(totals.runs / 22)} 次</div>
        </Card>
        <Card className="p-4">
          <div className="label">月度释放工时</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none text-[#0d9488]">
            {fmtNum(totals.saved, 1)}
            <span className="ml-1 text-[11px] font-normal text-muted">小时</span>
          </div>
          <div className="sub mt-1.5">按 76% 自动化率折算</div>
        </Card>
        <Card className="p-4">
          <div className="label">运行成功率</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">
            {Math.round(totals.rate * 100)}%
          </div>
          <div className="sub mt-1.5">近 {totals.totalRuns} 次运行记录</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-4">
          <button className="btn-ghost w-full justify-center" onClick={() => setNewOpen(true)}>
            <Icon name="plus" size={14} />
            从模板新建工作流
          </button>
          {db.workflows.map((w) => {
            const isActive = active?.id === w.id;
            return (
              <button
                key={w.id}
                onClick={() => setActiveId(w.id)}
                className={`w-full rounded-xl2 border p-3.5 text-left transition-all ${
                  isActive
                    ? "border-[#c7ccff] bg-white shadow-card"
                    : "border-line bg-white/70 hover:border-[#dcdfef] hover:bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          w.enabled ? "bg-[#0d9488]" : "bg-[#c9ced9]"
                        }`}
                      />
                      <span className="truncate text-[12.8px] font-medium">{w.name}</span>
                    </div>
                    <div className="mt-1 overflow-hidden text-ellipsis whitespace-nowrap text-[10.5px] text-[#8b93a7]">
                      {w.scenario}
                    </div>
                  </div>
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      toggle(w);
                    }}
                    className={`relative mt-1 h-[18px] w-[32px] shrink-0 rounded-full transition-colors ${
                      w.enabled ? "bg-[#4f46e5]" : "bg-[#dfe3ec]"
                    }`}
                  >
                    <span
                      className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-all ${
                        w.enabled ? "left-[16px]" : "left-[2px]"
                      }`}
                    />
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-[10.5px] text-muted">
                  <span
                    className="inline-flex items-center gap-1"
                    style={{ color: DEPT_COLOR[w.dept] }}
                  >
                    {w.dept}
                  </span>
                  <span className="text-[#d3d7e4]">·</span>
                  <span>{w.monthlyRuns} 次/月</span>
                  <span className="ml-auto">{relTime(w.lastRunAt)}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-3.5 lg:col-span-8">
          {active ? (
            <>
              <Card className="card-pad">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-semibold tracking-tight">{active.name}</span>
                      <Badge tone={active.enabled ? "ok" : "neutral"} dot>
                        {active.enabled ? "运行中" : "已停用"}
                      </Badge>
                    </div>
                    <div className="sub mt-1 max-w-[520px]">{active.scenario}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      className="btn-primary"
                      onClick={() => runFlow(active)}
                      disabled={running}
                    >
                      {running ? (
                        <>
                          <span className="h-3 w-3 rounded-full border-2 border-white/40 border-t-white pulse-soft" />
                          运行中…
                        </>
                      ) : (
                        <>
                          <Icon name="play" size={13} />
                          立即运行一次
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* 链路 */}
                <div className="mt-4 rounded-lg border border-line bg-[#fbfcff] p-3.5">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[11.5px] font-medium text-[#4b5563]">执行链路</span>
                    <span className="text-[10.5px] text-muted">
                      {active.nodes.length} 个节点 · 单次人工耗时 {active.manualMinutes} 分钟
                    </span>
                  </div>
                  <div className="relative space-y-2 pl-6">
                    <div className="absolute bottom-3 left-[9px] top-3 w-px bg-[#e2e6f2]" />
                    {active.nodes.map((n, i) => {
                      const st = NODE_STYLE[n.type];
                      return (
                        <div key={n.id} className="relative">
                          <span
                            className="absolute -left-6 top-2.5 grid h-[19px] w-[19px] place-items-center rounded-md text-[9px] font-semibold"
                            style={{ background: st.bg, color: st.color }}
                          >
                            {i + 1}
                          </span>
                          <div className="rounded-lg border border-line bg-white px-3 py-2">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="rounded px-1.5 py-px text-[9.5px] font-medium"
                                style={{ background: st.bg, color: st.color }}
                              >
                                {st.label}
                              </span>
                              <span className="text-[12px] font-medium">{n.label}</span>
                            </div>
                            <div className="mt-0.5 text-[11px] leading-relaxed text-[#7a8299]">
                              {n.detail}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { k: "月度运行", v: `${active.monthlyRuns} 次` },
                    { k: "单次人工", v: `${active.manualMinutes} 分钟` },
                    {
                      k: "月度释放",
                      v: `${fmtNum((active.monthlyRuns * active.manualMinutes * 0.76) / 60, 1)} h`,
                    },
                    { k: "上次运行", v: relTime(active.lastRunAt) },
                  ].map((x) => (
                    <div key={x.k} className="rounded-lg border border-line px-2.5 py-2">
                      <div className="text-[10px] text-muted">{x.k}</div>
                      <div className="num mt-0.5 text-[12.5px] font-semibold">{x.v}</div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card>
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                  <div className="text-[13px] font-medium">运行记录</div>
                  <span className="text-[11px] text-muted">最近 {active.runs.length} 次</span>
                </div>
                {active.runs.length === 0 ? (
                  <Empty icon="play" title="还没有运行记录" desc="点「立即运行一次」看看链路能产出什么" />
                ) : (
                  <div className="divide-y divide-[#f1f3f8]">
                    {active.runs.map((r) => (
                      <div key={r.id} className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={r.status === "success" ? "ok" : "danger"} dot>
                            {r.status === "success" ? "成功" : "失败"}
                          </Badge>
                          <span className="num text-[11.5px] text-[#4b5563]">
                            {r.seconds}s
                          </span>
                          <span className="text-[11px] text-[#d3d7e4]">·</span>
                          <span className="num text-[11.5px] text-[#0d9488]">
                            -{r.savedMinutes} 分钟
                          </span>
                          <span className="ml-auto text-[10.5px] text-[#9aa1b4]">
                            {fmtDateTime(r.at)}
                          </span>
                          <button
                            className="text-[11px] font-medium text-[#4f46e5] hover:underline"
                            onClick={() => setExpandRun(expandRun === r.id ? null : r.id)}
                          >
                            {expandRun === r.id ? "收起" : "查看产出"}
                          </button>
                        </div>
                        <div className="mt-1 text-[11.5px] leading-relaxed text-[#5b6478]">
                          {r.summary}
                        </div>
                        {expandRun === r.id && (
                          <div className="fade-up mt-2 rounded-lg border border-line bg-[#fbfcff] p-3">
                            <Markdown text={r.output} />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          ) : (
            <Card>
              <Empty icon="flow" title="还没有工作流" desc="从模板新建一条，先跑通一条链路比设计十条更值" />
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={runResult.open}
        onClose={() => setRunResult({ ...runResult, open: false })}
        title="本次运行产出"
        desc="生成内容为草稿，需责任人确认后才可对外使用"
        width={720}
        footer={
          <>
            <Badge tone={runResult.mode === "online" ? "ok" : "warn"}>
              {runResult.mode === "online" ? "在线模型生成" : "内置规则引擎生成"}
            </Badge>
            <span className="num text-[11px] text-muted">耗时 {runResult.seconds}s</span>
            <div className="flex-1" />
            <CopyButton text={runResult.text} label="复制产出" />
            <button
              className="btn-primary"
              onClick={() => setRunResult({ ...runResult, open: false })}
            >
              完成
            </button>
          </>
        }
      >
        <div className="max-h-[60vh] overflow-y-auto pr-1">
          <Markdown text={runResult.text} />
        </div>
      </Modal>

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="从模板新建工作流"
        desc="先用模板跑通，再按本部门的实际情况改节点"
        width={560}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setNewOpen(false)}>
              取消
            </button>
            <button className="btn-primary" onClick={create}>
              创建工作流
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="选择场景模板">
            <Segmented
              value={tpl}
              onChange={(v) => setTpl(v)}
              options={TEMPLATES.map((t) => ({ value: t.key, label: t.name }))}
            />
          </Field>
          <div className="rounded-lg border border-line bg-[#fbfcff] p-3">
            <div className="text-[11px] text-muted">链路预览</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {TEMPLATES.find((t) => t.key === tpl)!.nodes.map((n, i, arr) => (
                <span key={n.id} className="flex items-center gap-1.5">
                  <span className="rounded-md bg-white px-1.5 py-1 text-[10.5px] text-[#4b5563] border border-line">
                    {n.label}
                  </span>
                  {i < arr.length - 1 && <Icon name="chevron" size={11} className="text-[#c9ced9]" />}
                </span>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="工作流名称">
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={TEMPLATES.find((t) => t.key === tpl)!.name}
              />
            </Field>
            <Field label="所属部门">
              <input className="input" value={TEMPLATES.find((t) => t.key === tpl)!.dept} disabled />
            </Field>
            <Field label="每月运行次数">
              <input
                type="number"
                className="input"
                value={form.runs}
                onChange={(e) => setForm({ ...form, runs: e.target.value })}
              />
            </Field>
            <Field label="单次人工耗时（分钟）">
              <input
                type="number"
                className="input"
                value={form.minutes}
                onChange={(e) => setForm({ ...form, minutes: e.target.value })}
              />
            </Field>
          </div>
          <div className="text-[11px] text-[#8b93a7]">
            提示：部门下拉保留为模板默认值，实际可按需扩展为组织架构选择。
          </div>
        </div>
      </Modal>
    </div>
  );
}
