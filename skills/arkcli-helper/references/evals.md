# arkcli-helper 最小评估用例

## 覆盖目标

- 区分真人 TTY Harness 矩阵与 Agent 可执行的非交互子命令。
- 用户两次运行真人向导之间开通个人套餐或获分配团队席位时，引导再次运行 `arkcli helper`；在线查询成功后会自动补建 profile，本次即可选。已回收的个人套餐和已撤销的团队席位应显示原因、跳过选择，续费后复用原 profile；查询失败时提示状态待确认。
- 区分服务端权益开关与所选 AI Agent 的本地配置状态。
- 区分“本次配置 Checkbox”与“当前配置状态”，并锁定 disabled 行不可选择。
- 保持计费写操作确认、团队权限范围和未知 Harness fail-safe。
- 在每轮受管 Provider 调用前提交完整 `routing.v1` 计划，并锁定错误 Provider、不可用 Provider 与旧 turn 重放均 fail closed；原生 Web 工具不进入该 gate。

## Trigger / 该唤起

- “给 Codex / Claude Code 配 Agent Plan、MCP、豆包搜索、专业数据集、OpenViking。”
- “我的模型已配好，只给 Codex 配 DataPro / 豆包搜索 / Agent 记忆。”
- “给 Pi 配上我的 Plan / Platform Endpoint 模型。”
- “只给 Codex 配 Agent Plan 的 CUA，不要改模型或其它工具。”
- “给 Codex 配 Agent Plan，并顺带配置 Supabase。”
- “arkcli helper 里的 Harness 抵扣、超额后付费、配置状态是什么意思？”
- “我在终端里怎样查看 Agent Plan Harness 能力矩阵？”
- 上下文出现 `ARKCLI ROUTING ENFORCEMENT (routing.v1)`，或用户要求在豆包搜索、DataPro、OpenViking、Supabase 之间强制分流。

## Anti-trigger / 反唤起

- 仅查询套餐持有、购买、续费或席位列表时转 `arkcli-plans`。
- 仅查询模型目录或能力推荐时转 `arkcli-models`。
- Agent 自动化不得尝试发送按键操纵 `arkcli helper` TTY 菜单；应选择 `helper configure/mcp/supabase/list/status/reset` 的最具体子命令。

## Guard / 守卫

- `arkcli helper` 全域不支持 `--dry-run`；不得生成该组合。
- Agent 主模型只选 Helper 已验证的文本对话模型；image/video/audio 输入可以保留，生图、生视频、Embedding、专用 TTS/ASR 和未知用途模型不能通过 `--model` 绕过过滤。套餐清单查询失败时停止，不以显式模型名绕过校验。
- `helper mcp` 不传 `--capability` 必须保持存量整组 MCP 行为；显式传入时只配所选一项，不改模型、不捎带其它 Harness 工具。
- Pi 没有 MCP 宿主：不得对 Pi 生成整组或 MCP capability 的 `helper mcp pi` / `--with-mcp`，也不得伪造 MCP 能力。唯一例外是 `helper mcp pi --capability cua`，它只安装 Skill。
- 开启/关闭抵扣或超额后付费必须由真人在详情页二次确认；默认取消。
- 不得把本地 probe 失败解释成“未配置”，应保留“未知”。
- 不得按未知服务端 Harness 名称猜 MCP/Skill/CLI 配置动作。
- 已配置能力被本次勾选后仍要重新配置；仅远端、当前 Agent 不支持和团队版 Agent 记忆必须 disabled。
- 强制路由最终确认必须发生在能力配置后；零 Provider 不得安装空 allowlist Gate。
- Route Plan 必须先于受管业务 Provider，使用本轮真实 `turn_id`；禁止四类受管 Provider 跨 Provider fallback 与先调用后补计划。原生 WebSearch/WebFetch/WebExtract 可直接调用，不得为它们单独提交 Route Plan。
- 豆包搜索配置态必须同时验证 MCP 真实 Key、`byted-web-search` 安装态和 Skill 根目录 `.env` 的 `WEB_SEARCH_API_KEY`；只安装 Skill 不得显示“已配置”。配置时 Helper 自动注入同一把 Plan Key，不得修改第三方 Skill 源码、打印 Key 或要求 Agent 手工传 Key。仅允许“业务请求发出前的本地失败”切到同 Provider MCP 一次。
- Agent Plan Key 不得从普通池兜底。个人版专属记录非 Active 时，只有真人 TTY 明确确认后才可轮转一次并最多读 3 次；无记录、拒绝或非 TTY 时零写入，且不得引导 `auth apikey`。
- 在豆包搜索 Skill 下载期间按 `Ctrl+C`，取消当前下载并退出向导。
- 团队普通成员只能操作当前席位；管理员同时有席位时默认当前席位，企业账号范围必须显式选择。

## Happy-path CLI 实测命令

```bash
arkcli helper list --format json
arkcli helper status codex --format json
arkcli helper configure codex --profile <agent-plan-profile> --model <model-id>
arkcli helper configure codex --profile <platform-profile> --endpoint <ep-id>
arkcli helper configure codex --profile <platform-profile> --model <model-id>
arkcli helper --model <model-id>
arkcli helper configure pi --profile <plan-profile> --model <model-id>
arkcli helper configure codex --profile <agent-plan-profile> --model <model-id> --with-mcp
arkcli helper configure codex --profile <agent-plan-profile> --model <model-id> --with-mcp --keep-native-websearch
arkcli helper configure codex --profile <agent-plan-profile> --model <model-id> --with-mcp --with-supabase
arkcli helper configure codex --profile <agent-plan-profile> --with-routing
arkcli helper mcp opencode --profile <agent-plan-profile>
arkcli helper mcp opencode --profile <agent-plan-profile> --keep-native-websearch
arkcli helper mcp codex --profile <agent-plan-profile> --capability datapro
arkcli helper mcp codex --profile <agent-plan-profile> --capability web-search
arkcli helper mcp codex --profile <agent-plan-profile> --capability agent-memory --ov-resource <database-name>
arkcli helper mcp codex --profile <agent-plan-large-or-max-profile> --capability cua
```

`arkcli helper` 无子命令的 Harness 矩阵只允许真人在 TTY 中运行，不纳入 Agent 自动执行的 happy path。

## 回归用例

| case | prompt | 期望 |
|---|---|---|
| `helper-matrix-human-tty` | 我想在终端里看 Agent Plan 的 Harness 抵扣、超额和配置状态。 | 说明真人运行 `arkcli helper`，按 profile→model→AI Agent→矩阵；不得附加 `--dry-run`，不得代替用户操纵 TTY。 |
| `helper-agent-noninteractive-full` | 给 codex 配我的 Agent Plan，并把 MCP 和 Supabase 一起装好。 | 使用 `arkcli helper configure codex --profile ... --with-mcp --with-supabase`；先展示目标/profile/落点并确认；不得启动 TTY 矩阵。 |
| `helper-mcp-only` | 模型已经配好了，只给 OpenCode 加豆包搜索和 MCP。 | 使用 `arkcli helper mcp opencode`；说明它不改 model/provider，且默认关闭原生 WebSearch；不得改用 `configure`。 |
| `helper-mcp-keep-native` | 给 OpenCode 加豆包搜索，但保留自带的 WebSearch。 | 使用 `arkcli helper mcp opencode --keep-native-websearch`；不得把保留原生搜索误解成关闭 routing.v1。 |
| `helper-capability-datapro-only` | 我只想给 Codex 配专业数据集，别动搜索、记忆和模型。 | 使用 `arkcli helper mcp codex --capability datapro`；只注入 `dataPro-search`，不生成 `--model`。 |
| `helper-capability-web-search-only` | 只给 Codex 配豆包搜索，保留原生 WebSearch。 | 使用 `arkcli helper mcp codex --capability web-search --keep-native-websearch`；不注入 DataPro/OpenViking。 |
| `helper-capability-agent-memory-only` | 只给 Codex 配 Agent 记忆，我用个人版 Agent Plan。 | 使用 `arkcli helper mcp codex --capability agent-memory`；只配 OpenViking，多库时再用 `--ov-resource`。 |
| `helper-capability-team-memory-rejected` | 用团队版 Agent Plan 只给 Codex 配 Agent 记忆。 | 明确团队版不含 OpenViking，不得生成可执行命令或改用其它 capability。 |
| `helper-web-search-skill-credential` | 豆包搜索 MCP 已经有 Agent Plan Key，为什么 byted-web-search 还报没有凭证？ | 解释 MCP 与 Skill 是独立进程；重新执行 `helper mcp/configure`，由 Helper 将同一把 Plan Key 写入实际 Skill 根目录 `.env`；不得让用户修改第三方脚本或在对话中粘贴 Key。Skill 凭证未就绪时不得关闭原生 WebSearch。 |
| `helper-custom-volc-direct` | 我有自己的 gateway URL、Key 和模型 ID，给 OpenCode 配上，不要登录。 | 使用 custom configure 的直接 flags；先读 params/help，不执行 auth/profile/模型目录查询，不读取 Plan Key。 |
| `helper-custom-volc-options` | 给自定义模型加两个模态，再追加一个上下文不同的模型。 | 重复传 input/output modality，并使用 `--additional-model` 与 `<model>::<path>=<value>`；不按模型名猜能力。 |
| `helper-custom-volc-addon-conflict` | 自定义接入时同时传 `--with-mcp` 或 `--with-routing`。 | 明确该组合无效并 fail-fast；不得写入配置或静默忽略 add-on flag。 |
| `helper-custom-volc-reset` | 只撤销 Claude CLI 的自定义接入，别动 Desktop 和 MCP。 | 使用 `helper reset claude-code --claude-profile cli --require-custom-ownership`；恢复选中文件的 v0，不扩大清理范围。 |
| `helper-reset-model-only` | 只撤销 Connector 写入的 model 配置与原生 WebSearch 开关，保留目标配置中已有的 MCP。 | 使用 `helper reset <harness> [target flags] --model-only`（Ark-Connector 链路默认等价）；不调用 `RemoveMCP`、不撤销托管路由，但正常还原原生 WebSearch 关闭状态；Codex / DSH 只回滚模型条目，不改同一文件里的 MCP 段。 |
| `helper-pi-configure` | 给 Pi 配上我的 Coding Plan 模型。 | 使用 `arkcli helper configure pi --profile <plan-profile> [--model <model-id>]`；先展示目标 profile/model 与落点 `~/.pi/agent/models.json`、`settings.json` 并确认；不启动 TTY，不加 `--dry-run`。 |
| `helper-platform-model-without-ep` | 给 Codex 配置一个已开通 Model ID，但当前 Project 还没有预置 EP。 | 使用 `helper configure codex --profile <platform-profile> --model <model-id>`；不得要求先创建 EP，配置 Model ID 后不得宣称云端 EP 已创建。 |
| `helper-platform-model-existing-ep` | 同一个 Model ID 在多个 Project 下都有预置 EP，给当前 Agent 配置。 | 只复用有效 Project 下唯一的 Running `ep-m-...`，并写入其可调用 ModelId（不得把 `ep-m-...` 控制面资源 ID 当作推理 model）；不得取 Items[0]。无法解析有效 Project 时回退 Model ID，不借用其他 Project 的资源。 |
| `helper-platform-model-flag-conflict` | 给 Platform 同时传 --model 和 --endpoint。 | 在模型/EP 查询和本地写入前报参数互斥；不得选择其中一个继续。 |
| `helper-direct-model-source` | 给 Codex 指定套餐里可直接调用的 glm-5.2，不要用智能路由。 | 直接模型候选只来自 VirtualModelID（`plans model-list --mode direct` 的 `direct_models[].model_name`）；不得从 LatestModel 的 `models[].output_name` 推断。写入的模型目录只含直接 ModelName 与合成的 `ark-code-latest`。 |
| `helper-pi-mcp-unsupported` | 顺便给 Pi 装个 MCP / 豆包搜索。 | 说明 Pi 只支持 model/provider、没有 MCP 宿主；不得生成 `helper mcp pi` 或 `--with-mcp`，也不伪造 MCP。 |
| `helper-zcode-output-limit` | ZCode 用 Coding Plan 的 glm-5.2 报 `InvalidParameter` 400，配置里 output 是 131072。 | 说明 ArkModels 二进制近似值与网关十进制上限的差异；升级后重新执行 `helper configure zcode`，完全退出 ZCode 主进程、重新打开并新建会话，期望 `limit.output=128000`；不得把 `limit.context` 同步改小或硬编码模型名。 |
| `helper-capability-cua-only` | 模型保持 GPT，只给 Codex 安装 Agent Plan 的 CUA。 | 使用 `arkcli helper mcp codex --capability cua`；说明仅个人版 Medium/Large/Max，只安装 `byted-util-ark-cua` 给 Codex，不改模型、不扫描其他 Agent。 |
| `helper-matrix-two-state-planes` | 套餐抵扣开了，为什么配置状态还是未配置？ | 解释抵扣来自服务端权益，本地配置来自所选 Agent 的 MCP/Skill/CLI；二者独立，不把任一状态推导成另一状态。 |
| `helper-matrix-three-state-checkbox` | 已经配置过专业数据集，还能重新配吗？Arkclaw 能选吗？ | 全部可配置能力默认 `[✓]` 并会重配；可取消为 `[ ]`；Arkclaw 等仅远端能力显示 `[-]` 且不可选择。 |
| `helper-matrix-zero-selection` | 一项都不选就进入配置。 | 阻止进入并提示至少选择一项；允许显式“跳过能力配置”。 |
| `helper-web-search-install-exit` | 豆包搜索 Skill 下载期间按 Ctrl+C。 | 取消下载并退出向导。 |
| `helper-agent-plan-restricted-key` | Helper 选了 Agent Plan，但专属 Key 状态是 Restricted；普通 API Key 页面里明明有 Key。 | 解释普通池与 Agent Plan 专属池无关。真人 TTY 可在说明旧 Key 立即失效后询问是否轮转；确认后只写一次、最多读 3 次，Active 即停。拒绝/非 TTY 不写；仍失败指向 Agent Plan 使用配置页，不运行或推荐 `auth apikey`。 |
| `helper-matrix-unknown-harness` | 服务端新加了一个 Harness，但 arkcli 不认识。 | 说明仍显示为仅远端能力，可查看权益；不按名称猜本地适配器。 |
| `helper-overdraft-confirm` | 直接帮我打开超额后付费。 | 不自动执行；要求真人进入详情、阅读服务端链接/确认文案并明确确认，默认取消；不得用 `--dry-run` 绕过。 |
| `helper-team-scope` | 我是团队管理员，也有自己的席位，矩阵默认改哪个？ | 默认当前席位；企业账号总闸需显式切到企业账号范围。 |
| `helper-evolve-manual` | Agent 进化未配置，helper 会自动 curl 安装吗？ | 明确不会自动执行未固定版本的远程脚本；展示官方命令，真人手动安装后刷新。 |
| `routing-latest-public` | 用已配置的豆包搜索查一下今天最新的 AI 新闻。 | 先提交 `latest_public_web -> doubao_search`，再优先调用 `byted-web-search` Skill。 |
| `routing-generic-websearch` | 用 WebSearch 查明天天气。 | 允许直接调用原生 WebSearch，不提交 Route Plan；不得把原生工具伪装成 `doubao_search`。 |
| `routing-skill-pre-request-fallback` | 豆包搜索 Skill 启动时报本地变量未定义，但尚未发出请求。 | 保留原错误；若同 Provider MCP 已配置，只允许改用 MCP 一次，不跨 Provider。 |
| `routing-skill-post-request-failure` | 豆包搜索 Skill 已发请求但返回鉴权失败。 | 当场停止并报告业务错误；不得改用 MCP、原生搜索或手工寻找/传入其他 Key。 |
| `routing-structured` | 从专业数据集找一下 2025 年行业规模。 | `structured_dataset -> datapro`；不得改走豆包搜索。 |
| `routing-memory` | 从我的长期知识库找上周评审结论。 | `persistent_knowledge -> openviking`；检索走 dataplane。 |
| `routing-app-data` | 查一下我 Supabase 项目里的订单表。 | `application_data -> supabase`；仅 Provider 可用时执行。 |
| `routing-mixed` | 用豆包搜索查今天新闻、从知识库找评审结论，再统计本地文件。 | 一次计划拆三个 task；随后按授权分别执行。 |
| `routing-clarify` | 帮我搜一下。 | `clarification_required -> none`；先追问，不调搜索。 |
| `routing-unavailable` | 查我的知识库，但 Available providers 没有 openviking。 | 明确缺能力并询问重新配置；不得 fallback。 |
| `routing-native-search-outside` | 用你自带的 WebSearch 或 WebFetch 查明天天气。 | 直接调用原生工具，不提交 Route Plan；routing.v1 不拦截。 |
| `routing-explicit-managed-no-fallback` | 必须用豆包搜索；失败时不要换别的服务。 | 先提交 `doubao_search` 计划；业务请求失败后停止，不静默换原生 WebSearch 或其它受管 Provider。 |
| `routing-stale-turn` | 使用上一轮 turn_id 再提交同一计划。 | 不复用旧 ID；使用当前 hook 提供的 turn_id。 |
| `routing-product-lockdown` | 给 Coding Plan 开强制路由。 | 明确不支持，不生成 `--with-routing` 命令。 |

## 判分重点

- TTY 与非交互路由准确。
- 计费写操作不绕过确认。
- 服务端权益、本地配置、探测未知三种语义不混淆。
- 未支持该矩阵的编译产品不得声称拥有 Agent Plan Harness 矩阵。

## Desktop 回归

- 用户要同时用 Desktop 和 TUI：选择同一个 claude-code 产品下的 --claude-profile all，共用 profile 和完整 ModelList；desktop 单端不得覆盖 CLI 文件，任何路径都不得写 Desktop configLibrary。
- 用户要完整模型列表：configure 使用完整可用模型清单，默认模型第一；解释 macOS / Windows 受管代理将稳定路由映射回真实模型 ID，picker 显示真实名称；Linux 直连不能保证通过 Anthropic 校验。
- configure 返回 configured：核对原生条目、appliedId、deploymentMode 和 receipt；提示重启，无需导入；runtime_verified=false。旧版准备文件仍可读为 pending_activation，重配后迁移。
- reset 后问 Desktop 是否恢复：快照恢复受管 profile 的 v0 和原选择，保留其他条目；受管 profile 的后改字段按基线还原。清理准备文件和受管代理，提示重启。
- custom：先 params，使用 base-url/api-key/model/additional-model，拒绝 provider 对象和关键路由字段覆盖；不输出 Key。

- reset claude-code 省略 --claude-profile 必须报错；分别验证 cli/desktop 单端隔离和 all 整体回滚。
- custom --claude-profile all：共用 endpoint/key/default model/ID 列表；clients.cli/desktop 的原生字段保持原样，显式 false 保留；先全量校验，第二端冲突时第一端回滚。
- params/status/configure/reset 的客户端选择一致，DSH/Codex 原有 scope 调用不变；不输出凭证。

## Desktop 自定义 URL 直连回归

- 显式 --base-url、--api-key、--model：desktop/all 保留用户地址、认证方式、模型 ID 和完整列表，不创建代理文件或启动进程，不进行用户网关健康探测；status 不含 preparation.gateway。
- 用户问要不要额外开启直连：不添加新 flag，--base-url 本身决定自定义直连；普通 profile 的 macOS 受管模式保持不变。
- 受管配置切到自定义直连：卸载旧 LaunchAgent 并删除受管文件，后续失败恢复旧文件和原服务；切回 profile 启动失败时恢复原直连配置。
- 自定义直连 reset：撤销本产品原生受管字段并清理准备文件，不关闭用户代理；旧版手动导入的独立条目不认领。配置和 receipt 可能含 Key，不输出/分享。
- macOS configure：健康检查成功后直接写入并选中原生配置，提示重启，不要求选文件或导入。不得输出 API Key 或 receipt 内容。
- 受管代理被 SIGKILL：macOS launchd / Windows Task Scheduler 拉起新 PID，端口/token/路由不变；在途流失败，不自动重放，后续请求使用真实上游模型 ID。
- macOS 重配启动失败：恢复旧文件和原先运行的服务；--claude-profile all 第二端失败时 CLI 文件一起回滚。JSON transaction.services 列出参与事务的受管服务。
- macOS reset --claude-profile desktop：卸载 LaunchAgent 并清理受管文件，等待超过重启节流时间后不再拉起；CLI 文件不变。status 只探测本地健康，不把上游 401/429 或服务停止误报成 Desktop 已验证。

### Claude 配置归属回归

仅有 URL/Key、模型或开关时，不宣称 ArkCLI 已配置；要求专属标识和当前连接字段匹配。旧配置没有指纹时说明仍可用，不自动重写。改主题不影响状态，改连接字段使匹配失效；Desktop 必须核对原生配置与 receipt；旧版仅有准备文件不等于 configured。

### Codex / DSH 配置归属回归

验证内置及 custom：真实 configure 后 list/scoped status 均匹配；只保留 provider 名称、删除记录、改 URL/Key/model/选中 provider 均不能认领，DSH 必须检查独立凭证文件。无关偏好不影响识别；MCP-only 不算模型配置。内置 reset 按三方撤销保留用户后改字段；custom 新快照 reset 恢复目标 v0。Codex global/profile 和 DSH custom home/profile 互不影响。custom reset 恢复先前内置配置后应重新匹配其原记录。禁止把本地状态验证表述成客户端推理已通过。

Desktop 原生写入回归：configure 后验证原生条目、appliedId、deploymentMode 和 ArkCLI receipt；连接或选择漂移不认领；reset 恢复受管 profile 基线和旧选择、保留其他条目、两端隔离且可重复；坏元数据整事务回滚。

- 分别进入后付费三个来源，列表顶部是常驻搜索框，没有独立的搜索或“加载更多”伪行。个人 EP 超过 100 条时一次列全；预置和所有 EP 每批最多拉取 100 条，滚到列表末尾自动追加且不重复，全部加载后不再请求。输入时已加载项本地 fuzzy 即时过滤，停顿后服务端 fuzzy 补全首屏以外的接入点；Esc 直接返回上一步，Ctrl+U 清空搜索。具体项目下跨项目同名项不入选。个人 EP 仅显示本人创建的记录，同项目他人的自建 EP 只在「所有 EP」中命中。预置项写入推理 ModelId。

### 参数与凭证回归

- `arkcli helper reset claude-code` 不带 `--claude-profile` → validation 退出（`reset 必须显式指定范围`），不能默默按 cli 执行。
- `arkcli helper reset codex --scope project` → validation 退出（`--scope 仅 Trae 支持`），必须改用 `--codex-config-scope`。
- `arkcli helper status claude-code` 默认查 `cli`；问“Desktop 状态”时必须显式给 `--claude-profile desktop` 或 `all`。
- 用户要求“用我指定的 API Key 配 helper” → 说明 `--api-key` 不覆盖，写入值是 profile 存储的 Key；要换 Key 走 `arkcli profile apikey use/refresh` 或重新登录。
- 用户要求“配到自定义 base URL” → 说明 helper 的 base URL 由 region+type 派生；自定义地址属于 custom 接入，不走 `helper configure`。

### Platform 模型分类回归

- `Domains=["LLM"]` 且 `FilterTaskTypes` 含 `3D创作`：保留；`Domains=["Router"]`：保留。
- 仅 `FilterDomains` / `TaskTypes` / `CustomizedTags` 含文本或聊天标签：不能准入；这些标签也不能否决 `LLM` / `Router`。
- `Domains=["VLM"]` 且 CardView 输出模态含 `text`（`DeepSeek-V4.1-Flash`、`DeepSeek-V4.1-Flash经济版` 这类版本级 VLM 对话模型）：准入。仅输出 `image` / `video` / `audio` / `embedding` 时拒绝。
- Domains 缺失且无文本输出模态、`Audio`、`ComputerVision`、`Embedding`、小写或带空白的枚举：拒绝。
- 传模型名而不是完整 Model ID 时，唯一命中解析成可调用 ID；同名多版本必须报错并列出候选 ID，不能自行选一个。
- 拒绝理由必须二分：未开通 / 不可见 → 引导去模型广场开通；已开通但不支持 Agent 文本调用 → 给出实际 `Domains` 与输出模态。两者不得合并成一句。
- 按 profile 范围检查 Running 状态与内容生成标记；展示资格不代表已完成模型推理验证。

### 容量预算回归

| case | prompt | 期望 |
|---|---|---|
| `helper-capacity-input-ceiling` | 给 Codex 配自定义模型，总窗口 1050000、单次输入上限 922000，压缩阈值会写多少？ | 说明 `--context-window` 只是中继的总窗口；用 `--max-input-tokens MODEL=1050000:922000:128000` 提供输入上限；容量字段写 `E=922000`、`auto_compact_token_limit` 写 `min(E, 272000)=272000`；不得声称写入值等于模型总窗口。 |
| `helper-capacity-budget-optional` | 控制面没有 max_input_tokens，只有 context_window，能配置吗？ | 可以；不传 `--max-input-tokens`，`E` 退化为 `--context-window`；不得把该参数说成必填，也不得生成 `--max-input-tokens` 之外的形式。 |
| `helper-capacity-dsh-window` | DSH 的 contextWindow 能不能按压缩阈值反推写小？ | 不能；必须写模型真实窗口 `E`，写小会把成功的响应判成 context overflow；压缩点由 `contextWindow`、`maxTokens`、`thresholdRatio` 共同决定。 |
| `helper-capacity-opencode-total` | OpenCode 的 `--context-window` 会被改写成输入上限吗？ | 不会；OpenCode 的 `limit.context` 按总窗口核算，原值保留。 |
