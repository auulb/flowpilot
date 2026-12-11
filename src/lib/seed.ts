import type { Database, ProcessTask } from "./types";
import { expectedSaveHours, priorityScore, recommendTrack } from "./scoring";

const T = (d: string) => new Date(d).toISOString();

const tasks: ProcessTask[] = [
  {
    id: "t01",
    name: "客户询盘邮件首轮回复",
    dept: "外贸业务",
    owner: "李婷",
    freq: 260,
    minutes: 14,
    errorRate: 0.22,
    standard: 0.62,
    tools: ["企业邮箱", "Excel 询盘登记表"],
    painPoints:
      "每个询盘都要人工判断客户类型、产品线、MOQ 和报价区间，英文表达不统一；旺季一天 30 多封，回复慢导致丢单。",
    status: "live",
    createdAt: T("2026-09-12"),
  },
  {
    id: "t02",
    name: "FOB/CIF 报价单制作",
    dept: "外贸业务",
    owner: "李婷",
    freq: 120,
    minutes: 25,
    errorRate: 0.18,
    standard: 0.78,
    tools: ["Excel 报价模板", "ERP 成本表", "PDF"],
    painPoints: "同一套成本要按客户国家、汇率、包装方式重算 4 遍，公式容易拉错行。",
    status: "live",
    createdAt: T("2026-09-12"),
  },
  {
    id: "t03",
    name: "订单跟进周报汇总",
    dept: "外贸业务",
    owner: "陈默",
    freq: 4,
    minutes: 95,
    errorRate: 0.12,
    standard: 0.7,
    tools: ["ERP", "生产排程表", "Excel"],
    painPoints: "要挨个问生产、质检、船务要进度，再手工拼成周报，每周五下午基本被占满。",
    status: "piloting",
    createdAt: T("2026-09-20"),
  },
  {
    id: "t04",
    name: "展会/询盘客户资料整理入 CRM",
    dept: "外贸业务",
    owner: "王倩",
    freq: 3,
    minutes: 160,
    errorRate: 0.3,
    standard: 0.55,
    tools: ["名片扫描件", "Excel", "CRM"],
    painPoints: "展会后几百张名片和现场记录要逐条录入，字段缺失、国家写法不统一，重复客户识别靠肉眼。",
    status: "pending",
    createdAt: T("2026-09-24"),
  },
  {
    id: "t05",
    name: "Amazon Listing 多语言翻译与优化",
    dept: "跨境运营",
    owner: "周雨",
    freq: 60,
    minutes: 30,
    errorRate: 0.25,
    standard: 0.6,
    tools: ["Amazon 后台", "翻译工具", "Excel"],
    painPoints: "标题/五点/长描述要同时出英德法西四版，机翻后语句不通，关键词埋得不自然。",
    status: "live",
    createdAt: T("2026-09-18"),
  },
  {
    id: "t06",
    name: "竞品价格与评论日报采集",
    dept: "跨境运营",
    owner: "周雨",
    freq: 30,
    minutes: 40,
    errorRate: 0.2,
    standard: 0.9,
    tools: ["Amazon 前台", "竞品清单", "Excel"],
    painPoints: "每天手动翻 20 个竞品链接抄价格、BSR、差评关键词，纯机械操作且容易漏。",
    status: "live",
    createdAt: T("2026-09-18"),
  },
  {
    id: "t07",
    name: "客户差评/售后邮件多语言回复",
    dept: "跨境运营",
    owner: "徐蕾",
    freq: 150,
    minutes: 12,
    errorRate: 0.28,
    standard: 0.5,
    tools: ["后台站内信", "邮件"],
    painPoints: "差评回复要兼顾平台合规话术和安抚情绪，新人写出来要么认错过度要么激化矛盾。",
    status: "piloting",
    createdAt: T("2026-10-02"),
  },
  {
    id: "t08",
    name: "供应商比价表整理",
    dept: "采购",
    owner: "张卫",
    freq: 18,
    minutes: 55,
    errorRate: 0.32,
    standard: 0.82,
    tools: ["微信", "Excel", "ERP"],
    painPoints: "三家以上供应商的报价散在微信和邮件里，规格口径不一致，人工对齐后经常比错单位。",
    status: "live",
    createdAt: T("2026-09-26"),
  },
  {
    id: "t09",
    name: "物料交期跟踪与催货提醒",
    dept: "采购",
    owner: "张卫",
    freq: 22,
    minutes: 45,
    errorRate: 0.26,
    standard: 0.75,
    tools: ["ERP", "微信", "交期表"],
    painPoints: "靠人记到期日，漏催一次就影响整条产线；催货话术每次重写。",
    status: "piloting",
    createdAt: T("2026-10-06"),
  },
  {
    id: "t10",
    name: "供应商月度对账",
    dept: "财务",
    owner: "赵敏",
    freq: 12,
    minutes: 110,
    errorRate: 0.35,
    standard: 0.88,
    tools: ["ERP", "对账单", "银行流水"],
    painPoints: "发票、入库单、付款记录三方核对，差异要逐条查，一个季度能磨掉 4 个人日。",
    status: "pending",
    createdAt: T("2026-10-08"),
  },
  {
    id: "t11",
    name: "出口退税资料归集",
    dept: "财务",
    owner: "赵敏",
    freq: 6,
    minutes: 180,
    errorRate: 0.3,
    standard: 0.7,
    tools: ["报关单", "发票", "共享盘"],
    painPoints: "报关单、进项票、箱单要按票号配对，缺件发现得晚就直接压退税周期。",
    status: "pending",
    createdAt: T("2026-10-11"),
  },
  {
    id: "t12",
    name: "产品图批量改尺寸与加水印",
    dept: "设计",
    owner: "孙悦",
    freq: 24,
    minutes: 70,
    errorRate: 0.15,
    standard: 0.95,
    tools: ["PS", "图片素材库"],
    painPoints: "每个平台上架规格不同，纯重复劳动，旺季一天要处理 80 张图。",
    status: "live",
    createdAt: T("2026-09-30"),
  },
  {
    id: "t13",
    name: "会议纪要整理与行动项跟踪",
    dept: "行政人事",
    owner: "何静",
    freq: 16,
    minutes: 45,
    errorRate: 0.24,
    standard: 0.65,
    tools: ["录音", "Word", "微信群"],
    painPoints: "1 小时会议要花 45 分钟整理，行动项散在群里没人跟，下次开会先花 20 分钟对齐上次的事。",
    status: "live",
    createdAt: T("2026-09-14"),
  },
  {
    id: "t14",
    name: "新员工入职材料与培训排期",
    dept: "行政人事",
    owner: "何静",
    freq: 5,
    minutes: 120,
    errorRate: 0.2,
    standard: 0.6,
    tools: ["入职清单", "Excel", "企业微信"],
    painPoints: "每来一个人就要重发一遍资料包、重排一遍培训，交接给用人部门时信息经常缺项。",
    status: "pending",
    createdAt: T("2026-10-14"),
  },
];

function makeSolution(
  taskId: string,
  o: {
    goal: string;
    baseline: string;
    steps: { title: string; detail: string; days: number }[];
    accuracyTarget: number;
    risks: { risk: string; fix: string }[];
    stack: string[];
    status: "draft" | "piloting" | "live";
    monthlySaveHours?: number;
  }
) {
  const t = tasks.find((x) => x.id === taskId)!;
  const rec = recommendTrack(t);
  return {
    id: `s_${taskId}`,
    taskId,
    taskName: t.name,
    dept: t.dept,
    track: rec.track,
    alternatives: rec.alternatives,
    goal: o.goal,
    baseline: o.baseline,
    steps: o.steps,
    monthlySaveHours: o.monthlySaveHours ?? expectedSaveHours(t),
    accuracyTarget: o.accuracyTarget,
    risks: o.risks,
    stack: o.stack,
    status: o.status,
    createdAt: T("2026-10-20"),
  };
}

const solutions = [
  makeSolution("t01", {
    goal: "询盘首轮回复从平均 6 小时压到 15 分钟内，英文表达统一到品牌口径。",
    baseline: "人工逐封阅读 → 查产品参数 → 套模板 → 手动改价格区间，月均 60.7 小时。",
    steps: [
      { title: "沉淀 8 类询盘意图标签", detail: "把近 300 封询盘聚类成：询价/索样/账期/认证/物流/定制/售后/无效，确定每类的标准应答结构。", days: 1 },
      { title: "建产品参数知识库", detail: "把主力 SKU 的材质、尺寸、MOQ、认证、包装体积录入知识库，作为 Prompt 的检索来源。", days: 1.5 },
      { title: "写结构化 Prompt + 输出校验", detail: "固定输出：客户画像判断 / 报价区间 / 3 个追问问题 / 英文回复正文，强制引用知识库字段。", days: 1 },
      { title: "灰度 3 名业务员试用两周", detail: "只生成草稿不自动发送，记录人工修改率，修改率 >30% 的意图标签回炉重写 Prompt。", days: 2 },
      { title: "接入邮箱侧边栏正式上线", detail: "在邮件客户端用模板一键生成，业务员改完即发，保留人工终审。", days: 1 },
    ],
    accuracyTarget: 0.88,
    risks: [
      { risk: "模型编造认证/材质信息导致承诺风险", fix: "Prompt 强制只允许引用知识库字段，缺失即输出“需人工确认”，并在界面上标红。" },
      { risk: "业务员不信任、绕过工具", fix: "先做“草稿模式”，把节省的时间直接体现在日报里，用同组对比说服。" },
    ],
    stack: ["DeepSeek / GPT-4o mini", "内部产品知识库", "邮件模板 + 一键生成"],
    status: "live",
  }),
  makeSolution("t02", {
    goal: "报价单从 25 分钟/份降到 5 分钟以内，公式错误率归零。",
    baseline: "手工复制成本表 → 按国家改运费系数 → 换算汇率 → 导出 PDF，月均 50 小时。",
    steps: [
      { title: "把报价逻辑固化成参数表", detail: "国家/贸易术语/包装方式/汇率四个维度做成参数表，替代散落的 Excel 公式。", days: 1 },
      { title: "Python 计算内核", detail: "一份输入 JSON（SKU、数量、国家、条款）输出报价明细 + 毛利校验，毛利率低于 18% 直接告警。", days: 2 },
      { title: "生成 PDF 模板", detail: "用统一模板渲染，中文合同条款与英文报价分离，避免改一处漏一处。", days: 1 },
      { title: "与业务员并行跑 30 单", detail: "新旧两套结果逐单比对，差异全部追到根因后切换。", days: 1.5 },
    ],
    accuracyTarget: 0.99,
    risks: [
      { risk: "汇率与运费系数过期", fix: "参数表加生效日期，超过 7 天未更新在生成时弹提示。" },
      { risk: "特殊客户临时改条款", fix: "保留手工覆盖字段，覆盖记录留痕用于下次复盘。" },
    ],
    stack: ["Python + Jinja2", "参数化 Excel", "PDF 模板"],
    status: "live",
  }),
  makeSolution("t03", {
    goal: "周报从 95 分钟手拼变成 8 分钟审阅。",
    baseline: "跨 3 个部门要进度 → 汇总 Excel → 写文字，每周 1.5 小时。",
    steps: [
      { title: "定义周报字段与数据源", detail: "订单号、当前工序、计划/实际完工日、卡点原因、下周计划，锁定 ERP 与排程表两个数据源。", days: 1 },
      { title: "n8n 定时拉取 + 差异比对", detail: "每周五 14:00 自动拉取，与上周对比生成“进度正常/延期/风险”三色标记。", days: 2 },
      { title: "大模型生成管理摘要", detail: "只喂结构化差异数据，让它写 5 条以内的风险摘要，不允许自由发挥。", days: 1 },
    ],
    accuracyTarget: 0.9,
    risks: [
      { risk: "ERP 数据本身不准", fix: "先做一周数据体检，把字段缺失率降到 5% 以下再自动化，否则只是把错误放大。" },
    ],
    stack: ["n8n", "ERP 只读账号", "大模型摘要"],
    status: "piloting",
    monthlySaveHours: 4.2,
  }),
  makeSolution("t05", {
    goal: "四语种 Listing 从 30 分钟/条降到 6 分钟，关键词自然度提升。",
    baseline: "机翻 → 手动润色 → 埋词，每条 30 分钟，月均 30 小时。",
    steps: [
      { title: "建类目关键词库", detail: "按品类整理高转化词、长尾词、禁用词，作为生成时的词表约束。", days: 1 },
      { title: "多语种 Prompt 模板", detail: "一次输出英/德/法/西，限制字数、禁止夸大宣传词、强制包含 3 个核心词。", days: 1 },
      { title: "合规检查清单", detail: "上架前自动扫“best/first/no.1”等违规词并标出。", days: 0.5 },
    ],
    accuracyTarget: 0.92,
    risks: [
      { risk: "小语种质量不稳定", fix: "德语/西语先做人工抽检 20 条，建立可接受样本再放量。" },
    ],
    stack: ["多语种大模型", "关键词库", "合规词表"],
    status: "live",
  }),
  makeSolution("t06", {
    goal: "竞品日报零人工，早 9 点自动推送。",
    baseline: "每天手动翻 20 个链接抄数，40 分钟/天。",
    steps: [
      { title: "锁定竞品监控清单", detail: "ASIN、站点、监控字段（价格/BSR/评分/差评关键词）。", days: 0.5 },
      { title: "定时抓取 + 变化告警", detail: "每日 8:30 抓取，仅输出“有变化”的条目，降价 >10% 或差评激增立即企业微信推送。", days: 2 },
      { title: "周维度趋势汇总", detail: "自动生成价格带分布与差评词云，供选品会使用。", days: 1 },
    ],
    accuracyTarget: 0.95,
    risks: [
      { risk: "反爬与页面改版", fix: "降低频率 + 失败重试 + 连续 3 次失败告警人工介入，不追求 100% 覆盖。" },
    ],
    stack: ["Python + Playwright", "企业微信机器人", "SQLite"],
    status: "live",
  }),
];

const workflows = [
  {
    id: "w01",
    name: "询盘首轮回复助手",
    scenario: "邮件进来 → 识别意图 → 查产品库 → 生成中英双语草稿 → 企业微信提醒业务员审阅",
    dept: "外贸业务" as const,
    nodes: [
      { id: "n1", type: "trigger" as const, label: "邮箱新邮件", detail: "IMAP 监听，仅处理带 inquiry/询价 关键字的邮件" },
      { id: "n2", type: "extract" as const, label: "提取客户信息", detail: "解析公司名、国家、产品、数量、目标价" },
      { id: "n3", type: "ai" as const, label: "意图分类 + 草稿生成", detail: "8 类意图标签 + 引用产品知识库，输出双草稿" },
      { id: "n4", type: "transform" as const, label: "规则校验", detail: "检查是否含认证承诺、价格是否低于底价" },
      { id: "n5", type: "output" as const, label: "推送审阅", detail: "企业微信卡片 + 邮件草稿箱，人工一键发送" },
    ],
    enabled: true,
    monthlyRuns: 260,
    manualMinutes: 14,
    lastRunAt: T("2026-12-11T01:20:00"),
    runs: [
      {
        id: "r1",
        at: T("2026-12-11T01:20:00"),
        status: "success" as const,
        seconds: 9,
        savedMinutes: 11,
        summary: "德国客户询餐桌椅套装，识别为「询价+索样」，已生成英文草稿并标注需确认认证。",
        output:
          "客户画像：德国中型进口商，历史订单 2 笔，偏好 FSC 认证橡木。\n意图：询价（置信 0.93）\n建议动作：先给 FOB 区间 + 主动提样品政策\n风险提示：客户提到 EUTR 合规，需人工确认木材来源证明。",
      },
      {
        id: "r2",
        at: T("2026-12-10T07:41:00"),
        status: "success" as const,
        seconds: 7,
        savedMinutes: 12,
        summary: "美国客户询问 MOQ 与交期，自动匹配常备库存 SKU，回复含 3 个追问问题。",
        output: "意图：询价（MOQ/交期）\n匹配 SKU：BD-DT-2201 / BD-DT-2205（常备库存）\n草稿要点：MOQ 30 套、现货 15 天、批量 45 天。",
      },
    ],
  },
  {
    id: "w02",
    name: "会议纪要 → 行动项",
    scenario: "上传录音转写文本 → 抽取决议与行动项 → 生成纪要 → 同步到群并建待办",
    dept: "行政人事" as const,
    nodes: [
      { id: "n1", type: "trigger" as const, label: "粘贴转写文本", detail: "支持 ASR 文本或手工记录" },
      { id: "n2", type: "extract" as const, label: "切分议题", detail: "按发言人与话题切换切段" },
      { id: "n3", type: "ai" as const, label: "抽取决议 / 行动项", detail: "识别负责人、截止时间、依赖项" },
      { id: "n4", type: "transform" as const, label: "结构化排期", detail: "按截止日期排序，冲突时间标黄" },
      { id: "n5", type: "output" as const, label: "生成纪要 + 待办", detail: "Markdown 纪要 + 待办清单，可复制到企业微信" },
    ],
    enabled: true,
    monthlyRuns: 16,
    manualMinutes: 45,
    lastRunAt: T("2026-12-10T09:05:00"),
    runs: [
      {
        id: "r1",
        at: T("2026-12-10T09:05:00"),
        status: "success" as const,
        seconds: 12,
        savedMinutes: 38,
        summary: "11 月经营会，产出 4 条决议、7 条行动项，其中 2 条负责人待确认。",
        output: "决议：\n1. Q1 主推户外系列，预算 12 万。\n2. 采购部本周锁定 3 家备选木材供应商。",
      },
    ],
  },
  {
    id: "w03",
    name: "供应商比价自动化",
    scenario: "微信/邮件报价 → 标准化抽取 → 统一单位 → 生成比价表与议价建议",
    dept: "采购" as const,
    nodes: [
      { id: "n1", type: "trigger" as const, label: "新报价消息", detail: "微信群文件 + 邮件附件" },
      { id: "n2", type: "extract" as const, label: "读取报价单", detail: "OCR / Excel 解析，抽取规格、单价、起订量、账期" },
      { id: "n3", type: "ai" as const, label: "口径归一", detail: "统一单位与含税口径，识别缺项并自动追问" },
      { id: "n4", type: "transform" as const, label: "多维比价", detail: "总成本（含运费+账期折现）排序" },
      { id: "n5", type: "output" as const, label: "比价表 + 议价建议", detail: "输出 Excel 与 3 条砍价切入点" },
    ],
    enabled: true,
    monthlyRuns: 18,
    manualMinutes: 55,
    lastRunAt: T("2026-12-09T06:30:00"),
    runs: [
      {
        id: "r1",
        at: T("2026-12-09T06:30:00"),
        status: "success" as const,
        seconds: 15,
        savedMinutes: 42,
        summary: "3 家木材供应商，口径归一后 B 家总成本最低，但账期短 30 天。",
        output: "A：单价 1.0 / 账期 60 天 / 总成本指数 100\nB：单价 0.94 / 账期 30 天 / 总成本指数 97\nC：缺 FSC 证书，暂不纳入。",
      },
    ],
  },
  {
    id: "w04",
    name: "竞品价格日报",
    scenario: "每日 8:30 抓取竞品 → 变化检测 → 企业微信推送 → 周维度趋势",
    dept: "跨境运营" as const,
    nodes: [
      { id: "n1", type: "trigger" as const, label: "每日 8:30", detail: "Cron 定时" },
      { id: "n2", type: "extract" as const, label: "抓取 20 个 ASIN", detail: "价格 / BSR / 评分 / 前三差评" },
      { id: "n3", type: "transform" as const, label: "变化检测", detail: "与昨日快照 diff，仅保留变化条目" },
      { id: "n4", type: "ai" as const, label: "异常归因", detail: "降价是否伴随广告位变化，输出一句话判断" },
      { id: "n5", type: "output" as const, label: "推送日报", detail: "企业微信机器人 + 历史入库" },
    ],
    enabled: false,
    monthlyRuns: 30,
    manualMinutes: 40,
    runs: [
      {
        id: "r1",
        at: T("2026-12-08T00:30:00"),
        status: "success" as const,
        seconds: 46,
        savedMinutes: 35,
        summary: "2 个竞品降价 >10%，1 个新增差评关键词「smell」。",
        output: "B0XXXX 降价 12%（$189→$166），疑似清库存；差评新增异味反馈 4 条，建议检查包装防潮。",
      },
    ],
  },
];

const docs = [
  {
    id: "d01",
    title: "主力产品参数库（餐桌椅 / 户外系列）",
    dept: "外贸业务" as const,
    tags: ["产品", "参数", "报价依据"],
    updatedAt: T("2026-12-05"),
    hits: 128,
    chunks: [
      {
        id: "c1",
        text: "BD-DT-2201 实木餐桌：橡木指接板，尺寸 1400×800×750mm，承重 120kg，表面水性漆，FSC 认证可选，MOQ 30 套，20GP 装 68 套。包装后单件体积 0.32CBM，毛重 42kg。",
      },
      {
        id: "c2",
        text: "BD-DT-2205 餐桌：北美黑胡桃贴皮，尺寸 1600×900×760mm，MOQ 20 套，40HQ 装 96 套。交货期现货 15 天，批量生产 45 天。出口欧洲需提供 EUTR 木材来源声明。",
      },
      {
        id: "c3",
        text: "BD-OD-1102 户外藤编椅：PE 仿藤 + 铝合金骨架，可堆叠 4 张，单椅承重 150kg，防晒等级 UV50+，MOQ 100 张，适用 -20℃~60℃。盐雾测试 480 小时合格。",
      },
      {
        id: "c4",
        text: "报价口径：所有报价默认 FOB 宁波/上海，不含目的港费用；含税价需另加 13% 增值税；付款条件标准为 30% 定金 + 70% 见提单副本。",
      },
    ],
  },
  {
    id: "d02",
    title: "外贸业务标准话术与合规红线",
    dept: "外贸业务" as const,
    tags: ["话术", "合规", "询盘"],
    updatedAt: T("2026-11-28"),
    hits: 94,
    chunks: [
      {
        id: "c1",
        text: "询盘首轮回复结构：①感谢并确认需求 ②给出 1-2 个匹配型号与关键参数 ③报价区间（不给最终价）④主动提出 3 个澄清问题（数量/目的地/认证要求）⑤明确下一步时间点。全文控制在 180 词以内。",
      },
      {
        id: "c2",
        text: "合规红线：不得承诺未取得的认证（FSC、BSCI、CE）；不得对交期做绝对承诺，须写「预计」并注明受原材料影响；不得在首轮报价中给出底价；不得使用 best quality / No.1 等绝对化用语。",
      },
      {
        id: "c3",
        text: "常见异议处理：价格高 → 用单位体积装载量与使用寿命折算单次使用成本；交期长 → 提供分批出货方案；MOQ 高 → 提供混柜方案（同一系列可拼 3 个型号）。",
      },
    ],
  },
  {
    id: "d03",
    title: "跨境平台运营规范（Amazon / Wayfair）",
    dept: "跨境运营" as const,
    tags: ["运营", "listing", "合规"],
    updatedAt: T("2026-11-20"),
    hits: 61,
    chunks: [
      {
        id: "c1",
        text: "Listing 标题公式：品牌 + 核心品类词 + 材质 + 关键尺寸 + 使用场景 + 数量，总长不超过 200 字符，前 80 字符必须包含 2 个核心搜索词。禁用词：best seller、free shipping、100% guarantee。",
      },
      {
        id: "c2",
        text: "五点描述要求：每点以动词开头，控制在 200 字符内；第 1 点讲核心卖点，第 2 点讲材质与工艺，第 3 点讲尺寸与安装，第 4 点讲场景，第 5 点讲售后与保修。",
      },
      {
        id: "c3",
        text: "差评回复模板：先共情（理解您的失望）→ 说明原因（不推责）→ 给出具体解决方案（补发/退款/换货）→ 提供联系方式 → 承诺改进。禁止与客户争辩、禁止要求删评。",
      },
    ],
  },
  {
    id: "d04",
    title: "采购比价与供应商准入规则",
    dept: "采购" as const,
    tags: ["采购", "比价", "准入"],
    updatedAt: T("2026-11-15"),
    hits: 47,
    chunks: [
      {
        id: "c1",
        text: "比价必须统一到「含税到厂总成本」口径：单价 + 运费 + 包装 + 账期折现（月息按 0.6% 计）。至少 3 家有效报价方可进入议价，缺项报价视为无效。",
      },
      {
        id: "c2",
        text: "供应商准入四证：营业执照、木材来源合法证明（FSC/PEFC 或 EUTR 声明）、环评或排污许可、近一年质量抽检记录。四证不全不得下单，可走「试单 1 柜」特批流程。",
      },
      {
        id: "c3",
        text: "账期规则：月采购额 50 万以上可谈 60 天，20-50 万为 45 天，20 万以下默认 30 天或款到发货。首次合作一律预付 30%。",
      },
    ],
  },
  {
    id: "d05",
    title: "行政人事 SOP 合集（会议 / 入职 / 报销）",
    dept: "行政人事" as const,
    tags: ["SOP", "会议", "入职"],
    updatedAt: T("2026-12-01"),
    hits: 39,
    chunks: [
      {
        id: "c1",
        text: "会议纪要规范：会后 4 小时内发出；结构为「议题-结论-行动项（负责人/截止日）」；每条行动项必须有一个具名负责人，无负责人的事项一律标记为「待定」并在下次会议首先确认。",
      },
      {
        id: "c2",
        text: "新员工入职清单：入职登记表、身份证/学历复印件、劳动合同 2 份、保密协议、工牌门禁、邮箱与企业微信开通、办公用品、导师分配、7 天/30 天两次面谈。缺项由 HR 在入职当日 18:00 前补齐。",
      },
      {
        id: "c3",
        text: "报销流程：发票拍照上传 → 部门负责人审批（≤2000 元）→ 财务复核 → 每周三、周五集中付款。差旅需提前提交行程单，超标部分需总经理特批。",
      },
    ],
  },
];

const trainings = [
  {
    id: "tr1",
    title: "询盘回复助手：3 步生成合规草稿",
    dept: "外贸业务" as const,
    audience: "外贸业务员（8 人）",
    sop: [
      "打开邮件，点击右侧「生成草稿」按钮",
      "核对系统识别的客户意图与匹配型号，错误则手动改选",
      "检查是否有红色风险提示（认证/底价/交期承诺）",
      "按需微调语气后发送，每周五花 5 分钟标记一次「草稿是否被大改」",
    ],
    status: "已完成" as const,
    targetPeople: 8,
    adoptedPeople: 7,
    quizPassRate: 0.88,
  },
  {
    id: "tr2",
    title: "报价单工具：参数表怎么填",
    dept: "外贸业务" as const,
    audience: "外贸业务员 + 跟单（11 人）",
    sop: [
      "在参数表选择国家与贸易术语，不要手改公式",
      "填 SKU、数量、包装方式三项即可生成",
      "毛利率低于 18% 会弹告警，需主管确认后再发客户",
      "每周一更新汇率与运费系数（负责人：陈默）",
    ],
    status: "已完成" as const,
    targetPeople: 11,
    adoptedPeople: 10,
    quizPassRate: 0.91,
  },
  {
    id: "tr3",
    title: "产品知识库：怎么问才准",
    dept: "跨境运营" as const,
    audience: "运营 + 客服（6 人）",
    sop: [
      "提问时带上型号或品类关键词，例如「BD-DT-2205 的装箱量」",
      "答案下方必须看引用来源，无引用时不要直接对外使用",
      "发现答案错误，点「纠错」提交，知识库负责人 2 个工作日内更新",
    ],
    status: "进行中" as const,
    targetPeople: 6,
    adoptedPeople: 4,
    quizPassRate: 0.72,
  },
  {
    id: "tr4",
    title: "会议纪要助手：从录音到行动项",
    dept: "行政人事" as const,
    audience: "各部门助理 + 主管（14 人）",
    sop: [
      "会议结束把转写文本粘进工作台，选择会议类型",
      "生成的行动项逐条确认负责人与截止日，未确认的标「待定」",
      "一键复制到企业微信群，并在群里 @ 到人",
    ],
    status: "进行中" as const,
    targetPeople: 14,
    adoptedPeople: 9,
    quizPassRate: 0.64,
  },
  {
    id: "tr5",
    title: "比价工具：统一口径再看总成本",
    dept: "采购" as const,
    audience: "采购员（4 人）",
    sop: [
      "把供应商报价单拖进工作台，系统自动抽取字段",
      "缺项（含税/运费/账期）会标黄，先补全再比价",
      "看「总成本指数」排序，不只看单价",
      "议价前先看系统给出的 3 条砍价切入点",
    ],
    status: "已完成" as const,
    targetPeople: 4,
    adoptedPeople: 4,
    quizPassRate: 0.95,
  },
  {
    id: "tr6",
    title: "AI 使用红线：哪些事不能交给模型",
    dept: "行政人事" as const,
    audience: "全员",
    sop: [
      "客户合同条款、价格底价、认证承诺必须人工终审",
      "不上传含客户个人信息与银行账号的文件",
      "模型输出不得直接发给客户，必须经业务员确认",
      "发现幻觉（编造型号/参数）立即上报并登记",
    ],
    status: "未开始" as const,
    targetPeople: 43,
    adoptedPeople: 0,
    quizPassRate: 0,
  },
];

const retros = [
  {
    id: "rt1",
    project: "询盘首轮回复助手",
    dept: "外贸业务" as const,
    period: "2026-10 ~ 2026-11（灰度 6 周）",
    beforeHours: 60.7,
    afterHours: 17.2,
    accuracyBefore: 0.71,
    accuracyAfter: 0.89,
    summary:
      "灰度期把「只生成草稿、不自动发送」作为硬约束，人工修改率从 46% 降到 18% 后转正式。首轮响应中位时长由 5.8 小时降至 22 分钟。",
    reusable: [
      "先在「高风险高重复」场景做草稿模式，用修改率当上线闸门",
      "Prompt 里强制要求引用知识库字段，缺失即输出待确认，比事后纠错便宜",
      "把节省时间做成业务员自己的日报数字，比自上而下推广有效",
    ],
    createdAt: T("2026-11-30"),
  },
  {
    id: "rt2",
    project: "竞品价格日报",
    dept: "跨境运营" as const,
    period: "2026-10（4 周试点）",
    beforeHours: 20,
    afterHours: 2.6,
    accuracyBefore: 0.8,
    accuracyAfter: 0.96,
    summary:
      "抓取成功率 96%，页面改版导致连续 2 天失败后加了失败告警。价值不在于省时间，而在于降价 10% 时能当天发现。",
    reusable: [
      "自动化要先定义「什么算异常」，否则只是把噪音推给人",
      "外部页面抓取必须配失败告警与降级方案，不追求 100% 覆盖",
    ],
    createdAt: T("2026-11-08"),
  },
  {
    id: "rt3",
    project: "会议纪要 → 行动项",
    dept: "行政人事" as const,
    period: "2026-11（3 周）",
    beforeHours: 12,
    afterHours: 3.5,
    accuracyBefore: 0.65,
    accuracyAfter: 0.84,
    summary:
      "纪要整理时间下降 70%，但真正的收益是行动项有了唯一出口。第三次复盘起，「上次行动项完成率」成为会议固定第一项。",
    reusable: [
      "工具的产出要落在已有流程的卡点上（群消息 + 待办），不要新开一个系统",
      "要求每条行动项必须有具名负责人，否则工具产出无人认领",
    ],
    createdAt: T("2026-11-22"),
  },
];

export function seedDatabase(): Database {
  return {
    meta: { schemaVersion: 1, updatedAt: "2026-12-01T00:00:00.000Z" },
    org: {
      company: "邦德家居（出口家具）",
      monthlyWorkHours: 176,
      hourlyCost: 65,
      tokenPricePerK: 0.001,
    },
    tasks,
    solutions,
    workflows,
    docs,
    trainings,
    retros,
  };
}

export const SEED_VERSION = 1;

export function sortedTasks(tasks: ProcessTask[]) {
  return [...tasks].sort((a, b) => priorityScore(b) - priorityScore(a));
}
