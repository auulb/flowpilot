"use client";

import { useState } from "react";
import { useDB, mutate } from "@/lib/store";
import type { Dept, Retro } from "@/lib/types";
import { DEPTS } from "@/lib/types";
import { DEPT_COLOR, uid } from "@/lib/scoring";
import { fmtNum, fmtPct, fmtDate } from "@/lib/format";
import { Card, Badge, Modal, Field, CopyButton, Empty } from "@/components/ui";
import { Markdown } from "@/components/Markdown";
import { Icon } from "@/components/Icon";

export default function RetroPage() {
  const db = useDB();
  const [gen, setGen] = useState<{ open: boolean; text: string; mode?: string; loading: boolean }>({
    open: false,
    text: "",
    loading: false,
  });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    project: "",
    dept: "外贸业务" as Dept,
    period: "",
    beforeHours: "",
    afterHours: "",
    accBefore: "70",
    accAfter: "90",
    summary: "",
  });

  const totalBefore = db.retros.reduce((s, r) => s + r.beforeHours, 0);
  const totalAfter = db.retros.reduce((s, r) => s + r.afterHours, 0);
  const drop = totalBefore ? 1 - totalAfter / totalBefore : 0;
  const annual = (totalBefore - totalAfter) * 12;

  async function generate(r: Retro) {
    setGen({ open: true, text: "", loading: true });
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "retro",
          payload: {
            project: r.project,
            beforeHours: r.beforeHours,
            afterHours: r.afterHours,
            accBefore: r.accuracyBefore,
            accAfter: r.accuracyAfter,
          },
        }),
      });
      const data = await res.json();
      setGen({ open: true, text: data.text, mode: data.mode, loading: false });
    } catch {
      setGen({ open: true, text: "生成失败，请重试。", loading: false });
    }
  }

  function add() {
    if (!form.project.trim()) return;
    const item: Retro = {
      id: uid("rt"),
      project: form.project.trim(),
      dept: form.dept,
      period: form.period.trim() || "本季度",
      beforeHours: Number(form.beforeHours) || 0,
      afterHours: Number(form.afterHours) || 0,
      accuracyBefore: (Number(form.accBefore) || 0) / 100,
      accuracyAfter: (Number(form.accAfter) || 0) / 100,
      summary: form.summary.trim() || "待补充复盘结论。",
      reusable: [],
      createdAt: new Date().toISOString(),
    };
    mutate((d) => {
      d.retros.unshift(item);
    });
    setOpen(false);
    setForm({
      project: "",
      dept: "外贸业务",
      period: "",
      beforeHours: "",
      afterHours: "",
      accBefore: "70",
      accAfter: "90",
      summary: "",
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card className="p-4">
          <div className="label">已复盘项目</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">{db.retros.length}</div>
          <div className="sub mt-1.5">每个项目至少留 1 条可复制方法</div>
        </Card>
        <Card className="p-4">
          <div className="label">月度工时下降</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none text-[#0d9488]">
            {fmtNum(drop * 100, 0)}
            <span className="ml-0.5 text-[13px]">%</span>
          </div>
          <div className="sub mt-1.5">
            {fmtNum(totalBefore, 1)}h → {fmtNum(totalAfter, 1)}h
          </div>
        </Card>
        <Card className="p-4">
          <div className="label">年化释放</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">
            {fmtNum(annual, 0)}
            <span className="ml-1 text-[11px] font-normal text-muted">小时</span>
          </div>
          <div className="sub mt-1.5">≈ {Math.round(annual / (db.org.monthlyWorkHours || 176))} 人年</div>
        </Card>
        <Card className="p-4">
          <div className="label">年化折算成本</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">
            ¥{fmtNum((annual * db.org.hourlyCost) / 10000, 1)}
            <span className="ml-1 text-[11px] font-normal text-muted">万</span>
          </div>
          <div className="sub mt-1.5">按 ¥{db.org.hourlyCost}/小时</div>
        </Card>
      </div>

      <div className="flex items-center gap-2">
        <div className="text-[13px] font-medium">复盘记录</div>
        <button className="btn-primary ml-auto h-8 px-3 text-[12.5px]" onClick={() => setOpen(true)}>
          <Icon name="plus" size={13} />
          新增复盘
        </button>
      </div>

      <div className="space-y-3">
        {db.retros.map((r) => {
          const d = r.beforeHours ? 1 - r.afterHours / r.beforeHours : 0;
          return (
            <Card key={r.id} className="card-pad">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold">{r.project}</span>
                    <span
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px]"
                      style={{
                        background: `${DEPT_COLOR[r.dept]}14`,
                        color: DEPT_COLOR[r.dept],
                      }}
                    >
                      {r.dept}
                    </span>
                  </div>
                  <div className="mt-1 text-[10.5px] text-[#9aa1b4]">
                    {r.period} · 记录于 {fmtDate(r.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="ok">工时 -{Math.round(d * 100)}%</Badge>
                  <button className="btn-soft h-8 px-2.5 text-[12px]" onClick={() => generate(r)}>
                    <Icon name="spark" size={12} />
                    生成复盘摘要
                  </button>
                  <button
                    className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white text-[#8b93a7] hover:bg-[#feecec] hover:text-[#dc2626]"
                    onClick={() => {
                      if (confirm(`删除「${r.project}」的复盘记录？`))
                        mutate((x) => {
                          x.retros = x.retros.filter((i) => i.id !== r.id);
                        });
                    }}
                    aria-label="删除"
                  >
                    <Icon name="trash" size={13} />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-line p-3">
                  <div className="label mb-2">工时对比（小时 / 月）</div>
                  <div className="space-y-2">
                    {[
                      { k: "自动化前", v: r.beforeHours, c: "#c9ced9" },
                      { k: "自动化后", v: r.afterHours, c: "#0d9488" },
                    ].map((row) => (
                      <div key={row.k} className="flex items-center gap-2">
                        <span className="w-[62px] shrink-0 text-[10.5px] text-muted">{row.k}</span>
                        <div className="h-[10px] flex-1 rounded-full bg-[#f3f4fa]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, (row.v / (r.beforeHours || 1)) * 100)}%`,
                              background: row.c,
                            }}
                          />
                        </div>
                        <span className="num w-8 text-right text-[11px] font-medium">{row.v}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-[#f1f3f8] pt-2 text-[11px]">
                    <span className="text-muted">准确率</span>
                    <span className="num">
                      {fmtPct(r.accuracyBefore, 0)} → <b>{fmtPct(r.accuracyAfter, 0)}</b>
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-line bg-[#fbfcff] p-3">
                  <div className="label mb-1.5">复盘结论</div>
                  <p className="text-[11.5px] leading-relaxed text-[#4b5563]">{r.summary}</p>
                  {r.reusable.length > 0 && (
                    <div className="mt-2.5 border-t border-[#e9ebf6] pt-2">
                      <div className="mb-1 text-[10.5px] font-medium text-[#4338ca]">可复制的方法</div>
                      <ul className="space-y-1">
                        {r.reusable.map((u, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[#5b6478]"
                          >
                            <Icon name="check" size={11} className="mt-0.5 shrink-0 text-[#0d9488]" />
                            {u}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
        {db.retros.length === 0 && (
          <Card>
            <Empty icon="repeat" title="还没有复盘记录" desc="每上线一个场景，就留一条可复制的方法" />
          </Card>
        )}
      </div>

      <Modal
        open={gen.open}
        onClose={() => setGen({ ...gen, open: false })}
        title="复盘摘要"
        desc="结构：结果 → 做对了什么 → 没做好的 → 可复制方法 → 下一步"
        width={720}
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
            <div className="h-3 w-4/5 rounded shimmer" />
            <div className="h-24 w-full rounded-lg shimmer" />
          </div>
        ) : (
          <div className="max-h-[62vh] overflow-y-auto pr-1">
            <Markdown text={gen.text} />
          </div>
        )}
      </Modal>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="新增复盘记录"
        desc="前后数字如实填，复盘才有说服力；不确定的指标留空比编数好"
        width={560}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)}>
              取消
            </button>
            <button className="btn-primary" onClick={add}>
              保存
            </button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="项目名称" className="col-span-2">
            <input
              className="input"
              value={form.project}
              onChange={(e) => setForm({ ...form, project: e.target.value })}
              placeholder="例如：询盘首轮回复助手"
            />
          </Field>
          <Field label="部门">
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
          <Field label="周期">
            <input
              className="input"
              value={form.period}
              onChange={(e) => setForm({ ...form, period: e.target.value })}
              placeholder="2026-10 ~ 2026-11"
            />
          </Field>
          <Field label="自动化前（小时/月）">
            <input
              type="number"
              className="input"
              value={form.beforeHours}
              onChange={(e) => setForm({ ...form, beforeHours: e.target.value })}
            />
          </Field>
          <Field label="自动化后（小时/月）">
            <input
              type="number"
              className="input"
              value={form.afterHours}
              onChange={(e) => setForm({ ...form, afterHours: e.target.value })}
            />
          </Field>
          <Field label="原准确率（%）">
            <input
              type="number"
              className="input"
              value={form.accBefore}
              onChange={(e) => setForm({ ...form, accBefore: e.target.value })}
            />
          </Field>
          <Field label="现准确率（%）">
            <input
              type="number"
              className="input"
              value={form.accAfter}
              onChange={(e) => setForm({ ...form, accAfter: e.target.value })}
            />
          </Field>
          <Field label="复盘结论" className="col-span-2">
            <textarea
              className="textarea"
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="做了什么、结果如何、为什么是这个结果"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
