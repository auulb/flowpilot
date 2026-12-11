import { NextResponse } from "next/server";
import { generate, type GenKind } from "@/lib/generator";
import { callLLM, llmModel } from "@/lib/llm";

export const runtime = "nodejs";

const KINDS: GenKind[] = ["solution", "minutes", "weekly", "email", "sop", "retro", "workflow"];

export async function POST(req: Request) {
  let body: { kind?: string; payload?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const kind = body.kind as GenKind;
  if (!kind || !KINDS.includes(kind)) {
    return NextResponse.json({ error: `kind 必须是 ${KINDS.join(" / ")}` }, { status: 400 });
  }

  const payload = body.payload ?? {};
  const started = Date.now();
  const online = await callLLM(kind, payload);

  return NextResponse.json({
    text: online ?? generate(kind, payload),
    mode: online ? "online" : "demo",
    model: online ? llmModel() : "flowpilot-rule-engine",
    ms: Date.now() - started,
  });
}
