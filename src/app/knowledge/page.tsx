"use client";

import { useState } from "react";
import { useDB, mutate } from "@/lib/store";
import type { Dept, KbDoc } from "@/lib/types";
import { DEPTS } from "@/lib/types";
import { DEPT_COLOR, uid } from "@/lib/scoring";
import { fmtDate, fmtNum } from "@/lib/format";
import { Card, Badge, Modal, Field, Empty, CopyButton } from "@/components/ui";
import { Markdown } from "@/components/Markdown";
import { Icon } from "@/components/Icon";

/** 按段落切片，单块控制在 120-320 字，避免关键句被切断 */
function chunkText(raw: string): string[] {
  const paras = raw
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  for (const p of paras) {
    if (p.length <= 320) {
      chunks.push(p);
      continue;
    }
    for (let i = 0; i < p.length; i += 300) {
      chunks.push(p.slice(i, i + 300));
    }
  }
  return chunks;
}

const SUGGEST = [
  "BD-DT-2205 的装箱量和交期是多少？",
  "询盘首轮回复的结构是什么？",
  "哪些认证是不能随便承诺的？",
  "供应商准入需要哪四证？",
  "差评回复要注意什么？",
  "报销流程走几步？",
];

export default function KnowledgePage() {
  const db = useDB();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{
    answer: string;
    mode?: string;
    hits: { docId: string; docTitle: string; dept: string; score: number; text: string }[];
  } | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", dept: "外贸业务" as Dept, tags: "", body: "" });

  const totalChunks = db.docs.reduce((s, d) => s + d.chunks.length, 0);
  const totalHits = db.docs.reduce((s, d) => s + d.hits, 0);

  async function ask(question?: string) {
    const text = (question ?? q).trim();
    if (!text) return;
    setQ(text);
    setBusy(true);
    try {
      const r = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, docs: db.docs }),
      });
      const data = await r.json();
      setRes({ answer: data.answer, mode: data.mode, hits: data.hits || [] });
      const ids = new Set<string>((data.hits || []).map((h: { docId: string }) => h.docId));
      if (ids.size) {
        mutate((d) => {
          d.docs.forEach((doc) => {
            if (ids.has(doc.id)) doc.hits += 1;
          });
        });
      }
    } catch {
      setRes({ answer: "请求失败，请稍后重试。", hits: [] });
    } finally {
      setBusy(false);
    }
  }

  function addDoc() {
    const chunks = chunkText(form.body);
    if (!form.title.trim() || chunks.length === 0) return;
    const doc: KbDoc = {
      id: uid("d"),
      title: form.title.trim(),
      dept: form.dept,
      tags: form.tags.split(/[、,，]/).map((s) => s.trim()).filter(Boolean),
      chunks: chunks.map((t, i) => ({ id: `c${i + 1}`, text: t })),
      updatedAt: new Date().toISOString(),
      hits: 0,
    };
    mutate((d) => {
      d.docs.unshift(doc);
    });
    setOpen(false);
    setForm({ title: "", dept: "外贸业务", tags: "", body: "" });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card className="p-4">
          <div className="label">知识文档</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">{db.docs.length}</div>
          <div className="sub mt-1.5">覆盖 {new Set(db.docs.map((d) => d.dept)).size} 个部门</div>
        </Card>
        <Card className="p-4">
          <div className="label">切片总数</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">{totalChunks}</div>
          <div className="sub mt-1.5">单块 120-320 字，检索粒度适中</div>
        </Card>
        <Card className="p-4">
          <div className="label">累计命中</div>
          <div className="num mt-1.5 text-[22px] font-semibold leading-none">{totalHits}</div>
          <div className="sub mt-1.5">命中高但无人纠错，说明质量可以</div>
        </Card>
        <Card className="p-4">
          <div className="label">检索方式</div>
          <div className="mt-1.5 text-[15px] font-semibold">关键词 + IDF</div>
          <div className="sub mt-1.5">文档 &lt; 3000 条时够用，零成本</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* 文档 */}
        <div className="space-y-2.5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <div className="text-[13px] font-medium">文档库</div>
            <button className="btn-ghost ml-auto h-8 px-2.5 text-[12px]" onClick={() => setOpen(true)}>
              <Icon name="plus" size={13} />
              新增文档
            </button>
          </div>
          {db.docs.map((d) => (
            <div key={d.id} className="rounded-xl2 border border-line bg-white p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-[12.8px] font-medium">{d.title}</div>
                  <div className="mt-1 flex items-center gap-1.5 text-[10.5px] text-muted">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: DEPT_COLOR[d.dept] }}
                    />
                    {d.dept}
                    <span className="text-[#d3d7e4]">·</span>
                    {d.chunks.length} 块
                    <span className="text-[#d3d7e4]">·</span>
                    命中 {d.hits}
                  </div>
                </div>
                <button
                  className="grid h-6 w-6 place-items-center rounded-md text-[#8b93a7] hover:bg-[#feecec] hover:text-[#dc2626]"
                  onClick={() => {
                    if (confirm(`删除《${d.title}》？`))
                      mutate((x) => {
                        x.docs = x.docs.filter((i) => i.id !== d.id);
                      });
                  }}
                  aria-label="删除"
                >
                  <Icon name="trash" size={12} />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {d.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded bg-[#f3f4fa] px-1.5 py-0.5 text-[10px] text-[#5b6478]"
                  >
                    #{t}
                  </span>
                ))}
                <span className="ml-auto text-[10px] text-[#a6adbd]">{fmtDate(d.updatedAt)}</span>
              </div>
            </div>
          ))}
          {db.docs.length === 0 && (
            <Card>
              <Empty icon="book" title="知识库还是空的" action={<button className="btn-primary" onClick={() => setOpen(true)}>上传第一份文档</button>} />
            </Card>
          )}
        </div>

        {/* 问答 */}
        <div className="lg:col-span-7">
          <Card className="card-pad">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-brandsoft text-brand">
                  <Icon name="spark" size={14} />
                </span>
                <div>
                  <div className="text-[13px] font-medium">知识库问答</div>
                  <div className="text-[10.5px] text-muted">只依据内部文档回答，答案带引用来源</div>
                </div>
              </div>
              {res && (
                <Badge tone={res.mode === "online" ? "ok" : "warn"}>
                  {res.mode === "online" ? "在线模型" : "规则引擎 + 检索"}
                </Badge>
              )}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <input
                className="input"
                placeholder="例如：BD-DT-2205 的装箱量和交期是多少？"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") ask();
                }}
              />
              <button className="btn-primary shrink-0" onClick={() => ask()} disabled={busy}>
                {busy ? "检索中…" : "提问"}
              </button>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {SUGGEST.slice(0, 4).map((s) => (
                <button
                  key={s}
                  className="rounded-md border border-line bg-[#fbfcff] px-2 py-1 text-[10.5px] text-[#5b6478] hover:border-[#c7ccff] hover:text-[#4338ca]"
                  onClick={() => ask(s)}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="mt-3.5">
              {busy ? (
                <div className="space-y-2">
                  <div className="h-3 w-2/5 rounded shimmer" />
                  <div className="h-3 w-full rounded shimmer" />
                  <div className="h-3 w-4/5 rounded shimmer" />
                </div>
              ) : res ? (
                <div className="fade-up rounded-lg border border-line bg-[#fbfcff] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] text-muted">
                      命中 {res.hits.length} 个片段
                    </span>
                    <CopyButton text={res.answer} label="复制答案" />
                  </div>
                  <div className="mt-2">
                    <Markdown text={res.answer} />
                  </div>
                  {res.hits.length > 0 && (
                    <div className="mt-3 border-t border-line pt-2.5">
                      <div className="mb-1.5 text-[10.5px] font-medium text-[#5b6478]">
                        检索明细（相关度）
                      </div>
                      <div className="space-y-1.5">
                        {res.hits.map((h, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <span className="num w-4 shrink-0 text-[10px] text-[#a6adbd]">
                              #{i + 1}
                            </span>
                            <span className="truncate text-[11px] text-[#5b6478]">{h.docTitle}</span>
                            <div className="ml-auto flex w-[70px] items-center gap-1.5">
                              <div className="h-1 flex-1 rounded-full bg-[#eef0f7]">
                                <div
                                  className="h-full rounded-full bg-[#4f46e5]"
                                  style={{
                                    width: `${Math.min(100, (h.score / (res.hits[0]?.score || 1)) * 100)}%`,
                                  }}
                                />
                              </div>
                              <span className="num text-[10px] text-muted">{h.score}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[#dfe3ef] bg-[#fbfcff] px-4 py-8 text-center">
                  <div className="text-[12.5px] font-medium text-[#5b6478]">
                    问一个具体问题，比如型号、条款、流程
                  </div>
                  <div className="mt-1 text-[11px] text-[#9aa1b4]">
                    问题越具体（带型号 / 带部门），检索越准；结果都会标注来源文档
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="新增知识文档"
        desc="按空行分段，系统自动切片；一段讲一件事，检索效果最好"
        width={620}
        footer={
          <>
            <span className="mr-auto text-[11px] text-muted">
              预计生成 {chunkText(form.body).length} 个切片
            </span>
            <button className="btn-ghost" onClick={() => setOpen(false)}>
              取消
            </button>
            <button className="btn-primary" onClick={addDoc}>
              保存文档
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="文档标题">
              <input
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="例如：主力产品参数库（餐桌椅）"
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
          </div>
          <Field label="标签" hint="用顿号分隔，便于按主题筛选">
            <input
              className="input"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="产品、参数、报价依据"
            />
          </Field>
          <Field label="正文" hint="建议一段一个事实（型号 / 参数 / 规则），不要大段叙述">
            <textarea
              className="textarea"
              rows={9}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              placeholder={"BD-DT-2201 实木餐桌：橡木指接板，尺寸 1400×800×750mm，MOQ 30 套。\n\n报价口径：默认 FOB 宁波，不含目的港费用。"}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
