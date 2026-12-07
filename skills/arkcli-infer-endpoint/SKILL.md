---
name: arkcli-infer-endpoint
version: 1.6.0
description: "火山预置推理点、预置 EP、平台预置推理接入点列表与当前项目可见性查询。arkcli 推理接入点管理与显式 raw CRUD 创建能力。**正向触发：用户明确要求脚本化 / CI / 无护栏 / 原始 raw CRUD 创建 Endpoint 时，必须使用本 skill 的 `arkcli infer endpoint create` 路径，不能切到 `arkcli-deploy`**；模型缺失或只有品牌/家族名时仍留在本 skill，先执行实时有界候选与 0/1/N 澄清，模型未唯一确定前禁止 preview 或创建。本 skill 也负责：模型部署形态/能力查询（`arkcli infer endpoint capability get`——创建 Endpoint 的固定前置，基础模型用 `--model`，自定义模型 `cm-*` 用 `--custom-model-id`，二者互斥）；RPM/TPM 等限流语义咨询与创建/更新时的限流参数契约（RPM 与 TPM 应成对）；对**已有** Endpoint 做获取、列表、启动、停止、删除、更新（文本 RPM/TPM、Fast/Flex TPM、图片 IPM、视频通用/4K 并发与创建 RPM、音频并发/RPM、移除 EP override）；把用户给的 `ep-*` 解析为底层模型（配合 `arkcli resources resolve`，不能把 ep-* 当模型名）；以及在 NotFound 后用当前完整列表 + 历史 usage 判断 ID 是否不完整或仅有历史记录。普通的『创建/新建/部署一个 endpoint』仍走带产品护栏的 arkcli-deploy（`+deploy`），只有用户明确选择上述原始路径才例外。优先使用产品命令 `arkcli infer endpoint ...`，而不是 Raw API。TTS/ASR/语音模型连 raw create 也不要引导，只能转 models search 说明 arkcli 不支持 Endpoint 创建。"
metadata:
  requires:
    bins: ["arkcli"]
  cliHelp: "arkcli infer endpoint --help"
---

# arkcli infer endpoint

**CRITICAL — 显式脚本化 / CI / 无护栏 / 原始 raw CRUD 创建是本 skill 的正向触发，不得因为出现“创建 Endpoint”就转到 `arkcli-deploy`。**

**CRITICAL — 模型候选复用本轮完整结果；截断、空结果的有界恢复统一复用 Deploy 规则。认证/权限失败不重试、不切身份、不修改配置或把凭证写进命令行；其他失败保留原始错误，不盲换命令。**

**CRITICAL — 开始前 MUST 先读取 [`../arkcli-shared/SKILL.md`](../arkcli-shared/SKILL.md)。**

**CRITICAL — 删除单个或批量 Endpoint 前**，必须在选定的 profile 和地域，对每个完整 ID 执行 `arkcli infer endpoint get <endpoint-id> --format json`。确认清单逐项列出 ID、当前状态和动作。对通过订单核查的 `Running` 项写明「目前仍在运行；你确认后，我会先停服，回读为 Stopped 后再永久删除」。只有回读并核对可删条件后，才能报告该项可删除。说明影响时，停服意味着该 ID 将无法接受新的推理请求。涉及在途视频任务或计费，只报告已核实的任务状态、账单或适用规则；未查证的影响写「未核实」。用户只要求核查 EP 和订单时，查询范围限于这两项，影响说明可直接写：「停服后该 ID 无法接收新请求。在途视频任务如何处理、计费及退款影响均未核实。」到此结束影响说明，不追加停费、不退费等推断。对每个确认的运行中 ID 执行 `stop`，再 `get` 同一 ID，核实已进入可删除状态（如 `Stopped`）才执行 `delete`。对已停止的项仍须核对购买方式、订单状态和定时任务；检查通过后跳过 stop。停止失败或无法核实可删状态时，跳过该 ID 并报告原因。详见[删除流程](references/arkcli-infer-endpoint-delete.md)。


**预置推理点**、**预置 EP** 和 **平台预置推理接入点** 均指火山控制台「在线推理 → 预置推理接入点」页签。“我有哪些预置推理点可以用”走当前项目的 `infer_endpoint.inner_describe_model_endpoints`；“我”在这里指项目可见范围。直接按[预置列表查询步骤](references/arkcli-infer-endpoint-list.md)取数，回答中始终附上[火山控制台 · 预置推理接入点](https://console.volcengine.com/ark/region:cn-beijing/endpoint)。每项区分 Model ID 和接入点 ID；资源可见性、健康状态和当前 Key 的实际调用结果分别说明。

启动已有 EP 时使用 `arkcli infer endpoint start <endpoint-id>`。仅已停止的 EP 可手动启动；CLI 按购买方式检查订单，按绑定信息检查模型版本、MLP 服务和基础模型开通状态，再进行服务端预检。用户只问能否启动时，只读核查。命中阻止条件即可说明当前无法启动；只有各项已知条件均通过时，才说明最终结果取决于在线预检。[启动规则](references/arkcli-infer-endpoint-start.md)

订单 `Status=Reclaimed` 表示已回收，会阻止启动。判定 PTU 休眠需要另外两个字段同时成立：`PostStatus` 为 `CreateFailed` 或 `Reclaimed`，且 `PostNoInferReactiveMaxWaitSec` 非零。仅凭订单已回收不能报告休眠。

## 已有接入点的客户端接入故障

用户已有平台 Key、模型和 Endpoint，却在 CC Switch / Claude Code 调用失败时，保留原资源链，按以下三项交付排障结果。

**1. 分开列事实。** 用两行记录“原客户端”与“本次直连测试”：实际 Base URL/协议、Key 来源（仅脱敏身份）、模型位、状态码/错误/RequestId及尚缺项。配置未读取或请求未捕获就写未知。`Running`、Key `Active`、近期用量与另一条 HTTP 200 不能证明用户外部客户端使用同一 Key 或平台侧所有路径正常；只说明本次受测组合的结果。图片测试不能写成视频测试，单次探针没有“复现率最高”的统计意义。

**2. 核对同一条资源链。** Base URL 保留实际 Region/环境，并按客户端文档确认它追加的路径；不要因发现套餐订阅就切换用户的既有平台链路。

| 用户选择的路径 | Anthropic Base URL | Key 来源 |
| --- | --- | --- |
| 已有平台 Key + 文本 Endpoint | `.../api/compatible` | 本次平台普通 Key；模型位保留用户的 `ep-...` 或经核验的完整调用 ID |
| 个人 Agent Plan | `.../api/plan` | `RealAgentPlanPersonal` 专属 Key |
| 个人 Coding Plan | `.../api/coding` | 与 platform 共用普通 Key 池，并核对该用户的套餐准入 |
| 团队 Agent/Coding Plan | 相应 `/api/plan` 或 `/api/coding` | 对应有效席位 Key |

OpenAI `/api/v3` 及套餐 `/v3` 是另一协议入口，不能直接当 Anthropic Base URL。只有用户选择套餐路径时再按 [plans](../arkcli-plans/SKILL.md) 展开，不为诊断切 Profile、轮换 Key 或重建资源。请求未发出、环境变量为空、401、404分别按原报文核查；不把它们都归为“Key失效”。

**3. 给出可验证的下一步。** 先核对用户当前启用配置与新会话 `/status` 显示的 Base URL、Model 和认证来源，只检查凭证是否已赋值，不打印值。客户端模型位/fallback 行为以该版本实际配置或文档为准：“可能 fallback”仍是待核查条件，不能扩大成必然失败或自行补出标题生成等触发场景；直连404也不能代写客户端“完全无响应”。

用户要求且授权真实试调用时，提供一次与原客户端相同协议的最小请求：平台兼容路径为 `POST .../api/compatible/v1/messages`，保留原调用 ID，用 `messages` 和明确的小 `max_tokens` 预算；Key由获准的受控进程注入，不放入聊天、可见argv或日志。记录状态码、非敏感错误/RequestId与实际响应；不要用默认走Responses的`+chat`当作Anthropic链路自证。未获准则交付此检查步骤，标注尚未执行。直连成功而原客户端仍失败时，继续比较实际生效配置、会话和网络/代理，结论保持原故障尚未定位，不承诺换配置必然修好。

## 使用原则

- 推理接入点相关需求优先使用 `arkcli infer endpoint ...`
- 这些命令虽然是标准 CLI 类型，但实现入口仍然来自 `shortcuts/inferendpoint/`
- 只有产品命令无法覆盖时，才回退到 [`../arkcli-api-explorer/SKILL.md`](../arkcli-api-explorer/SKILL.md)
- `infer endpoint create` 成功后会返回 Endpoint `Id`
- 这个 `Id` 应作为后续 `get / start / stop` 的输入，也可以传给 [`../arkcli-code-example/SKILL.md`](../arkcli-code-example/SKILL.md) 生成带真实 `endpoint-id` 的调用示例
- 如果已经通过 `infer endpoint create` 拿到 `Id`，不要再调用 `+deploy` 试图"二次部署"；`+deploy` 本身就是创建 Endpoint 的工作流
- `infer endpoint create --billing-method` 当前只支持 `token`；它是可选项，显式传 `token` 时会先校验模型是否支持 token 推理方式，创建请求本身保持默认行为
- **语音模型不是 Endpoint create 目标**：TTS / ASR / 配音 / 播客 / 音色 / 实时语音交互，或模型名命中 `doubao-seed-tts-*`、`doubao-seed-asr-*`、`seedasr-*` 时，不要用 `infer endpoint create` 或 Raw CRUD 绕过；只转 [`arkcli-models`](../arkcli-models/SKILL.md) 说明"广场可搜，但当前 arkcli 不支持 Endpoint 创建"。

## 「我的接入点」语义

用户说**"我的推理接入点 / 我创建的 / 我有多少个 / 列出我的"** → 必须加 `--mine --page-all`：

```bash
arkcli infer endpoint list --mine --page-all --page-size 100 --format json
```

服务端按 `sys:ark:createdBy` tag 过滤，只返回当前 SSO sub-user 创建的 endpoint。
需要 SSO 子账号身份；root 账号 / AK-SK 报错不算空结果，认证处理服从当前 shared 宿主协议，不自动重登。
详细行为见 [`references/arkcli-infer-endpoint-list.md`](references/arkcli-infer-endpoint-list.md)。

### 本人查询为空的三级恢复

1. `--mine` 查询成功、完整且 `.TotalCount == 0` / `.Items == []` 才进入下一层；鉴权、权限、网络、参数错误及分页不完整均不能当空。
2. 向用户说明接下来查“当前用户 API Key 用过的 EP”，不冒充“本人创建”。按 [usage stats](../arkcli-usage/references/arkcli-usage-stats.md) 使用 `arkcli usage stats --start <29天前日期> --end <今天日期> --mine --mine-by=apikey --by endpoint --format json`；原请求有时间范围就保留。对完整结果里的非空 `ModelEndpoint` 去重，逐个 `infer endpoint get <真实ID>`，保留原 `--status` / `--model` 条件（get 结果本地核对）。不能给 endpoint list 发明 `--mine-by`。历史 ID 当前 NotFound 时单列“历史调用过、当前不可见”，不称已删除；其他失败原样报告。
3. 第二层也成功但没有非空历史 ID 时，询问用户是否查看账号全量；已明确授权该范围时可继续。执行 `arkcli infer endpoint list --page-all --page-size 100 --format json` 并保留原筛选条件，结果明确标“账号全量 fallback（已取消 --mine，不能保证本人创建）”。拒绝扩大范围则交付本人查询为空，不自动全账号。


## Endpoint NotFound 的只读排障

任何调用异常先读 [get reference 的排障分支](references/arkcli-infer-endpoint-get.md)，区分控制面状态、历史用量与真实调用证据；盘点/导出先读 [list reference](references/arkcli-infer-endpoint-list.md) 的分页、限流、时区与交付要求。已知精确 ID 时先直接 get，不为所有问题先列全账号。

用户已经观察到 `InvalidEndpointOrModel.NotFound`，或 `get` 查不到某个 Endpoint 时，不要直接宣称「已删除」，也不要猜测尾部字符。按两个独立事实源收敛：

**禁止仅按 ID 长度、形状、当前列表里的其他 ID 或常见格式，声称用户输入「缺少后缀 / 缺少随机字符 / 不是完整 ID」。** 只有当前列表返回了以用户输入为前缀的唯一真实 ID，才能把该完整 ID 作为证据复述；否则只能报告未找到。

1. 查当前身份与 project 可见的完整列表，同时核对精确 ID 和用户所给前缀。列表可能很大，必须在 shell 内只保留匹配项，避免把无关 Endpoint 全量灌入 Agent 上下文：

   ```bash
   arkcli infer endpoint list --page-all --page-size 100 --format json \
     | jq --arg id '<endpoint-id>' '[.Items[]? | select(.Id == $id or (.Id | startswith($id)))]'
   ```

   `<endpoint-id>` 必须替换为用户提供的原值；不得省略 `--page-all` 后只拿第一页下结论。
2. 读取 [`../arkcli-usage/references/arkcli-usage-stats.md`](../arkcli-usage/references/arkcli-usage-stats.md)，再用 `arkcli usage stats --start <YYYY-MM-DD> --end <YYYY-MM-DD> --endpoint <endpoint-id> --format json` 核对历史用量。用户给了时间范围就照用；没给时默认查最近 30 天，必须把占位符换成实际日期。

结论必须与证据强度对齐：

- 当前列表找到唯一的完整 ID：复述真实 ID，说明原输入是否少尾部；不要凭格式自己补齐。
- 当前列表无记录、但历史用量有记录：只能说「曾经有调用，当前不可见」，不能单凭这两步区分已删除、换身份或换 project。
- 两处都没有证据：报告「未找到」，建议核对原始 ID、profile 和 region；禁止为了让任务继续而创建 Endpoint、切 profile 或走 Raw API。

## `infer endpoint create` 与 `+deploy` 的边界

`infer endpoint create` 是**原始 CRUD**，适合脚本化 / CI / 需要无护栏可预测行为的场景。注意它的 flag 集其实是 `+deploy` 的**子集**（`+deploy` 才是参数超集），差别在"有没有工作流护栏"，不是"谁参数更多"。它**不包含** `+deploy` 的以下护栏：

| 护栏 | `+deploy` | `infer endpoint create` |
|------|-----------|------------------------|
| 实名前置校验（[realname-gate.md](../arkcli-auth/references/realname-gate.md)） | ✅ | ✅（foundation model 路径同样触发 `EnsureModelAvailable`，含实名拦截） |
| 自定义模型复用检查（避免重复计费） | ✅ | ❌ |
| 部署后 profile 默认资源同步（`--set-default`） | ✅ | ❌ |

**路由判定**：只要用户意图是"创建 / 新建 / create 一个 endpoint / 接入点"或"把模型部署 / 上线"（无论用词是 create 还是 deploy），一律路由到 `+deploy`（[arkcli-deploy](../arkcli-deploy/SKILL.md)）；**只有**用户明确需要绕过工作流护栏、脚本化 / CI、或要无护栏的可预测 raw CRUD 行为时，才使用 `infer endpoint create`。

**例外**：如果目标是语音模型（TTS / ASR / 播客 / 音色 / 实时语音交互），不要因为用户说了"create endpoint"就进入本 skill；语音模型在 arkcli 当前只支持 `models search` 发现，不支持 Endpoint 创建。

## raw CRUD 创建前的模型澄清

本节只在用户已经明确选择脚本化 / CI / 无护栏 raw CRUD 路径、但 `--model` 仍缺失或只有品牌、系列、家族名时生效。普通创建意图仍按上一节路由到 [`arkcli-deploy`](../arkcli-deploy/SKILL.md)，不能因为模型未定就改走 raw create。

候选生成必须复用 [`arkcli-deploy` 的「创建意图中的模型澄清」](../arkcli-deploy/SKILL.md#创建意图中的模型澄清)契约：初次执行有界的实时 `arkcli models search [<keyword>] --size 10 --format json`，只从本轮结构化结果读取真实字段。过滤、完整模型 ID、创建时间排序、模态覆盖、0/1/N 处理及截断/空结果恢复均与 `+deploy` 一致，不能另立更严格的一次查询即停止策略。只有恢复仍不完整时才停止；禁止全量盲查、逐候选循环 get 或凭记忆补版本。

- **0 个候选**：如实说明本轮没有查到，请用户补充用途、模态或关键词。
- **1 个候选**：复述本轮返回的完整模型 ID，请用户确认。
- **多个候选**：优先使用当前宿主提供的结构化选择能力，把本轮实时返回的精简候选直接列成选项；通用 Skill 不写死宿主工具名，如果宿主会自动补自由输入项，不要再添加“其他 / 手动指定”重复兜底。宿主没有结构化选择能力时，才退化为精简列表并要求用户明确回复一个完整 ID。

选定唯一模型后，仍保持在 `arkcli-infer-endpoint` 的 raw CRUD 路径：先执行 `capability get` 做创建前置（见下节），再生成 `arkcli infer endpoint create ... --dry-run` 的本地 `preview.v1`；用户只要求预览时到此停止，要求真实创建时继续遵守共享写操作守卫。模型未唯一确定前，禁止执行 `--dry-run`、真实 `infer endpoint create`、`+deploy` 或 Raw API 创建。

## 模型部署能力查询（capability）—— 创建前置

`arkcli infer endpoint capability get` 回答"这个模型能不能部署、支持哪些部署形态（share_service / batch / PTU / scale_tier / fallback 等）"，是创建 Endpoint 的**固定前置步骤**：先查能力再谈创建参数，不能等 create 报错再回头补查；即使用户催促"别查了直接建"也不跳过。

- **参数互斥**：基础模型用 `--model <name>`（可配 `--version`），自定义模型（`cm-*`）用 `--custom-model-id <cm-id>`；两者互斥，必须按模型来源自动选对，不能两个都传、也不能把 `cm-*` 塞进 `--model` 或把基础模型名塞进 `--custom-model-id`。
- **ep-\* 不是模型名**：用户给的是 Endpoint ID 却要问底层模型/能力时，先用 [`arkcli resources resolve`](../arkcli-resources/SKILL.md)（或 `infer endpoint get`）解析出绑定的模型引用，再按解析结果查能力；不要把 `ep-*` 直接传给 `models get` 或 `capability get`。
- 查询失败原样报告，不把"未知"当"可部署"。详见 [`references/arkcli-infer-endpoint-capability.md`](references/arkcli-infer-endpoint-capability.md)。
- **生命周期先于部署能力**：基础模型带 `--version` 查询时，输出还会给 `lifecycle`（`status` = Published / Retiring / Shutdown，含 `retiring_date`、`shutdown_date`、`replacement_model_id`）与 `lifecycle_gate`。`lifecycle_gate.blocked=true` 时不要继续创建：Shutdown 一律不可建；Retiring 只有模型单元（`--model-unit-id` / `--dedicated-to-ptu`）采购在退役窗口内仍可行，`allowed_with_model_unit` 为 true 才说明该例外可用。`models list/get` 读的是 CardView，没有生命周字段，不能拿它们的"查得到"当"可部署"；`models versions` 才是含 `status` 的权威来源。

## 创建与更新的参数契约

- **RPM/TPM 语义**：RPM 限制每分钟请求数（频率维度），TPM 限制每分钟 token 数（用量维度）。高频短对话场景主要看 RPM；长文档分析、大批量长文本场景主要看 TPM。用户只要求限制一个维度时，应提醒另一维度会落到服务端默认值、限流策略可能不完整，建议两个维度一起规划。
- **`--rpm` / `--tpm` 成对**：创建和文本 Endpoint 更新时，RPM 与 TPM 应同时传或同时不传；只传一个会让另一维由服务端默认补全，与用户预期的限流策略不一致。
- **update 不能换模型**：`infer endpoint update` 只改名称 / 描述 / 限流；模型绑定在 create 时确定。用户要"把 ep-x 的底层模型换成另一个模型"时，明确说明需要新建 Endpoint（换**版本**才用 `infer endpoint rolling`），不要执行 update 假装已更换。

## 已有 Endpoint 的限流编辑

用户要求修改或移除**已有** Endpoint 的文本 RPM/TPM、Fast/Flex TPM、图片 IPM、视频任务并发/创建 RPM（含 4K）、音频并发/RPM 时，留在本 skill，先读 [update reference](references/arkcli-infer-endpoint-update.md)。这些是管理操作，不是新建 Endpoint 或发送推理请求；已有音频 Endpoint 的限流编辑不改变语音模型 create/deploy 的既有不支持边界。

- 按真实模型绑定和权威模型类型/能力选择字段组，不从模型名、品牌或 Endpoint 名猜模态；不同类型字段不混传。
- 全部限流输入为整数且 `>= -1`。`0` 是显式零值；`-1` 只移除该 Endpoint 对应维度的 override，不解除模型全局 quota、模型准入或权限。没有专用 disable switch。
- 旧 `--rpm` / `--tpm` 仍必须成对；视频两个旧 `--cg-*` 仍可单独传。只改 tier TPM 时由 CLI 读取当前 Endpoint，保留未指定的 RPM/TPM 及 tier siblings，不能自行填 `0` 或 `-1`。
- 只预览时直接用 update 叶子的 `--dry-run`，不先联网查询；读 `preview.v1` 的 partial workflow 与 `unresolved`，不能把它说成服务端验证。真实限流更新新增只读模型元数据/quota preflight，失败或未知不得绕过。
- 展示目标、最终值、保留/移除的维度及未知项，取得本轮明确用户确认后才去掉 `--dry-run` 执行。Preview 成功不授权写入，不自动补 `--yes`。

## 命令一览

| 命令 | 说明 |
|------|------|
| `arkcli infer endpoint capability get` | 查询模型支持的部署形态/能力（创建前置）；基础模型 `--model [--version]`，自定义模型 `--custom-model-id`，互斥 |
| `arkcli infer endpoint create` | 创建推理接入点（原始 CRUD，无部署工作流护栏）；**新建接入点的默认意图请用 `+deploy`**，此命令仅限脚本化 / 无护栏 raw CRUD 场景；`--model` 同时接受基础模型 ID 和 `cm-*` 自定义模型 ID |
| `arkcli infer endpoint get <endpoint-id>` | 获取推理接入点详情 |
| `arkcli infer endpoint list [--mine]` | 列出推理接入点；用户说**"我的 / 我自己的 / 我创建的 / 我有多少"**时必须加 `--mine`（SSO sub-user 过滤） |
| `arkcli infer endpoint start <endpoint-id>` | 启动推理接入点 |
| `arkcli infer endpoint stop <endpoint-id>` | 停止推理接入点 |
| `arkcli infer endpoint delete <endpoint-id>` | 删除推理接入点（**不可逆**，需二次确认；非交互环境需 `ARKCLI_ALLOW_HEADLESS_DELETE=1`，`--yes` 不授权） |
| `arkcli infer endpoint update <endpoint-id>` | 更新推理接入点（名称 / 描述 / 限流） |
| `arkcli infer endpoint rolling <verb> ...` | 滚动切换**已有**接入点绑定的模型版本（plan / create / get / list / cancel / rollback）；与 `update` 正交，不要把 `--model` 塞进 `update` |
| `arkcli infer endpoint ptu rolling <verb> ...` | PTU 自定义模型切换（create / list / cancel） |
| `arkcli infer endpoint ptu seamless-rolling <verb> ...` | PTU Seamless 自定义模型切换（create / get / list / cancel） |
| `arkcli infer endpoint router rolling <verb> ...` | 智能路由模型切换（set / get） |

## 滚动切换模型版本（rolling）

替换**已有** Endpoint 绑定的模型版本用 `infer endpoint rolling`，不是 `update`（update 只改名称 / 描述 / 限流），也不是新建 Endpoint（新建走 `+deploy`）。

- 先运行 `rolling plan` 做只读预检，展示目标模型、支持状态、阻断原因和 warning；`plan` 不写。
- 写操作（`create` / `cancel` / `rollback`）需二次确认：交互终端提示 `Switch endpoint ep-xxx from A to B? This starts a rolling update.`，非交互须 `--yes`（仅授权本次滚动，不授权模型开通）。`plan` / `get` / `list` 只读不确认。
- `create` 必填 `--model`；可选 `--security-level` 和 `--activate-target-model`。目标模型未开通时，只有显式传 `--activate-target-model` 才会进入独立开通确认；`--yes` 不授权开通。`--wait` 阻塞到终态（Succeeded / Reverted），`--wait-timeout` 默认 15m（0=不限），`--poll-interval` 默认 5s（最小 1s）；`--dry-run` 走本地零网络 Client Preview。
- `create` 默认输出 JSON `{Id, EndpointId, Status}`；`list --format table` 列：`ID ENDPOINT STATUS GRAY ROLLING_IN ROLLING_OUT UPDATE_TIME`。
- PTU 普通 rolling 使用 `ptu rolling`，Seamless 使用 `ptu seamless-rolling`；智能路由使用 `router rolling`。不要把这些入口混用。
- 详细行为见 [`references/arkcli-infer-endpoint-rolling.md`](references/arkcli-infer-endpoint-rolling.md)。

## 参考

- [`references/arkcli-infer-endpoint-capability.md`](references/arkcli-infer-endpoint-capability.md)
- [`references/arkcli-infer-endpoint-create.md`](references/arkcli-infer-endpoint-create.md)
- [`references/arkcli-infer-endpoint-get.md`](references/arkcli-infer-endpoint-get.md)
- [`references/arkcli-infer-endpoint-list.md`](references/arkcli-infer-endpoint-list.md)
- [`references/arkcli-infer-endpoint-start.md`](references/arkcli-infer-endpoint-start.md)
- [`references/arkcli-infer-endpoint-stop.md`](references/arkcli-infer-endpoint-stop.md)
- [`references/arkcli-infer-endpoint-delete.md`](references/arkcli-infer-endpoint-delete.md)
- [`references/arkcli-infer-endpoint-update.md`](references/arkcli-infer-endpoint-update.md)
- [`references/arkcli-infer-endpoint-rolling.md`](references/arkcli-infer-endpoint-rolling.md)
- [`../arkcli-code-example/SKILL.md`](../arkcli-code-example/SKILL.md)
