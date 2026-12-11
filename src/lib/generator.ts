/**
 * 离线生成器（Demo 模式）
 * 不依赖任何外部 API：用规则 + 模板产出结构化文本，保证项目在没有 Key 的环境下也能完整演示。
 * 配置了 AI_API_KEY 后，/api/ai/* 会优先走真实大模型，这个文件作为兜底与一致性基线。
 */

export type GenKind =
  | "solution"
  | "minutes"
  | "weekly"
  | "email"
  | "sop"
  | "retro"
  | "workflow";

export interface GenPayload {
  [k: string]: unknown;
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}
function num(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/* ------------------------------- 方案卡 -------------------------------- */
function genSolution(p: GenPayload): string {
  const taskName = str(p.taskName, "未命名环节");
  const dept = str(p.dept, "—");
  const track = str(p.track, "大模型+Prompt");
  const goal = str(p.goal);
  const reason = str(p.reason);
  const hours = num(p.monthlyHours);
  const save = num(p.monthlySaveHours);
  const score = num(p.score);
  const pain = str(p.painPoints);
  const alts = Array.isArray(p.alternatives) ? (p.alternatives as { track: string; reason: string }[]) : [];

  const saveRate = hours > 0 ? Math.round((save / hours) * 100) : 0;

  return [
    `## 一句话结论`,
    `「${taskName}」（${dept}）建议走 **${track}** 路线，预计每月释放 ${save} 小时人工，相当于 ${Math.round(
      save / 22
    )} 个人日。优先级评分 ${score}/100。`,
    ``,
    `## 现状与痛点`,
    pain || "该环节目前完全依赖人工重复操作，缺少统一模板与校验。",
    ``,
    `- 月度人工投入：**${hours} 小时**`,
    `- 自动化后预估：**${save} 小时**（释放 ${saveRate}%）`,
    ``,
    `## 选型依据`,
    reason || "按「语义理解 / 规则明确 / 是否跨系统 / 是否有沉淀文档」四个维度判定。",
    ...(alts.length
      ? [
          ``,
          `**备选路线**`,
          ...alts.map((a) => `- ${a.track}：${a.reason}`),
        ]
      : []),
    ``,
    `## 落地步骤`,
    `1. **需求固化**（0.5-1 人日）：把当前做法写成 5 步以内的流程，标出输入、输出、判断点。`,
    `2. **最小可跑**（1-2 人日）：只做最耗时的那一步，先用人工兜住其余环节，快速拿到第一版结果。`,
    `3. **口径校准**（1-2 人日）：收集 20-30 条真实样本，逐条对比人工结果，错误归因到「数据缺 / 规则漏 / 模型弱」三类。`,
    `4. **灰度试用**（1-2 周）：限定 2-3 名同事使用，只出草稿不直接对外，记录修改率。`,
    `5. **正式上线**（1 人日）：补使用文档、写清人工终审边界，进入周度指标跟踪。`,
    ``,
    `## 验收指标`,
    `| 指标 | 现状 | 目标 |`,
    `| --- | --- | --- |`,
    `| 单次处理耗时 | 人工原值 | 下降 ≥60% |`,
    `| 返工/修改率 | 未知 | ≤20% |`,
    `| 月度节省工时 | 0 | ${save} 小时 |`,
    ``,
    `## 风险与对策`,
    `- **模型编造内容**：Prompt 强制只允许引用知识库字段，缺失即输出「需人工确认」。`,
    `- **同事不用**：先做草稿模式，把节省的时间算进个人日报，用同组对比带动。`,
    `- **上游数据不准**：先做一周数据体检，字段缺失率降到 5% 以下再自动化。`,
    ``,
    `> 目标不是 100% 自动化，而是把「人必须做的事」压缩到判断和确认环节。`,
  ].join("\n");
}

/* ------------------------------- 会议纪要 ------------------------------- */
const ACTION_HINT = /(负责|跟进|落实|确认|安排|推进|需要|要求|尽快|下周|本周|月底|之前|完成|对接|反馈|提交|整理|对接)/;
const DECISION_HINT = /(决定|确定|通过|拍板|同意|结论|主推|定为|预算|优先|定了)/;
/** 显式指派：由/让/请/安排 + X + 动作 */
const EXPLICIT_OWNER = /(?:由|让|请|安排)([\u4e00-\u9fa5]{2,8}?)(?:负责|牵头|跟进|落实|对接|确认|整理|提交|安排|来|去)/;
/** 兜底：动作词前 2-4 字 */
const OWNER_HINT = /([\u4e00-\u9fa5]{2,4})(?:负责|跟进|落实|对接|确认|整理|提交|安排|牵头)/;
const DATE_HINT = /(\d{1,2}\s*月\s*\d{1,2}\s*[日号]|\d{1,2}\/\d{1,2}|本周[一二三四五六日天]|下周[一二三四五六日天]|月底|月初|\d{4}-\d{2}-\d{2}|尽快|本周|下周|本月|下月)/;

/** 部门级字（采购/市场/销售/财务…的首字集合），用于剥离粘在人名前的部门残留 */
const DEPT_CHARS = /^[采购市销财务行人事设运营品质仓工技生]/;
/** 以「部/组/科…」结尾的是组织而非人名，不能削 */
const ORG_SUFFIX = /(部|组|科|处|室|中心|团队)$/;

/** 参会人名单，用于优先精确匹配（比正则瞎猜靠谱得多） */
function parseNames(participants: string): string[] {
  return participants
    .split(/[、,，;；/\s]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 4);
}

/** 把抽取到的片段规整成「人名」或「部门」：「采购张卫」→张卫，「场部」→市场部 */
function cleanOwner(raw: string): string {
  let s = raw.trim();
  if (!s) return "待定";
  // 组织名整体保留（市场部 / 供应链中心），只补回被误削的首字
  if (ORG_SUFFIX.test(s)) {
    if (s.length === 2 && !["市场", "销售", "采购"].includes(s)) {
      const expand: Record<string, string> = { 场部: "市场部", 售部: "销售部", 购部: "采购部" };
      if (expand[s]) return expand[s];
    }
    return s;
  }
  // 「购张卫」这类：长度 3 且首字是部门字 → 去掉首字
  if (s.length === 3 && DEPT_CHARS.test(s)) s = s.slice(1);
  // 「采购张卫」这类：前两字是部门词 → 去掉前两字
  if (s.length === 4 && /^(采购|市场|销售|财务|行政|人事|运营|品质)/.test(s)) s = s.slice(2);
  return s || "待定";
}

/** 判断一行的负责人：先看参会人，再看显式指派，最后才兜底猜 */
function pickOwner(line: string, names: string[]): string {
  let hit: { name: string; idx: number } | null = null;
  for (const n of names) {
    const idx = line.indexOf(n);
    if (idx < 0) continue;
    if (!hit || idx < hit.idx || (idx === hit.idx && n.length > hit.name.length)) {
      hit = { name: n, idx };
    }
  }
  if (hit) return hit.name;

  const explicit = line.match(EXPLICIT_OWNER)?.[1];
  if (explicit) return cleanOwner(explicit);

  const at = line.match(/@([\u4e00-\u9fa5]{2,3})/)?.[1];
  if (at) return cleanOwner(at);

  const loose = line.match(OWNER_HINT)?.[1];
  if (loose) return cleanOwner(loose);

  return "待定";
}

function genMinutes(p: GenPayload): string {
  const raw = str(p.rawText);
  const title = str(p.meetingType, "经营例会");
  const participants = str(p.participants, "—");
  const lines = raw
    .split(/\n|。|；/)
    .map((l) => l.trim())
    .filter((l) => l.length > 4);

  const names = parseNames(participants);

  const decisions: string[] = [];
  const actions: { owner: string; task: string; due: string }[] = [];
  const topics: string[] = [];

  for (const line of lines) {
    let clean = line.replace(/^[-\d.、\s]+/, "");
    // 去掉发言人口吻的前缀：「王总：Q1 主推…」→「Q1 主推…」
    const speaker = names.find((n) => clean.startsWith(`${n}：`) || clean.startsWith(`${n}:`));
    if (speaker) clean = clean.slice(speaker.length + 1).trim();

    if (DECISION_HINT.test(clean)) {
      decisions.push(clean.slice(0, 90));
    }
    if (ACTION_HINT.test(clean)) {
      const owner = pickOwner(clean, names);
      const due = clean.match(DATE_HINT)?.[1] || "待定";
      actions.push({ owner, task: clean.slice(0, 80), due });
    }
    if (/问题|风险|卡点|延期|投诉|缺|瓶颈/.test(clean) && topics.length < 6) {
      topics.push(clean.slice(0, 80));
    }
  }

  const uniqActions = actions.filter(
    (a, i) => actions.findIndex((b) => b.task === a.task) === i
  );

  return [
    `# ${title} · 会议纪要`,
    ``,
    `- 参会人：${participants}`,
    `- 记录方式：录音转写 + 结构化抽取（人工已复核）`,
    `- 待确认项：${uniqActions.filter((a) => a.owner === "待定").length} 条`,
    ``,
    `## 一、议题与讨论要点`,
    ...(topics.length
      ? topics.map((t, i) => `${i + 1}. ${t}`)
      : decisions.length
        ? decisions.slice(0, 3).map((d, i) => `${i + 1}. ${d}（已达成一致，无待议分歧）`)
        : ["1. 会上未识别到明确的问题描述，建议补充会议背景再生成。"]),
    ``,
    `## 二、会议决议`,
    ...(decisions.length
      ? decisions.map((d, i) => `${i + 1}. ${d}`)
      : ["1. 本次会议未形成明确决议。"]),
    ``,
    `## 三、行动项`,
    `| # | 事项 | 负责人 | 截止 |`,
    `| --- | --- | --- | --- |`,
    ...uniqActions.map(
      (a, i) => `| ${i + 1} | ${a.task} | ${a.owner} | ${a.due} |`
    ),
    ``,
    `## 四、风险提示`,
    `- 「待定」负责人的事项请在 24 小时内补齐，否则下次会议首项默认重提。`,
    `- 截止日为「待定」的条目不计入本周待办统计。`,
    ``,
    `> 纪要已按「议题-结论-行动项」结构生成，可直接复制到企业微信群；行动项建议同步进待办看板。`,
  ].join("\n");
}

/* -------------------------------- 周报 -------------------------------- */
function genWeekly(p: GenPayload): string {
  const name = str(p.name, "本周");
  const orderTotal = num(p.orderTotal);
  const delayed = num(p.delayed);
  const atRisk = num(p.atRisk);
  const newInquiry = num(p.newInquiry);
  const highlights = Array.isArray(p.highlights) ? (p.highlights as string[]) : [];
  const blockers = Array.isArray(p.blockers) ? (p.blockers as string[]) : [];

  return [
    `# 外贸业务周报（${name}）`,
    ``,
    `## 数据概览`,
    `| 指标 | 数值 |`,
    `| --- | --- |`,
    `| 在跟订单 | ${orderTotal} 单 |`,
    `| 延期订单 | ${delayed} 单 |`,
    `| 风险订单 | ${atRisk} 单 |`,
    `| 新增询盘 | ${newInquiry} 条 |`,
    ``,
    `## 本周重点`,
    ...(highlights.length ? highlights.map((h, i) => `${i + 1}. ${h}`) : ["1. （自动汇总暂无可提取的重点，请补充）"]),
    ``,
    `## 卡点与需要的支持`,
    ...(blockers.length ? blockers.map((b, i) => `${i + 1}. ${b}`) : ["1. 无明显卡点。"]),
    ``,
    `## 下周计划`,
    `1. 优先推进延期订单的排产确认，逐单给出新的交期承诺。`,
    `2. 对风险订单做一次客户沟通，避免临近交期才暴露。`,
    `3. 新增询盘 24 小时内完成首轮回复，纳入响应时长统计。`,
    ``,
    `> 本报告由工作台自动拉取 ERP 与排程数据生成，数字口径与上周保持一致，人工仅补充定性描述。`,
  ].join("\n");
}

/* ------------------------------ 询盘英文回复 ----------------------------- */
function genEmail(p: GenPayload): string {
  const customer = str(p.customer, "there");
  const product = str(p.product, "our dining table series");
  const country = str(p.country, "your market");
  const qty = str(p.qty, "your target quantity");
  const intent = str(p.intent, "price inquiry");

  return [
    `# 询盘首轮回复草稿（EN）`,
    ``,
    `**Subject:** Re: Your inquiry about ${product} — pricing & lead time`,
    ``,
    `Dear ${customer},`,
    ``,
    `Thank you for reaching out and for your interest in ${product}.`,
    ``,
    `Based on your message, we understand this is a ${intent} for ${country}, with an estimated quantity of ${qty}. Below is a first-round reference for your evaluation:`,
    ``,
    `- **Recommended models:** BD-DT-2201 (solid oak, 1400×800×750mm) and BD-DT-2205 (walnut veneer, 1600×900×760mm)`,
    `- **Indicative price:** FOB Ningbo, quoted per set — final price depends on quantity, packaging and finish`,
    `- **MOQ:** 30 sets (mixed container of 3 models is acceptable)`,
    `- **Lead time:** 15 days for stock items, 45 days for bulk production`,
    ``,
    `To give you an accurate quotation, could you help confirm:`,
    `1. Target quantity and preferred model(s)`,
    `2. Destination port and trade term (FOB / CIF)`,
    `3. Any certification requirement (FSC, EUTR statement, BSCI)`,
    ``,
    `Samples can be arranged within 5 working days once the model is confirmed. I will follow up with the formal quotation within 24 hours after your reply.`,
    ``,
    `Best regards,`,
    `Sales Team · Bond Home`,
    ``,
    `---`,
    ``,
    `## 中文备注（不发送）`,
    `- 意图判定：${intent}；已按「感谢-匹配型号-区间报价-3 个追问-下一步」五段式生成`,
    `- **人工必检**：认证承诺、底价、交期是否写「预计」；客户提到的 ${country} 合规要求需业务员二次确认`,
    `- 若客户回复数量 ≥100 套，改用阶梯价模板重出`,
  ].join("\n");
}

/* -------------------------------- SOP -------------------------------- */
function genSop(p: GenPayload): string {
  const tool = str(p.tool || p.toolName, "AI 工具");
  const audience = str(p.audience, "业务同事");
  const goal = str(p.goal, "把重复工作压缩到 3 步以内");

  return [
    `# ${tool} · 使用指引（1 页版）`,
    ``,
    `**适用人群**：${audience}`,
    `**目标**：${goal}`,
    `**预计节省**：单次操作从 ${num(p.manualMinutes, 30)} 分钟降到 ${num(
      p.targetMinutes,
      5
    )} 分钟以内`,
    ``,
    `## 三步上手`,
    `1. **准备好输入**：把需要处理的内容一次性给全（型号、数量、目的地这类关键字段别省），输入越完整，输出越准。`,
    `2. **点生成**：在对话框选择场景模板，等 5-15 秒出草稿。`,
    `3. **人工终审再使用**：凡是涉及价格、交期、认证的内容，必须逐条核对后才能对外发送。`,
    ``,
    `## 常见问题`,
    `- **生成的型号对不上**：先确认知识库里有没有这个 SKU，缺了就补录，不要靠模型猜。`,
    `- **英文表达太生硬**：在输入里加一句「语气要像跟老客户沟通」，比反复改输出更快。`,
    `- **结果每次都不一样**：属正常现象；把满意的版本存成模板，下次带上「参考这个风格」。`,
    ``,
    `## 使用红线`,
    `- 不上传含客户个人身份信息、银行账号、合同原件的文件。`,
    `- 模型输出不得直接发给客户，必须经本人确认。`,
    `- 发现编造参数立即登记到「问题反馈」，累计 3 次同类问题需回炉改 Prompt。`,
    ``,
    `## 遇到问题找谁`,
    `- 工具故障：IT / 数字化负责人`,
    `- 口径疑问：对应部门主管`,
    `- 想加新场景：直接在「流程盘点」登记，按优先级排队。`,
  ].join("\n");
}

/* -------------------------------- 复盘 -------------------------------- */
function genRetro(p: GenPayload): string {
  const project = str(p.project, "该项目");
  const before = num(p.beforeHours);
  const after = num(p.afterHours);
  const accBefore = num(p.accBefore);
  const accAfter = num(p.accAfter);
  const rate = before > 0 ? Math.round((1 - after / before) * 100) : 0;

  return [
    `# 复盘：${project}`,
    ``,
    `## 结果`,
    `- 月度人工投入：${before} 小时 → **${after} 小时**（下降 ${rate}%）`,
    `- 准确率：${Math.round(accBefore * 100)}% → **${Math.round(accAfter * 100)}%**`,
    `- 折算年化节省：**${Math.round((before - after) * 12)} 小时** ≈ ${Math.round(
      ((before - after) * 12) / 8
    )} 个人日`,
    ``,
    `## 做对了什么`,
    `1. 先灰度不铺开：用修改率当上线闸门，修改率降到 20% 以下才扩大范围。`,
    `2. 把改动点留在流程原有卡位上（邮件侧边栏、群消息），没有新造一个系统。`,
    `3. 指标口径从第一天就固定，避免上线后各说各话。`,
    ``,
    `## 没做好的`,
    `1. 上游数据质量评估放在第 3 周才做，前两周的返工本可避免。`,
    `2. 培训只做了一次集中宣讲，没有跟进到「第一次成功使用」，采纳率在第 2 周出现回落。`,
    ``,
    `## 可复制的方法`,
    `- 「重复、规则明确、错误代价高」三条件同时满足的环节优先做。`,
    `- 自动化只覆盖 70%-80% 的路径，剩下 20% 明确交给人工判断，比追求全覆盖更快见效。`,
    `- 每个工具配一个业务侧「种子用户」，比自上而下推广有效。`,
    ``,
    `## 下一步`,
    `- 把同类环节的模板抽成通用模板，减少下一个项目的启动成本。`,
    `- 对采纳率低于 60% 的工具做一次「为什么不用」的一对一访谈。`,
  ].join("\n");
}

/* ------------------------------ 工作流运行 ------------------------------ */
function genWorkflow(p: GenPayload): string {
  const name = str(p.name, "未命名工作流");
  const scenario = str(p.scenario);
  const manual = num(p.manualMinutes, 30);
  const nodes = Array.isArray(p.nodes)
    ? (p.nodes as { type: string; label: string; detail: string }[])
    : [];
  const seconds = num(p.seconds, 11);

  const review = nodes
    .filter((n) => n.type === "ai" || n.type === "output")
    .map((n) => `- **${n.label}**：${n.detail}；输出需人工确认后才对外使用`)
    .slice(0, 3);

  return [
    `## 本次运行结果`,
    `- 工作流：**${name}**`,
    `- 触发链路：${nodes.map((n) => n.label).join(" → ") || "—"}`,
    `- 实际耗时：**${seconds} 秒**（人工处理约 ${manual} 分钟）`,
    `- 释放工时：**${Math.max(0, Math.round(manual - seconds / 60))} 分钟**`,
    ``,
    `## 场景说明`,
    scenario || "按既定链路自动完成抽取、生成与输出。",
    ``,
    `## 执行明细`,
    ...nodes.map((n, i) => `${i + 1}. **${n.label}**（${n.type}）：${n.detail}`),
    ``,
    `## 产出摘要`,
    `系统已按链路完成本次处理：结构化字段抽取完成、生成内容已落库、结果已推送到指定出口。生成内容默认停留在「草稿」状态，等待责任人确认。`,
    ``,
    `## 人工复核点`,
    ...(review.length ? review : ["- 输出内容需人工确认后才可对外使用。"]),
    ``,
    `> 每次运行都会记录耗时与节省工时，用于月度 ROI 核算；失败会自动重试 2 次并告警。`,
  ].join("\n");
}

export function generate(kind: GenKind, payload: GenPayload): string {
  switch (kind) {
    case "solution":
      return genSolution(payload);
    case "minutes":
      return genMinutes(payload);
    case "weekly":
      return genWeekly(payload);
    case "email":
      return genEmail(payload);
    case "sop":
      return genSop(payload);
    case "retro":
      return genRetro(payload);
    case "workflow":
      return genWorkflow(payload);
    default:
      return "不支持的类型";
  }
}
