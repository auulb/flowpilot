"use client";

import { useState } from "react";
import { useDB, mutate } from "@/lib/store";
import type { TrainingItem } from "@/lib/types";
import { DEPT_COLOR } from "@/lib/scoring";
import { fmtPct } from "@/lib/format";
import { Card, Badge, Modal, Segmented, CopyButton, Progress, Empty } from "@/components/ui";
import { Markdown } from "@/components/Markdown";
import { Icon } from "@/components/Icon";

const ST: Record<TrainingItem["status"], "neutral" | "warn" | "ok"> = {
  未开始: "neutral",
  进行中: "warn",
  已完成: "ok",
};

export default function EnablementPage() {
  const db = useDB();
  const [sop, setSop] = useState<{ open: boolean; text: string; mode?: string; loading: boolean }>({
    open: false,
    text: "",
    loading: false,
  });

  const target = db.trainings.reduce((s, t) => s + t.targetPeople, 0);
  const adopted = db.trainings.reduce((s, t) => s + t.adoptedPeople, 0);
  const finished = db.trainings.filter((t) => t.status === "已完成").length;
  const avgQuiz =
    db.trainings.filter((t) => t.quizPassRate > 0).reduce((s, t) => s + t.quizPassRate, 0) /
    (db.trainings.filter((t) => t.quizPassRate > 0).length || 1);

  async function genSop(t: TrainingItem) {
    setSop({ open: true, text: "", loading: true });
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "sop",
          payload: {
            tool: t.title.split("：")[0],
            audience: t.audience,
            goal: `让 ${t.audience} 在 3 步内完成「${t.title.split("：").slice(1).join("") || t.title}」`,
            manualMinutes: 30,
            targetMinutes: 5,
          },
        }),
      });
      const data = await res.json();
      setSop({ open: true, text: data.text, mode: data.mode, loading: false });
    } catch {
      setSop({ open: true, text: "生成失败，请重试。", loading: false });
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card className="p-4">
          <div className="label">培训条目</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">{db.trainings.length}</div>
          <div className="sub mt-1.5">已完成 {finished} 项</div>
        </Card>
        <Card className="p-4">
          <div className="label">覆盖人数</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">
            {adopted}
            <span className="text-[12px] font-normal text-muted"> / {target}</span>
          </div>
          <div className="sub mt-1.5">采纳率 {fmtPct(target ? adopted / target : 0, 0)}</div>
        </Card>
        <Card className="p-4">
          <div className="label">平均考核通过率</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">
            {fmtPct(avgQuiz, 0)}
          </div>
          <div className="sub mt-1.5">低于 70% 需要重写指引</div>
        </Card>
        <Card className="p-4">
          <div className="label">待推广</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none text-[#b45309]">
            {db.trainings.filter((t) => t.status !== "已完成").length}
            <span className="ml-1 text-[11px] font-normal text-muted">项</span>
          </div>
          <div className="sub mt-1.5">优先「进行中」但采纳停滞的</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        {db.trainings.map((t) => {
          const rate = t.targetPeople ? t.adoptedPeople / t.targetPeople : 0;
          return (
            <Card key={t.id} className="card-pad">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13px] font-medium leading-snug">{t.title}</div>
                  <div className="mt-1 flex items-center gap-1.5 text-[10.5px] text-muted">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: DEPT_COLOR[t.dept] }}
                    />
                    {t.dept}
                    <span className="text-[#d3d7e4]">·</span>
                    {t.audience}
                  </div>
                </div>
                <Badge tone={ST[t.status]} dot>
                  {t.status}
                </Badge>
              </div>

              <div className="mt-3 space-y-2">
                <div>
                  <div className="mb-1 flex items-baseline justify-between text-[11px]">
                    <span className="text-muted">采纳进度</span>
                    <span className="num font-medium">
                      {t.adoptedPeople}/{t.targetPeople} 人 · {fmtPct(rate, 0)}
                    </span>
                  </div>
                  <Progress
                    value={rate}
                    tone={rate >= 0.8 ? "#0d9488" : rate >= 0.5 ? "#4f46e5" : "#f59e0b"}
                  />
                </div>
                <div className="flex items-center gap-2 text-[11px] text-muted">
                  <span>考核通过率 {fmtPct(t.quizPassRate, 0)}</span>
                  {t.quizPassRate > 0 && t.quizPassRate < 0.7 && (
                    <Badge tone="warn">需重写指引</Badge>
                  )}
                </div>
              </div>

              <div className="mt-3 rounded-lg border border-line bg-[#fbfcff] p-2.5">
                <div className="mb-1 text-[10.5px] font-medium text-[#5b6478]">SOP（3-4 步）</div>
                <ol className="space-y-1 pl-4">
                  {t.sop.map((s, i) => (
                    <li key={i} className="list-decimal text-[11px] leading-relaxed text-[#5b6478]">
                      {s}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Segmented
                  value={t.status}
                  onChange={(v) =>
                    mutate((d) => {
                      const x = d.trainings.find((i) => i.id === t.id);
                      if (x) x.status = v;
                    })
                  }
                  options={[
                    { value: "未开始" as const, label: "未开始" },
                    { value: "进行中" as const, label: "进行中" },
                    { value: "已完成" as const, label: "已完成" },
                  ]}
                  size="sm"
                />
                <button
                  className="btn-ghost h-7 px-2 text-[11px]"
                  onClick={() =>
                    mutate((d) => {
                      const x = d.trainings.find((i) => i.id === t.id);
                      if (x) x.adoptedPeople = Math.min(x.targetPeople, x.adoptedPeople + 1);
                    })
                  }
                >
                  <Icon name="plus" size={11} />
                  记录采纳
                </button>
                <button
                  className="btn-soft ml-auto h-7 px-2 text-[11px]"
                  onClick={() => genSop(t)}
                >
                  <Icon name="doc" size={11} />
                  生成使用指引
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      {db.trainings.length === 0 && (
        <Card>
          <Empty icon="users" title="还没有培训计划" />
        </Card>
      )}

      <Card className="card-pad">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#fef3e2] text-[#b45309]">
            <Icon name="alert" size={14} />
          </span>
          <div>
            <div className="text-[13px] font-medium">推广经验：采纳率下降的三种典型原因</div>
            <div className="sub mt-1 leading-relaxed">
              ① 培训后没有「第一次成功使用」的陪伴，工具在第二周被弃用；② 生成结果需要改的比例太高，
              同事宁可按老办法做；③ 没有把节省的时间算到个人头上，做与不做对他没有区别。
              对应动作：设置种子用户、以修改率 20% 为上线闸门、把节省工时写进个人周报。
            </div>
          </div>
        </div>
      </Card>

      <Modal
        open={sop.open}
        onClose={() => setSop({ ...sop, open: false })}
        title="使用指引（1 页版）"
        desc="可直接发给使用人，也可打印贴在工位"
        width={720}
        footer={
          <>
            <Badge tone={sop.mode === "online" ? "ok" : "warn"}>
              {sop.mode === "online" ? "在线模型生成" : "内置规则引擎生成"}
            </Badge>
            <div className="flex-1" />
            <CopyButton text={sop.text} label="复制全文" />
            <button className="btn-primary" onClick={() => setSop({ ...sop, open: false })}>
              完成
            </button>
          </>
        }
      >
        {sop.loading ? (
          <div className="space-y-2 py-2">
            <div className="h-4 w-1/3 rounded shimmer" />
            <div className="h-3 w-full rounded shimmer" />
            <div className="h-3 w-5/6 rounded shimmer" />
            <div className="h-20 w-full rounded-lg shimmer" />
          </div>
        ) : (
          <div className="max-h-[62vh] overflow-y-auto pr-1">
            <Markdown text={sop.text} />
          </div>
        )}
      </Modal>
    </div>
  );
}
