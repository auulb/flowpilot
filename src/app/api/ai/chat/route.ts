import { NextResponse } from "next/server";
import { composeAnswer, retrieve } from "@/lib/rag";
import { answerWithContext } from "@/lib/llm";
import type { KbDoc } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: {
    question?: string;
    docs?: KbDoc[];
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const question = (body.question || "").trim();
  const docs = Array.isArray(body.docs) ? body.docs : [];
  if (!question) {
    return NextResponse.json({ error: "缺少 question" }, { status: 400 });
  }

  const started = Date.now();
  const hits = retrieve(docs, question, 3);
  const online = hits.length
    ? await answerWithContext(
        question,
        hits.map((h) => ({ docTitle: h.docTitle, text: h.text }))
      )
    : null;

  const answer = online ?? composeAnswer(question, hits);

  return NextResponse.json({
    answer,
    mode: online ? "online" : "demo",
    hits: hits.map((h) => ({
      docId: h.docId,
      docTitle: h.docTitle,
      dept: h.dept,
      score: h.score,
      text: h.text,
    })),
    ms: Date.now() - started,
  });
}
