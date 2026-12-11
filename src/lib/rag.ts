import type { KbDoc } from "./types";

/**
 * 轻量检索：中文按 2-gram 切分 + 英文按词切分，TF-IDF 加权打分。
 * 为什么不用向量库：内部文档量级在千条以内，关键词检索 + 引用来源已经足够，
 * 且完全跑在浏览器里、零额外成本。文档量超过 3000 条时应换成向量检索。
 */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  const lower = text.toLowerCase();
  const latin = lower.match(/[a-z0-9][a-z0-9\-\.]{1,}/g) || [];
  out.push(...latin);
  const cjk = lower.match(/[\u4e00-\u9fa5]+/g) || [];
  for (const run of cjk) {
    if (run.length === 1) out.push(run);
    for (let i = 0; i < run.length - 1; i++) out.push(run.slice(i, i + 2));
  }
  return out;
}

const STOP = new Set([
  "的", "了", "是", "在", "和", "与", "及", "或", "什么", "怎么", "如何", "哪些",
  "多少", "请问", "可以", "需要", "我们", "你们", "一个", "这个", "那个", "有", "吗",
  "how", "what", "the", "is", "are", "to", "of", "and", "a", "for", "in",
]);

export interface Candidate {
  docId: string;
  docTitle: string;
  dept: string;
  chunkId: string;
  text: string;
  score: number;
}

export function retrieve(docs: KbDoc[], query: string, topK = 3): Candidate[] {
  const qTokens = tokenize(query).filter((t) => t.length > 1 && !STOP.has(t));
  if (!qTokens.length) return [];

  const allChunks = docs.flatMap((d) =>
    d.chunks.map((c) => ({ doc: d, chunk: c }))
  );
  const df = new Map<string, number>();
  const chunkTokens = allChunks.map(({ chunk }) => {
    const toks = [...new Set(tokenize(chunk.text))];
    toks.forEach((t) => df.set(t, (df.get(t) || 0) + 1));
    return toks;
  });

  const N = allChunks.length || 1;
  const results: Candidate[] = [];

  allChunks.forEach(({ doc, chunk }, i) => {
    const toks = new Set(chunkTokens[i]);
    let score = 0;
    for (const q of qTokens) {
      if (toks.has(q)) {
        const idf = Math.log(1 + N / (1 + (df.get(q) || 1)));
        // 长词（英文词/3 字以上）权重更高
        score += idf * (q.length >= 5 ? 1.4 : q.length >= 3 ? 1.15 : 1);
      }
    }
    if (doc.title.includes(query.slice(0, 3))) score += 0.6;
    if (score > 0) {
      results.push({
        docId: doc.id,
        docTitle: doc.title,
        dept: doc.dept,
        chunkId: chunk.id,
        text: chunk.text,
        score: Math.round(score * 100) / 100,
      });
    }
  });

  return results.sort((a, b) => b.score - a.score).slice(0, topK);
}

/** 把检索结果拼成可读的答案骨架（离线模式下直接使用） */
export function composeAnswer(query: string, hits: Candidate[]): string {
  if (!hits.length) {
    return [
      `## 未检索到相关内容`,
      ``,
      `知识库里没有匹配「${query}」的条目。三个可能原因：`,
      `- 该信息还没有沉淀进知识库（建议让对应部门补录）`,
      `- 问法里的术语和文档用词不一致（试试换成具体型号或品类词）`,
      `- 文档切片跨了段落，关键句被切断了（需要调整切片长度）`,
      ``,
      `**下一步**：点右上角「新增文档」把这份材料补进知识库，或在「流程盘点」里把它登记成待自动化环节。`,
    ].join("\n");
  }

  const top = hits[0];
  const lines: string[] = [];
  lines.push(`## 结论`);
  lines.push(top.text);
  lines.push("");
  if (hits.length > 1) {
    lines.push(`## 补充信息`);
    hits.slice(1).forEach((h) => {
      lines.push(`- ${h.text}`);
    });
    lines.push("");
  }
  lines.push(`## 引用来源`);
  hits.forEach((h, i) => {
    lines.push(`${i + 1}. 《${h.docTitle}》 · ${h.dept} · 相关度 ${h.score}`);
  });
  lines.push("");
  lines.push(`> 以上内容全部来自内部知识库，未做外部推断。对外承诺前请再次核对最新的价格与交期口径。`);
  return lines.join("\n");
}
