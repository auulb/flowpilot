import type { Metadata } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "FlowPilot · AI 落地中台",
  description:
    "面向外贸/制造企业的 AI 工作流赋能平台：流程盘点、方案选型、自动化编排、知识库、培训与复盘，一套系统跑完 AI 落地全流程。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
