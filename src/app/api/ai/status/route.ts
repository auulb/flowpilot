import { NextResponse } from "next/server";
import { llmConfigured, llmModel } from "@/lib/llm";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    mode: llmConfigured() ? "online" : "demo",
    model: llmConfigured() ? llmModel() : "flowpilot-rule-engine",
    note: llmConfigured()
      ? "已连接大模型，生成结果由模型实时产出"
      : "未配置 AI_API_KEY，使用内置规则引擎生成（可完整演示全流程）",
  });
}
