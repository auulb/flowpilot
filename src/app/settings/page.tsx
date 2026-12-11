"use client";

import { useEffect, useRef, useState } from "react";
import { useDB, mutate, exportJSON, importJSON, resetDemo } from "@/lib/store";
import { Card, Badge, Field, SectionHead } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { fmtDateTime } from "@/lib/format";

export default function SettingsPage() {
  const db = useDB();
  const [org, setOrg] = useState(db.org);
  const [status, setStatus] = useState<{
    mode: string;
    model: string;
    note: string;
  } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setOrg(db.org);
  }, [db.org]);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  function saveOrg() {
    mutate((d) => {
      d.org = {
        company: org.company,
        monthlyWorkHours: Number(org.monthlyWorkHours) || 176,
        hourlyCost: Number(org.hourlyCost) || 65,
        tokenPricePerK: Number(org.tokenPricePerK) || 0.001,
      };
    });
    setMsg("组织参数已保存，看板上的金额折算会同步变化");
    setTimeout(() => setMsg(null), 2600);
  }

  function download() {
    const blob = new Blob([exportJSON()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `flowpilot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importJSON(String(reader.result));
        setMsg("数据已导入");
      } catch {
        setMsg("导入失败：文件结构不匹配");
      }
      setTimeout(() => setMsg(null), 2600);
    };
    reader.readAsText(f);
  }

  const stats = [
    { k: "流程环节", v: db.tasks.length },
    { k: "AI 方案", v: db.solutions.length },
    { k: "工作流", v: db.workflows.length },
    { k: "知识文档", v: db.docs.length },
    { k: "培训条目", v: db.trainings.length },
    { k: "复盘记录", v: db.retros.length },
  ];

  return (
    <div className="space-y-4">
      {msg && (
        <div className="fade-up flex items-center gap-2 rounded-lg border border-[#dfe3ff] bg-[#f4f5ff] px-3.5 py-2.5 text-[12.5px] text-[#4338ca]">
          <Icon name="check" size={14} />
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <Card className="card-pad lg:col-span-7">
          <SectionHead
            title="组织参数"
            desc="只影响成本折算与覆盖率口径，不改变任何业务数据"
            icon="gear"
          />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="组织名称" className="sm:col-span-2">
              <input
                className="input"
                value={org.company}
                onChange={(e) => setOrg({ ...org, company: e.target.value })}
              />
            </Field>
            <Field label="人均月有效工时（小时）">
              <input
                type="number"
                className="input"
                value={org.monthlyWorkHours}
                onChange={(e) => setOrg({ ...org, monthlyWorkHours: Number(e.target.value) })}
              />
            </Field>
            <Field label="综合人力成本（元/小时）">
              <input
                type="number"
                className="input"
                value={org.hourlyCost}
                onChange={(e) => setOrg({ ...org, hourlyCost: Number(e.target.value) })}
              />
            </Field>
            <Field label="模型单价（元/千 token）" hint="用于核算自动化的 AI 调用成本">
              <input
                type="number"
                step="0.001"
                className="input"
                value={org.tokenPricePerK}
                onChange={(e) => setOrg({ ...org, tokenPricePerK: Number(e.target.value) })}
              />
            </Field>
            <div className="flex items-end">
              <button className="btn-primary w-full" onClick={saveOrg}>
                保存参数
              </button>
            </div>
          </div>
        </Card>

        <Card className="card-pad lg:col-span-5">
          <SectionHead title="模型与生成模式" icon="spark" />
          <div className="mt-3 space-y-2.5">
            <div className="flex items-center gap-2">
              <Badge tone={status?.mode === "online" ? "ok" : "warn"} dot>
                {status?.mode === "online" ? "在线大模型" : "内置规则引擎"}
              </Badge>
              <span className="num text-[11px] text-muted">{status?.model}</span>
            </div>
            <p className="text-[11.5px] leading-relaxed text-[#5b6478]">{status?.note}</p>
            <div className="rounded-lg border border-line bg-[#fbfcff] p-3">
              <div className="text-[10.5px] font-medium text-[#5b6478]">
                接入真实模型（可选，不配也能完整演示）
              </div>
              <div className="mt-1.5 space-y-1 font-mono text-[10.5px] text-[#4b5563]">
                <div>AI_API_KEY=sk-xxxx</div>
                <div>AI_BASE_URL=https://api.deepseek.com/v1</div>
                <div>AI_MODEL=deepseek-chat</div>
              </div>
              <div className="mt-2 text-[10.5px] leading-relaxed text-[#8b93a7]">
                在 Vercel 项目 Settings → Environment Variables 中添加即可，重新部署后生效。
                任何 OpenAI 兼容接口（DeepSeek / Moonshot / 通义 / OpenAI）都可用。
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card className="card-pad">
        <SectionHead
          title="数据管理"
          desc="所有数据存在当前浏览器 localStorage，不上传服务器；导出后可换设备继续"
          icon="download"
          right={<Badge tone="neutral">最后更新 {fmtDateTime(db.meta.updatedAt)}</Badge>}
        />
        <div className="mt-3.5 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
          {stats.map((s) => (
            <div key={s.k} className="rounded-lg border border-line px-2.5 py-2">
              <div className="text-[10px] text-muted">{s.k}</div>
              <div className="num mt-0.5 text-[15px] font-semibold">{s.v}</div>
            </div>
          ))}
        </div>
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <button className="btn-ghost" onClick={download}>
            <Icon name="download" size={14} />
            导出 JSON
          </button>
          <button className="btn-ghost" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={14} />
            导入 JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={onFile}
          />
          <button
            className="btn-danger ml-auto"
            onClick={() => {
              if (confirm("将清空当前所有改动，恢复为演示数据。确认继续？")) {
                resetDemo();
                setMsg("已恢复演示数据");
                setTimeout(() => setMsg(null), 2200);
              }
            }}
          >
            <Icon name="repeat" size={14} />
            恢复演示数据
          </button>
        </div>
      </Card>

      <Card className="card-pad">
        <SectionHead title="关于本项目" desc="技术栈与部署说明" icon="doc" />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-line p-3">
            <div className="label mb-1.5">技术栈</div>
            <ul className="space-y-1 text-[11.5px] text-[#5b6478]">
              <li>· Next.js（App Router）+ TypeScript + Tailwind CSS</li>
              <li>· 服务端 Route Handler 承担生成与检索，Key 不下发浏览器</li>
              <li>· 存储：浏览器 localStorage（免费、零配置），可换成 Supabase / Neon</li>
              <li>· 检索：中文 2-gram + IDF 关键词打分，零依赖零成本</li>
            </ul>
          </div>
          <div className="rounded-lg border border-line p-3">
            <div className="label mb-1.5">部署</div>
            <ul className="space-y-1 text-[11.5px] text-[#5b6478]">
              <li>· 代码推到 GitHub → Vercel 导入 → 自动构建</li>
              <li>· 无需数据库、无需付费服务，Hobby 套餐即可</li>
              <li>· 若要多端同步，接任意免费 Postgres（Supabase / Neon）替换 store</li>
              <li>· 环境变量只有可选的 AI_API_KEY / AI_BASE_URL / AI_MODEL</li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
