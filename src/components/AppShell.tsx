"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "./Icon";
import { hydrate, useDB } from "@/lib/store";
import { Badge } from "./ui";

const NAV: {
  group: string;
  items: { href: string; label: string; icon: IconName; badgeKey?: "pending" | "solutions" | "workflows" | "docs" }[];
}[] = [
  {
    group: "工作台",
    items: [
      { href: "/", label: "总览看板", icon: "grid" },
      { href: "/discovery", label: "流程盘点", icon: "funnel", badgeKey: "pending" },
    ],
  },
  {
    group: "AI 落地",
    items: [
      { href: "/solutions", label: "AI 方案库", icon: "layers", badgeKey: "solutions" },
      { href: "/workflows", label: "自动化工作台", icon: "flow", badgeKey: "workflows" },
      { href: "/knowledge", label: "知识库", icon: "book", badgeKey: "docs" },
    ],
  },
  {
    group: "推广与复盘",
    items: [
      { href: "/enablement", label: "培训中心", icon: "users" },
      { href: "/retro", label: "项目复盘", icon: "repeat" },
    ],
  },
];

const TITLES: Record<string, { t: string; d: string }> = {
  "/": { t: "总览看板", d: "AI 落地的整体进展、节省与风险" },
  "/discovery": { t: "流程盘点", d: "把各部门的重复劳动量化成可排序的清单" },
  "/solutions": { t: "AI 方案库", d: "每个环节对应的工具选型、实施步骤与验收指标" },
  "/workflows": { t: "自动化工作台", d: "把方案跑起来：触发、抽取、生成、输出" },
  "/knowledge": { t: "知识库", d: "产品参数、话术、SOP 沉淀与带引用的问答" },
  "/enablement": { t: "培训中心", d: "SOP 指引、覆盖进度与采纳率跟踪" },
  "/retro": { t: "项目复盘", d: "前后对比、可复制方法与下一阶段建议" },
  "/settings": { t: "设置", d: "组织参数、模型配置与数据管理" },
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const db = useDB();
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"online" | "demo" | "unknown">("unknown");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    hydrate();
    setReady(true);
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((d) => setMode(d.mode === "online" ? "online" : "demo"))
      .catch(() => setMode("demo"));
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const pending = db.tasks.filter((t) => t.status === "pending").length;
  const counts: Record<string, number> = {
    pending,
    solutions: db.solutions.length,
    workflows: db.workflows.filter((w) => w.enabled).length,
    docs: db.docs.length,
  };

  const meta = TITLES[pathname] || TITLES["/"];

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 pb-4 pt-5">
        <div
          className="grid h-8 w-8 place-items-center rounded-[9px] text-white"
          style={{
            background: "linear-gradient(135deg,#6d64f0 0%,#4338ca 100%)",
            boxShadow: "0 2px 8px -2px rgba(79,70,229,.6)",
          }}
        >
          <Icon name="bolt" size={16} />
        </div>
        <div className="leading-tight">
          <div className="text-[14px] font-semibold tracking-tight">FlowPilot</div>
          <div className="text-[10.5px] text-muted">AI 落地中台 · 内部版</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-3">
        {NAV.map((g) => (
          <div key={g.group} className="mb-3">
            <div className="px-2 pb-1.5 text-[10.5px] font-medium uppercase tracking-wider text-[#9aa1b4]">
              {g.group}
            </div>
            {g.items.map((it) => {
              const active = pathname === it.href;
              const n = it.badgeKey ? counts[it.badgeKey] : 0;
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  className={`group mb-0.5 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                    active
                      ? "bg-[#f0f1fe] font-medium text-[#4338ca]"
                      : "text-[#4a5266] hover:bg-[#f7f8fc]"
                  }`}
                >
                  <Icon
                    name={it.icon}
                    size={15}
                    className={active ? "text-[#4f46e5]" : "text-[#8b93a7] group-hover:text-[#5b6478]"}
                  />
                  <span className="flex-1">{it.label}</span>
                  {n > 0 && (
                    <span
                      className={`num rounded px-1.5 py-px text-[10.5px] ${
                        active ? "bg-white text-[#4f46e5]" : "bg-[#f1f2f8] text-[#7a8299]"
                      }`}
                    >
                      {n}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-3">
        <Link
          href="/settings"
          className={`mb-1 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
            pathname === "/settings"
              ? "bg-[#f0f1fe] font-medium text-[#4338ca]"
              : "text-[#4a5266] hover:bg-[#f7f8fc]"
          }`}
        >
          <Icon name="gear" size={15} className="text-[#8b93a7]" />
          设置
        </Link>
        <div className="mt-1 rounded-lg border border-line bg-[#fafbfe] px-2.5 py-2">
          <div className="flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                mode === "online" ? "bg-[#0d9488]" : "bg-[#f59e0b]"
              }`}
            />
            <span className="text-[11px] font-medium text-[#4a5266]">
              {mode === "unknown" ? "检测中…" : mode === "online" ? "在线大模型" : "内置规则引擎"}
            </span>
          </div>
          <div className="mt-1 text-[10.5px] leading-snug text-[#8b93a7]">
            {mode === "online"
              ? "已接入 AI_API_KEY，生成由模型实时产出"
              : "未配置 Key，全部流程可离线演示"}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed left-0 top-0 z-40 hidden h-screen w-[230px] flex-col border-r border-line bg-white lg:flex">
        {sidebar}
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-[#0f172a]/30" onClick={() => setOpen(false)} />
          <div className="fade-up absolute left-0 top-0 h-full w-[230px] border-r border-line bg-white">
            {sidebar}
          </div>
        </div>
      )}

      <div className="lg:pl-[230px]">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-[var(--bg)]/90 px-4 backdrop-blur-md sm:px-7">
          <button
            className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="菜单"
          >
            <Icon name="menu" size={15} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[15px] font-semibold tracking-tight">{meta.t}</h1>
              <Badge tone="neutral">Demo 数据</Badge>
            </div>
            <div className="hidden truncate text-[11.5px] text-muted sm:block">{meta.d}</div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11.5px] text-muted sm:flex">
              <Icon name="target" size={12} />
              {db.org.company}
            </span>
            <div className="grid h-8 w-8 place-items-center rounded-full bg-[#eceafe] text-[11px] font-semibold text-[#4338ca]">
              AI
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1220px] px-4 py-5 sm:px-7 sm:py-6">
          {ready ? (
            <div className="fade-up">{children}</div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-[104px] rounded-xl2 shimmer" />
                ))}
              </div>
              <div className="h-[320px] rounded-xl2 shimmer" />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
