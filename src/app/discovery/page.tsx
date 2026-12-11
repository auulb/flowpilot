"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useDB, mutate } from "@/lib/store";
import { DEPTS, type Dept, type ProcessTask, type TaskStatus } from "@/lib/types";
import {
  priorityScore,
  monthlyHours,
  recommendTrack,
  expectedSaveHours,
  DEPT_COLOR,
  uid,
} from "@/lib/scoring";
import { fmtNum, fmtPct } from "@/lib/format";
import { Card, Badge, Modal, Field, Segmented, Empty, Ring } from "@/components/ui";
import { Icon } from "@/components/Icon";

const STATUS_LABEL: Record<TaskStatus, { label: string; tone: "neutral" | "warn" | "ok" | "danger" }> = {
  pending: { label: "待处理", tone: "neutral" },
  piloting: { label: "试点中", tone: "warn" },
  live: { label: "已上线", tone: "ok" },
  dropped: { label: "搁置", tone: "danger" },
};

type FormState = {
  name: string;
  dept: Dept;
  owner: string;
  freq: string;
  minutes: string;
  errorRate: string;
  standard: string;
  tools: string;
  painPoints: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  dept: "外贸业务",
  owner: "",
  freq: "20",
  minutes: "30",
  errorRate: "15",
  standard: "60",
  tools: "",
  painPoints: "",
};

function toForm(t: ProcessTask): FormState {
  return {
    name: t.name,
    dept: t.dept,
    owner: t.owner,
    freq: String(t.freq),
    minutes: String(t.minutes),
    errorRate: String(Math.round(t.errorRate * 100)),
    standard: String(Math.round(t.standard * 100)),
    tools: t.tools.join("、"),
    painPoints: t.painPoints,
  };
}

export default function DiscoveryPage() {
  const db = useDB();
  const router = useRouter();
  const [dept, setDept] = useState<Dept | "all">("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"score" | "hours">("score");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProcessTask | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [toast, setToast] = useState<string | null>(null);

  const list = useMemo(() => {
    let r = db.tasks.filter(
      (t) =>
        (dept === "all" || t.dept === dept) &&
        (!q ||
          t.name.includes(q) ||
          t.owner.includes(q) ||
          t.painPoints.includes(q) ||
          t.tools.join("").includes(q))
    );
    r = [...r].sort((a, b) =>
      sort === "score" ? priorityScore(b) - priorityScore(a) : monthlyHours(b) - monthlyHours(a)
    );
    return r;
  }, [db.tasks, dept, q, sort]);

  const totalHours = db.tasks.reduce((s, t) => s + monthlyHours(t), 0);
  const autoableHours = db.tasks.reduce(
    (s, t) => s + expectedSaveHours(t),
    0
  );

  const preview = useMemo(() => {
    const t: ProcessTask = {
      id: "preview",
      name: form.name || "未命名环节",
      dept: form.dept,
      owner: form.owner,
      freq: Number(form.freq) || 0,
      minutes: Number(form.minutes) || 0,
      errorRate: (Number(form.errorRate) || 0) / 100,
      standard: (Number(form.standard) || 0) / 100,
      tools: form.tools.split(/[、,，]/).map((s) => s.trim()).filter(Boolean),
      painPoints: form.painPoints,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    return {
      hours: monthlyHours(t),
      score: priorityScore(t),
      save: expectedSaveHours(t),
      rec: recommendTrack(t),
    };
  }, [form]);

  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setOpen(true);
  }

  function openEdit(t: ProcessTask) {
    setEditing(t);
    setForm(toForm(t));
    setOpen(true);
  }

  function save() {
    if (!form.name.trim()) {
      setToast("请先填写环节名称");
      return;
    }
    const patch = {
      name: form.name.trim(),
      dept: form.dept,
      owner: form.owner.trim() || "待指定",
      freq: Math.max(0, Number(form.freq) || 0),
      minutes: Math.max(0, Number(form.minutes) || 0),
      errorRate: Math.min(100, Math.max(0, Number(form.errorRate) || 0)) / 100,
      standard: Math.min(100, Math.max(0, Number(form.standard) || 0)) / 100,
      tools: form.tools.split(/[、,，]/).map((s) => s.trim()).filter(Boolean),
      painPoints: form.painPoints.trim(),
    };
    if (editing) {
      mutate((d) => {
        const i = d.tasks.findIndex((x) => x.id === editing.id);
        if (i >= 0) d.tasks[i] = { ...d.tasks[i], ...patch };
      });
      setToast("已更新该环节");
    } else {
      mutate((d) => {
        d.tasks.push({
          id: uid("t"),
          ...patch,
          status: "pending",
          createdAt: new Date().toISOString(),
        });
      });
      setToast("已登记新环节，建议接着生成方案");
    }
    setOpen(false);
  }

  function makeSolution(t: ProcessTask) {
    const rec = recommendTrack(t);
    const exists = db.solutions.find((s) => s.taskId === t.id);
    if (exists) {
      setToast(`「${t.name}」已有方案，正在跳转…`);
      router.push("/solutions");
      return;
    }
    mutate((d) => {
      d.solutions.unshift({
        id: uid("s"),
        taskId: t.id,
        taskName: t.name,
        dept: t.dept,
        track: rec.track,
        alternatives: rec.alternatives,
        goal: `${t.name}：单次耗时下降 60% 以上，错误率控制在 5% 以内`,
        baseline: `当前每月 ${fmtNum(monthlyHours(t), 1)} 小时，单次 ${t.minutes} 分钟，出错率 ${fmtPct(
          t.errorRate,
          0
        )}`,
        steps: [
          {
            title: "需求固化",
            detail: "把当前做法写成 5 步以内的流程，标出输入、输出和判断点",
            days: 1,
          },
          {
            title: "最小可跑",
            detail: `先用 ${rec.track} 覆盖最耗时的一步，其余环节人工兜住`,
            days: 2,
          },
          {
            title: "口径校准",
            detail: "取 20-30 条真实样本对比人工结果，错误归因到数据/规则/模型",
            days: 1.5,
          },
          {
            title: "灰度试用",
            detail: "2-3 人试用两周，只出草稿，记录修改率作为上线闸门",
            days: 1,
          },
        ],
        monthlySaveHours: expectedSaveHours(t),
        accuracyTarget: 0.9,
        risks: [
          {
            risk: "模型编造内容",
            fix: "强制只引用知识库字段，缺失即输出「需人工确认」",
          },
          { risk: "同事不用", fix: "先做草稿模式，节省时间算进个人日报" },
        ],
        stack: [rec.track],
        status: "draft",
        createdAt: new Date().toISOString(),
      });
      const task = d.tasks.find((x) => x.id === t.id);
      if (task && task.status === "pending") task.status = "piloting";
    });
    setToast("方案草案已生成，去「AI 方案库」查看");
    setTimeout(() => router.push("/solutions"), 500);
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fade-up flex items-center gap-2 rounded-lg border border-[#dfe3ff] bg-[#f4f5ff] px-3.5 py-2.5 text-[12.5px] text-[#4338ca]">
          <Icon name="check" size={14} />
          {toast}
          <button className="ml-auto text-[11px] text-[#7a8299]" onClick={() => setToast(null)}>
            关闭
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card className="p-4">
          <div className="label">已盘点环节</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">
            {db.tasks.length}
            <span className="ml-1 text-[11px] font-normal text-muted">个</span>
          </div>
          <div className="sub mt-1.5">覆盖 {new Set(db.tasks.map((t) => t.dept)).size} 个部门</div>
        </Card>
        <Card className="p-4">
          <div className="label">月度人工总投入</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">
            {fmtNum(totalHours, 0)}
            <span className="ml-1 text-[11px] font-normal text-muted">小时</span>
          </div>
          <div className="sub mt-1.5">≈ {Math.round(totalHours / 176)} 人月</div>
        </Card>
        <Card className="p-4">
          <div className="label">可自动化释放</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none text-[#0d9488]">
            {fmtNum(autoableHours, 0)}
            <span className="ml-1 text-[11px] font-normal text-muted">小时</span>
          </div>
          <div className="sub mt-1.5">
            占比 {fmtPct(autoableHours / (totalHours || 1), 0)} · 按 72% 自动化率折算
          </div>
        </Card>
        <Card className="p-4">
          <div className="label">待出方案</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">
            {db.tasks.filter((t) => !db.solutions.some((s) => s.taskId === t.id)).length}
            <span className="ml-1 text-[11px] font-normal text-muted">个</span>
          </div>
          <div className="sub mt-1.5">已覆盖 {db.solutions.length} 个环节</div>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-4 py-3">
          <div className="flex h-8 w-full items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 sm:w-auto">
            <Icon name="search" size={13} className="text-[#8b93a7]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索环节 / 负责人 / 工具"
              className="w-full bg-transparent text-[12.5px] outline-none placeholder:text-[#9aa1b4] sm:w-[168px]"
            />
          </div>
          <div className="max-w-full overflow-x-auto pb-0.5">
            <Segmented
              value={dept}
              onChange={(v) => setDept(v)}
              options={[
                { value: "all" as const, label: "全部" },
                ...DEPTS.map((d) => ({ value: d, label: d })),
              ]}
              size="sm"
            />
          </div>
          <div className="flex w-full items-center gap-2 pt-0.5 sm:ml-auto sm:w-auto sm:pt-0">
            <Segmented
              value={sort}
              onChange={(v) => setSort(v)}
              options={[
                { value: "score" as const, label: "按优先级" },
                { value: "hours" as const, label: "按月工时" },
              ]}
              size="sm"
            />
            <button
              className="btn-primary ml-auto h-8 shrink-0 px-3 text-[12.5px] sm:ml-0"
              onClick={openNew}
            >
              <Icon name="plus" size={13} />
              登记新环节
            </button>
          </div>
        </div>

        {list.length === 0 ? (
          <Empty
            icon="funnel"
            title="没有匹配的环节"
            desc="换个关键词，或把新发现的重复劳动登记进来"
            action={
              <button className="btn-primary" onClick={openNew}>
                登记新环节
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-2.5 font-medium">环节</th>
                  <th className="px-3 py-2.5 font-medium">部门 / 负责人</th>
                  <th className="px-3 py-2.5 text-right font-medium">频次</th>
                  <th className="px-3 py-2.5 text-right font-medium">单次</th>
                  <th className="px-3 py-2.5 text-right font-medium">月工时</th>
                  <th className="px-3 py-2.5 text-right font-medium">出错率</th>
                  <th className="px-3 py-2.5 text-right font-medium">标准化</th>
                  <th className="px-3 py-2.5 text-center font-medium">优先级</th>
                  <th className="px-3 py-2.5 font-medium">状态</th>
                  <th className="px-4 py-2.5 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f3f8]">
                {list.map((t) => {
                  const has = db.solutions.some((s) => s.taskId === t.id);
                  return (
                    <tr key={t.id} className="row-hover">
                      <td className="max-w-[260px] px-4 py-3">
                        <div className="truncate text-[12.8px] font-medium">{t.name}</div>
                        <div className="mt-0.5 line-clamp-1 text-[10.5px] text-[#9aa1b4]">
                          {t.tools.length ? t.tools.join(" · ") : "无系统依赖"}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5 text-[12px]">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ background: DEPT_COLOR[t.dept] }}
                          />
                          {t.dept}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-[#9aa1b4]">{t.owner}</div>
                      </td>
                      <td className="num px-3 py-3 text-right text-[12px] text-[#4b5563]">
                        {t.freq}/月
                      </td>
                      <td className="num px-3 py-3 text-right text-[12px] text-[#4b5563]">
                        {t.minutes} 分
                      </td>
                      <td className="num px-3 py-3 text-right text-[12.5px] font-semibold">
                        {fmtNum(monthlyHours(t), 0)}
                        <span className="ml-0.5 text-[10px] font-normal text-muted">h</span>
                      </td>
                      <td className="num px-3 py-3 text-right text-[12px]">
                        <span className={t.errorRate >= 0.25 ? "text-[#dc2626]" : "text-[#4b5563]"}>
                          {fmtPct(t.errorRate, 0)}
                        </span>
                      </td>
                      <td className="num px-3 py-3 text-right text-[12px] text-[#4b5563]">
                        {fmtPct(t.standard, 0)}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Ring value={priorityScore(t)} size={38} />
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={STATUS_LABEL[t.status].tone} dot>
                          {STATUS_LABEL[t.status].label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {has ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#e7f8f1] px-1.5 py-1 text-[10.5px] font-medium text-[#0d9488]">
                              <Icon name="check" size={11} />
                              已有方案
                            </span>
                          ) : (
                            <button
                              className="inline-flex items-center gap-1 rounded-md border border-[#dfe3ff] bg-[#f4f5ff] px-2 py-1 text-[10.5px] font-medium text-[#4f46e5] hover:bg-[#eceeff]"
                              onClick={() => makeSolution(t)}
                            >
                              <Icon name="spark" size={11} />
                              生成方案
                            </button>
                          )}
                          <button
                            className="grid h-6 w-6 place-items-center rounded-md text-[#8b93a7] hover:bg-[#f3f4f9] hover:text-ink"
                            onClick={() => openEdit(t)}
                            aria-label="编辑"
                          >
                            <Icon name="edit" size={13} />
                          </button>
                          <button
                            className="grid h-6 w-6 place-items-center rounded-md text-[#8b93a7] hover:bg-[#feecec] hover:text-[#dc2626]"
                            onClick={() => {
                              if (confirm(`确认删除「${t.name}」？相关方案不会被自动删除。`)) {
                                mutate((d) => {
                                  d.tasks = d.tasks.filter((x) => x.id !== t.id);
                                });
                              }
                            }}
                            aria-label="删除"
                          >
                            <Icon name="trash" size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "编辑环节" : "登记新环节"}
        desc="要素填得越具体，评分和工具选型越准。频次与耗时建议按真实记录填，不要凭感觉。"
        width={720}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)}>
              取消
            </button>
            <button className="btn-primary" onClick={save}>
              {editing ? "保存修改" : "登记并评估"}
            </button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="环节名称" className="sm:col-span-2">
            <input
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="例如：客户询盘邮件首轮回复"
            />
          </Field>
          <Field label="所属部门">
            <select
              className="input"
              value={form.dept}
              onChange={(e) => setForm({ ...form, dept: e.target.value as Dept })}
            >
              {DEPTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <Field label="负责人">
            <input
              className="input"
              value={form.owner}
              onChange={(e) => setForm({ ...form, owner: e.target.value })}
              placeholder="姓名"
            />
          </Field>
          <Field label="每月执行次数">
            <input
              type="number"
              className="input"
              value={form.freq}
              onChange={(e) => setForm({ ...form, freq: e.target.value })}
            />
          </Field>
          <Field label="单次耗时（分钟）">
            <input
              type="number"
              className="input"
              value={form.minutes}
              onChange={(e) => setForm({ ...form, minutes: e.target.value })}
            />
          </Field>
          <Field label="出错率（%）" hint="返工、漏项、必须重做的比例">
            <input
              type="number"
              className="input"
              value={form.errorRate}
              onChange={(e) => setForm({ ...form, errorRate: e.target.value })}
            />
          </Field>
          <Field label="标准化程度（%）" hint="规则越明确、判断越少，比例越高">
            <input
              type="number"
              className="input"
              value={form.standard}
              onChange={(e) => setForm({ ...form, standard: e.target.value })}
            />
          </Field>
          <Field label="依赖的系统 / 工具" className="sm:col-span-2">
            <input
              className="input"
              value={form.tools}
              onChange={(e) => setForm({ ...form, tools: e.target.value })}
              placeholder="用顿号分隔，例如：ERP、企业邮箱、Excel"
            />
          </Field>
          <Field label="痛点描述" className="sm:col-span-2" hint="写清楚「为什么慢、为什么错」，这是方案生成的输入">
            <textarea
              className="textarea"
              rows={3}
              value={form.painPoints}
              onChange={(e) => setForm({ ...form, painPoints: e.target.value })}
              placeholder="例如：每个询盘都要人工判断客户类型和报价区间，英文表达不统一，旺季一天 30 封，回复慢导致丢单。"
            />
          </Field>
        </div>

        <div className="mt-3.5 rounded-lg border border-[#e6e9f5] bg-[#fafbff] p-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-[11.5px] font-medium text-[#4338ca]">
            <Icon name="spark" size={12} />
            实时评估（边填边算）
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <div className="text-[10.5px] text-muted">月工时</div>
              <div className="num text-[15px] font-semibold">{fmtNum(preview.hours, 1)} h</div>
            </div>
            <div>
              <div className="text-[10.5px] text-muted">优先级评分</div>
              <div className="num text-[15px] font-semibold">{preview.score}/100</div>
            </div>
            <div>
              <div className="text-[10.5px] text-muted">预计每月释放</div>
              <div className="num text-[15px] font-semibold text-[#0d9488]">
                {fmtNum(preview.save, 1)} h
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-muted">推荐路线</div>
              <div className="text-[12.5px] font-medium">{preview.rec.track}</div>
            </div>
          </div>
          <div className="mt-2 border-t border-[#eceefa] pt-2 text-[11px] leading-relaxed text-[#5b6478]">
            {preview.rec.reason}
          </div>
        </div>
      </Modal>
    </div>
  );
}
