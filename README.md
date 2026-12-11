# FlowPilot · AI 工作流赋能平台

> 面向外贸 / 制造企业的「AI 落地中台」：把**流程盘点 → 方案选型 → 自动化编排 → 知识库 → 培训推广 → 复盘**串成一条闭环，
> 每一步都有可量化的工时与成本口径。

这是一个为 **AI 训练师 / AI 产品经理（企业 AI 落地）** 岗位准备的实战作品：
它不是又一个 ChatGPT 套壳，而是一个**把 AI 真正塞进业务流程**的管理系统 —— 先量化清楚哪些环节值得做，
再做方案、跑起来、教会人用、最后用数据证明效果。

**在线体验**：https://flowpilot-wheat-iota.vercel.app
**代码仓库**：https://github.com/auulb/flowpilot

> 无需注册登录，打开即用；未配置模型 Key 时自动降级到内置规则引擎，全流程仍可完整演示（页面右上角会标注当前模式）。

---

## 一、为什么做这个

企业做 AI 落地最常见的失败不是「模型不行」，而是：

1. **不知道从哪开始** —— 谁都说自己忙，但没人量化过忙在哪个环节、值不值得自动化；
2. **做了没人用** —— 工具上线即巅峰，两周后回到 Excel；
3. **说不清效果** —— 汇报时只能说「效率提升明显」，拿不出小时数和金额。

FlowPilot 的设计就是对着这三个问题来的：

| 问题 | 对应设计 |
| --- | --- |
| 不知道从哪开始 | 「流程盘点」把每个环节折算成 **月工时 × 标准化程度 × 出错风险**，输出 0-100 优先级评分 |
| 做了没人用 | 「培训中心」跟踪**采纳率**与考核通过率，采纳停滞的条目会被标出来 |
| 说不清效果 | 全站统一口径：释放工时 → 人力成本 → 年化，看板与复盘页同源计算 |

---

## 二、功能地图（7 个模块，全部可交互）

| 模块 | 做什么 | 关键设计 |
| --- | --- | --- |
| **总览看板** | 释放工时趋势、部门工时分布、落地健康度、优先处理清单 | 覆盖率 = 已释放工时 / 全部可盘点工时；金额按组织参数折算 |
| **流程盘点** | 登记环节，自动算优先级评分与推荐技术路线 | 边填边算：录入时实时看到评分、月工时、推荐路线 |
| **AI 方案库** | 每个环节的方案卡：选型依据、备选路线、实施步骤、验收指标、风险对策 | 「生成完整方案卡」由模型补全，可一键复制进汇报文档 |
| **自动化工作台** | 5 节点链路可视化（触发→抽取→AI→处理→输出），可立即运行并沉淀运行记录 | 运行产出带「人工复核点」，明确哪里必须人来把关 |
| **知识库** | 文档切片、关键词+IDF 检索、带引用来源的问答 | 答案必须标注来源文档；检索明细展示相关度，避免黑箱 |
| **培训中心** | SOP 三步指引、采纳率进度、考核通过率、使用红线 | 通过率 < 70% 自动标记「需重写指引」 |
| **项目复盘** | 前后工时 / 准确率对比、可复制方法沉淀、年化折算 | 复盘摘要结构化生成：结果→做对了什么→没做好→可复制→下一步 |

### 界面

| 总览看板 | 流程盘点 |
| --- | --- |
| ![总览看板](docs/screenshots/01-dashboard.png) | ![流程盘点](docs/screenshots/02-discovery.png) |

| AI 方案库 | 自动化工作台 |
| --- | --- |
| ![方案库](docs/screenshots/03-solutions.png) | ![工作台](docs/screenshots/04-workflows.png) |

> 完整截图见 [`docs/screenshots/`](docs/screenshots)，岗位对照表见 [`docs/JD-mapping.md`](docs/JD-mapping.md)。

配套：**设置页** 可调组织参数（月工时、人力成本、模型单价），支持数据导出 / 导入 / 一键恢复演示数据。

> 演示数据是一套完整的外贸家具企业场景（14 个业务环节、6 个部门、5 份方案、4 条工作流、5 份知识文档）。
> 首次打开即为可用状态，不需要注册、不需要初始化。

---

## 三、技术栈与架构

```
Next.js 16（App Router） + React 19 + TypeScript + Tailwind CSS
├── 表现层    src/app/*           7 个业务页面，全部 Client Component
├── 组件层    src/components     AppShell / 图表 / Markdown 渲染 / UI 原子组件
├── 领域层    src/lib            评分模型、指标计算、检索、生成器、类型定义
└── 服务端    src/app/api/ai/*   Route Handler：模型调用 + 检索 + 降级
```

**几个关键取舍（面试时可以直接讲）：**

1. **双模式生成**：`/api/ai/generate` 优先调用大模型；没有配置 `AI_API_KEY` 时自动降级到
   `src/lib/generator.ts` 的规则引擎。好处是：面试官打开链接就能用（不用我提供 Key），
   同时代码里保留了真实接入路径。
2. **Key 不进浏览器**：所有模型调用都在 Route Handler 里发生，前端只拿结果。
3. **不引入向量数据库**：内部文档量级在千条以内，中文 2-gram + IDF 关键词打分已经够用，
   而且零成本、零延迟、可解释（能显示每个片段的相关度）。
   `src/lib/rag.ts` 顶部注明了「超过 3000 条应换向量检索」的边界。
4. **不用付费数据库**：数据存浏览器 `localStorage`，通过 `useSyncExternalStore` 做订阅，
   支持导出 JSON 换设备迁移。要升级成多人协作时，只需替换 `src/lib/store.ts` 的读写实现
   （换成 Supabase / Neon 免费 Postgres 即可），页面层不用改。
5. **评分模型是规则而非模型**：优先级评分必须是**可解释、可复算**的，否则业务部门不会认。
   大模型只负责写方案文案，不负责打分。

### 优先级评分口径

```
月工时   = 月频次 × 单次耗时 / 60
标准化系数 = 0.45 + 0.55 × 标准化程度(0-1)
出错放大 = 1 + 出错率(0-1) × 0.9
评分     = min(100, round(√(月工时 × 标准化系数 × 出错放大) × 13))
```

开根号是为了压缩极端值（一个月 200 小时的环节不该把其他环节全压成个位数），
乘 13 是让常见量级（20-60 小时/月）落在 45-90 分区间，便于排序。

---

## 四、本地运行

```bash
# Node 20+
npm install
npm run dev          # http://localhost:3000

# 生产构建
npm run build && npm start
```

可选：接入真实大模型（不接也能完整演示）

```bash
cp .env.example .env.local
# 填入 AI_API_KEY（DeepSeek / Moonshot / 通义 / OpenAI 任意兼容接口）
```

---

## 五、部署到 GitHub + Vercel

```bash
git init
git add .
git commit -m "feat: FlowPilot AI 工作流赋能平台"
git branch -M main
git remote add origin https://github.com/<你的账号>/flowpilot.git
git push -u origin main
```

1. 打开 [vercel.com](https://vercel.com) → **Add New → Project** → 选择该仓库；
2. Framework Preset 会自动识别为 **Next.js**，无需改动构建命令；
3. （可选）在 **Environment Variables** 里添加 `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL`；
4. 点 **Deploy**，约 1 分钟拿到 `https://xxx.vercel.app`。

**成本**：Vercel Hobby 免费额度足够；不需要数据库、不需要对象存储、不需要任何付费服务。
若之后要做多端同步，接 Supabase / Neon 的免费 Postgres 即可，改动只在 `src/lib/store.ts`。

---

## 六、目录结构

```
src/
├── app/
│   ├── page.tsx                总览看板
│   ├── discovery/page.tsx      流程盘点
│   ├── solutions/page.tsx      AI 方案库
│   ├── workflows/page.tsx      自动化工作台
│   ├── knowledge/page.tsx      知识库
│   ├── enablement/page.tsx     培训中心
│   ├── retro/page.tsx          项目复盘
│   ├── settings/page.tsx       设置
│   └── api/ai/{generate,chat,status}/route.ts
├── components/                 AppShell、图表、Markdown、UI 组件、图标
└── lib/
    ├── types.ts                领域模型
    ├── seed.ts                 演示数据（外贸家具场景）
    ├── scoring.ts              评分 / 选型规则
    ├── metrics.ts              指标聚合
    ├── rag.ts                  切片检索
    ├── generator.ts            离线生成器（6 类模板 + 工作流运行报告）
    ├── llm.ts                  OpenAI 兼容调用
    ├── store.ts                localStorage 状态层
    └── format.ts               格式化
```

---

## 七、已知边界（诚实说明）

- 数据存在浏览器本地，**换设备不同步**；多人协作需要接真实数据库（已在 `store.ts` 留好替换点）。
- 检索是关键词 + IDF，**不做语义匹配**，问法差异大时召回会下降（已在上限处注明切换条件）。
- 工作流是**可视化示意 + 运行产出模拟**，没有真的执行 n8n / RPA；真实落地时这一层对接编排引擎。
- 演示数据中的数值为示例，不代表任何真实企业。

---

## 八、下一步可以做的

1. 接 Supabase：多端同步 + 简单的角色权限（业务员只看本部门）。
2. 工作流节点真正可编辑（拖拽排序、条件分支），并导出为 n8n JSON。
3. 知识库加向量检索与「答案纠错」回流。
4. 看板加「本周 vs 上周」对比与异常告警。
