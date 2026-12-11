import type { GenKind } from "./generator";

/**
 * OpenAI 兼容接口的最小封装（DeepSeek / Moonshot / 通义 / OpenAI 都能直接用）。
 * 没配 AI_API_KEY 时返回 null，调用方自动降级到离线生成器。
 */
export function llmConfigured(): boolean {
  return Boolean(process.env.AI_API_KEY);
}

export function llmModel(): string {
  return process.env.AI_MODEL || "deepseek-chat";
}

const SYSTEM: Record<GenKind, string> = {
  solution:
    "你是一家出口家具企业的 AI 落地负责人。请输出可直接给业务主管看的 Markdown 方案卡，包含：一句话结论、现状痛点、选型依据、落地步骤（每步标人日）、验收指标表格、风险与对策。语言克制具体，不写空话，不夸大收益。",
  minutes:
    "你是会议纪要助理。把转写文本整理成 Markdown 纪要，结构固定为：一、议题与讨论要点 二、会议决议 三、行动项（表格：序号/事项/负责人/截止） 四、风险提示。每条行动项必须有具名负责人，没有就写「待定」。不要编造会上没提的内容。",
  weekly:
    "你是外贸业务主管的助理。根据给定的结构化数据写一份 Markdown 周报：数据概览表格、本周重点、卡点与需要的支持、下周计划。只使用给定数字，不要编造订单号与客户名。",
  email:
    "你是外贸业务员。写一封英文首轮询盘回复邮件，结构：感谢-匹配型号-区间报价-MOQ与交期-3 个追问问题-下一步。不得承诺未取得的认证，不得给底价，交期必须写具体区间。邮件后用分隔线附中文备注（不发送给客户）。",
  sop:
    "你是企业内部的 AI 培训负责人。写一份 1 页 Markdown 使用指引，包含：适用人群、目标、三步上手、常见问题（3 条）、使用红线、遇到问题找谁。面向非技术同事，句子短，动词开头。",
  retro:
    "你是项目复盘主持人。写 Markdown 复盘：结果（前后对比与年化折算）、做对了什么、没做好的、可复制的方法、下一步。只使用给定数字，结论要落到具体做法，不写管理学口号。",
  workflow:
    "你是自动化工作流的运行说明生成器。根据给定的工作流节点与本次运行数据，输出 Markdown：本次运行结果、场景说明、执行明细（逐节点）、产出摘要、人工复核点。不要编造数据里没有的业务数字。",
};

export async function callLLM(
  kind: GenKind,
  payload: unknown
): Promise<string | null> {
  if (!llmConfigured()) return null;

  const base = (process.env.AI_BASE_URL || "https://api.deepseek.com/v1").replace(/\/$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.AI_API_KEY}`,
      },
      body: JSON.stringify({
        model: llmModel(),
        temperature: 0.4,
        max_tokens: 1800,
        messages: [
          { role: "system", content: SYSTEM[kind] },
          {
            role: "user",
            content: `以下是结构化输入（JSON）：\n${JSON.stringify(payload, null, 2)}`,
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function answerWithContext(
  question: string,
  contexts: { docTitle: string; text: string }[]
): Promise<string | null> {
  if (!llmConfigured()) return null;
  const base = (process.env.AI_BASE_URL || "https://api.deepseek.com/v1").replace(/\/$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  const ctx = contexts
    .map((c, i) => `[片段${i + 1} · ${c.docTitle}]\n${c.text}`)
    .join("\n\n");

  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.AI_API_KEY}`,
      },
      body: JSON.stringify({
        model: llmModel(),
        temperature: 0.2,
        max_tokens: 900,
        messages: [
          {
            role: "system",
            content:
              "你是企业内部知识库问答助手。只能依据给定片段回答，不允许使用片段外的知识。答案用 Markdown，开头给「## 结论」一句话；若片段不足以回答，明确说「知识库中没有该信息」，并给出建议补录的部门。结尾列出「## 引用来源」，写到片段编号与文档名。",
          },
          { role: "user", content: `问题：${question}\n\n可用片段：\n${ctx}` },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
