# 原生配置透传

Claude CLI 的 `configured` 必须有 ArkCLI 专属所有权证据。custom 模式复用 `.arkcli-custom.json`，核对当前 model、base URL 和认证字段与写入快照一致；只有 sidecar 或只有用户配置均不算已配置。内置配置复用 `helper/claude-model-picker.json` 的 `managed_by=arkcli` 和连接指纹。旧版没有指纹时不自动认领，配置仍可用，重新 configure 才补写。改主题等无关字段不影响识别；reset 恢复用户原有配置后，不把恢复的外部配置认作 ArkCLI 配置。Desktop 独立核对原生配置、appliedId、部署模式和所有权快照；configured 表示文件写入并选中，runtime_verified=false，不表示应用已加载或推理成功。

Claude Desktop configure 直接写用户目录的原生 profile、meta 和部署模式，完成后需完全退出并重开 Desktop，无需导入或额外修复命令。该流程不写 Claude Code 的管理员策略、不提权、不从 Keychain 读取凭证；Key 沿用调用方传入值。已有网络 allowlist 和模式选择偏好保留，不默认添加 `coworkEgressAllowedHosts=["*"]`。Desktop 的 policy 提示取决于会话是否应用宿主策略，不能仅凭文件写入成功认定提示已消除；遇到管理员策略覆盖时先确认有效来源，不自动改系统 managed settings。

## 直接传参（推荐）

先执行 `arkcli helper params <harness>` 或 `arkcli helper configure <harness> --help`。每个目标的直接 flags 从同一份本地参数目录生成，显示类型、用途、允许值和必填条件；不需要账号或网络查询。

```bash
arkcli helper configure opencode \
  --base-url https://gateway.example.com/v1 \
  --api-key @./key.txt --model my-model \
  --context-window 131072 --max-output-tokens 16384 \
  --input-modality text --input-modality image \
  --output-modality text --reasoning=false \
  --provider-option options.headers.X-Tenant=team-a
```

数字正整数原值保留；布尔参数仅在显式传入时写入，`--reasoning=false` 不会被当作未提供。数组 flags 重复传入，不按逗号拆分。直接 flags 只配置默认模型；添加其他模型时使用 `--additional-model` 和带模型前缀的原生选项。

**例外：Codex / Claude Code / DSH 的容量字段按“输入上限”推导。** 这三个目标的 `--context-window` 是控制面中继的**总窗口**，只作为预算输入；写进宿主的容量字段是模型单次请求可发送的输入上限 `E`，压缩阈值是 `W = min(E, 272000)`。没有输入上限时 `E` 退化为 `--context-window`；两者都没有时不写容量字段（Codex 仍写 `auto_compact_token_limit = 272000`，避免永不自动压缩）。其它 Harness（OpenCode `limit.context`、Trae、Grok 等）按总窗口核算，`--context-window` 原值保留。

### 模型容量预算（可选）

`--max-input-tokens MODEL=CONTEXT:INPUT:OUTPUT` 重复传入，每个模型一条：总窗口、输入上限、输出上限。它只进 helper 的内部预算，**不写任何原生字段**；某一段留空表示控制面不知道该上限（例如 `deepseek-v4.1-flash=1048576::393216`）。它与 `--model-option MODEL::__ark_max_input_tokens:int=N` 同时给出且不一致会报错。该参数**可选**：不传时按上一段的兜底规则处理。`helper params` 的 `extensions.max-input-tokens` 就是这个入口。

推导规则：

| Harness | 容量字段 | 压缩阈值 |
| --- | --- | --- |
| Codex | 根 `model_context_window` 与 catalog `context_window` / `max_context_window` = `E` | catalog `auto_compact_token_limit` = `min(E, 272000)`；不写 root `model_auto_compact_token_limit`（它会覆盖 catalog） |
| Claude Code | `env.CLAUDE_CODE_MAX_CONTEXT_TOKENS` = 列表中最大的 `E` | `env.CLAUDE_CODE_AUTO_COMPACT_WINDOW` = `clamp(列表中最小的 min(E_i, 272000), 100000, 1000000)`；始终写入，env 优先于 `modelSettings` |
| DSH | `contextWindow` = `E`（真实窗口，不能缩小：写小会把成功的响应判成 context overflow） | 没有独立阈值字段：压缩点 = `min(0.8E, E − maxTokens − 65536)`；`maxTokens` 保留模型真实 cap，若它让压缩预算低于“无预留阈值”的一半则收敛到该一半 |

| Harness | 主要直接参数 |
| --- | --- |
| Claude Code | --auth-mode token/api-key、--auto-compact-window、--max-context-window、--max-output-tokens、--subagent-model、--api-timeout-ms；后四项不是模型能力推断；容量与压缩窗口按 `E` 推导（见上） |
| Codex | --context-window、--wire-api、--reasoning-effort、--provider-name；始终生成原生 model catalog，根 `model_context_window` 与 catalog 容量写 `E`（见上） |
| OpenCode | --context-window、--max-output-tokens、--input-modality、--output-modality、--reasoning、--model-name、--provider-name、--provider-package |
| OpenClaw | --context-window、--max-output-tokens、--input-modality、--reasoning、--api、--model-name |
| Pi | --context-window、--max-output-tokens、--input-modality、--reasoning、--api、--compaction-enabled |
| DeepSeek Harness | --context-window、--max-output-tokens、--api、--model-name、--provider-name、--default-context-window、--stream-idle-timeout-ms、--force-adaptive-thinking、--supports-strict-mode；`contextWindow` 写 `E`、`maxTokens` 按压缩预算收敛（见上） |
| Hermes | --context-window、--provider-name |
| Trae | --context-window、--max-output-tokens；custom model 写 `$TRAE_HOME/traecli.toml` 的 `[[models]]` + `[models.open_ai]` |
| ZCode | --context-window、--max-output-tokens、--model-name、--provider-name、--provider-package、--api-format、--supports-images、--supports-video、--supports-pdf |
| KimiCode | --context-window（custom 必填，可用原生 max_context_size 替代）、--max-output-tokens、--capability、--api、--support-efforts、--default-effort |
| Grok | --context-window、--max-output-tokens、--model-name、--api |
| WorkBuddy | --max-input-tokens、--max-output-tokens、--supports-tool-call、--supports-images、--model-name、--vendor |
| Antigravity | `--wire-protocol`（默认 `genai`，方舟显式 `openai`）、`--reasoning-effort`（`none` / `minimal` / `low` / `medium` / `high` / `xhigh` / `max`，写选中模型的 `supportsThinking` 与 `thinkingBudget`）、`--input-modality` (`text` / `image`)、`--output-modality`（仅元数据）、`--context-window`、`--max-output-tokens`；可选模型字段使用 `--model-option` |

表格用于导航，实际类型/允许值以当前二进制的 params/help 为准。协议/包名与扩展参数是否能被加载取决于目标 Harness 版本，不自动切换或猜测协议。Trae 支持 custom model；**Cursor 只支持 Cursor CLI 自带模型选择，不支持 BYOK，`--custom-config` 会被拒绝**。

模态缺省：OpenCode / Pi / OpenClaw 未显式传 `--input-modality` / `--output-modality`（或原生 JSON 字段）时，helper 按 `text` 补齐；OpenCode 同时补 input 与 output，Pi / OpenClaw 只有 input。Codex 的 `input_modalities` 缺省为 `["text"]`。显式传入的模态（包括 `text,image`）原样保留；Claude Code 与 DSH 没有原生模态字段，不写模态。模型清单的文本资格过滤仍在补齐之前执行，避免把生图/生视频模型误判为文本模型。

## 类型化扩展选项

没有专用 flag 的原生字段，按其作用范围重复传 `--model-option`、`--provider-option`、`--setting-option`，无需配置 JSON 文件。

```bash
--model-option cost.input:number=0.25
--model-option reasoning:bool=false
--model-option label:string=001
--model-option limit.context:int=131072
--model-option modalities.input[]=text
--model-option modalities.input[]=image
--provider-option options.headers.X-Tenant=team-a
--provider-option /options/headers/example.com:string=team-a
--additional-model other-model
--model-option other-model::limit.context=8192
```

PATH 使用点路径；键名含点、斜线等字符时使用 JSON pointer，`~0`/`~1` 分别表示 `~`/`/`。`PATH[]=VALUE` 追加数组项。默认类型推断保留 true/false、null、int64、浮点数或字符串；值看起来像数字/布尔值但需要字符串时用 :string。显式类型支持 string/int/bool/number/json；:json 仅用于高级对象/数组值，仍不需要维护文件。数字无法表示、路径类型冲突、同一原生字段的直接赋值冲突都会报错，错误不回显值。

专用 flags 与扩展选项覆盖 JSON 兼容输入中的相应字段。两个直接赋值若冲突则拒绝；数组追加保留顺序。身份、密钥和默认引用仍由 helper 锁定。

## JSON 兼容入口

`arkcli helper configure` 为自定义接入注册以下叶子参数。原有 Profile 模式保持原契约。

```json
{
  "version": 1,
  "harness": "opencode",
  "provider": {
    "npm": "@ai-sdk/openai-compatible",
    "name": "My Gateway",
    "options": { "headers": { "X-Tenant": "team-a" } }
  },
  "models": {
    "my-model": {
      "limit": { "context": 131072, "output": 16384 },
      "modalities": { "input": ["text", "image"], "output": ["text"] },
      "reasoning": false
    }
  },
  "settings": {}
}
```

包装层只接受 version/harness/provider/models/settings；version 必须为 1，harness 必须等于命令目标。内层是目标 Harness 原生对象，扩展字段不经过 ModelInfo 投影。整数按 int64 保留，浮点数使用可表示的 float64；拒绝重复 key 和多份 JSON。JSON/YAML 可保留原生 null；TOML provider/settings 无法表达 null，写入前拒绝，Codex 的 JSON model catalog 不受此限制。

`--custom-config` 最多接受 4 MiB，`--api-key` 最多接受 1 MiB。较大的配置请用 `@file` 传入，避免超过操作系统的命令行长度限制。

settings 的写入位置随目标确定：Pi 写独立 settings.json（如 compaction），DSH 写插件 entry ID 对应的 config 对象（如 agent-default-model 的非身份设置），其他目标写主配置根对象；OpenClaw 可写 agents.defaults 下的非受管选项，Hermes 可写 model 下的非受管选项。身份与默认模型引用仍由 helper 锁定，不能覆盖。

`provider` 是单个 Provider 条目；`models` 以实际 model ID 为 key，其值是原生模型条目。数组型 catalog 由 adapter 按模型 ID 排序生成；条目内部的数组保留原序。settings 写入主配置根对象，不能替换受管 Provider/model/default 引用容器。没有 models 清单时生成只有连接与模型身份的最小配置，不伪造模型能力；KimiCode 必须提供原生 max_context_size。

| Harness | provider 落点 | models 值的原生字段与落点 |
| --- | --- | --- |
| Claude Code | 无 Provider 对象，provider 必须为空 | 可写多个模型：`label` / `description` / `behavesAs` 进入 settings.modelPicker，其余键作为默认模型的 settings.env 覆盖（例如 CLAUDE_CODE_AUTO_COMPACT_WINDOW）；HAIKU/OPUS/SONNET/FABLE 四个 `ANTHROPIC_DEFAULT_*_MODEL` 槽位、`ANTHROPIC_SMALL_FAST_MODEL`、`CLAUDE_CODE_SUBAGENT_MODEL` 与顶层 `model` 默认跟随 --model，显式 env/settings 可覆盖 |
| Codex | model_providers.arkcli-custom | 每项为原生 model catalog entry，例如 context_window、input_modalities、reasoning/tool fields；生成独立 catalog，context_window 同步默认 model_context_window |
| OpenCode | provider.arkcli-custom | models map，limit.context/output、modalities、reasoning、cost、options 等原生字段 |
| OpenClaw | models.providers.arkcli-custom | Provider 的 models array，contextWindow、maxTokens、input、reasoning、compat 等原生字段 |
| Pi | providers.arkcli-custom | models array，contextWindow、maxTokens、input、reasoning、cost 等原生字段 |
| DeepSeek Harness | llm-pi-ai.providers.arkcli-custom | models array；defaultContextWindow 是 Provider 参数，需显式提供；密钥引用按 scope 隔离；home 为 ARKCLI_CUSTOM_API_KEY，profile 为稳定的独立引用 |
| Hermes | custom_providers[]（name=arkcli-custom） | models dict，context_length 等原生字段；model.default/provider 同步默认选择；`providers:` dict 只读 |
| ZCode | provider.arkcli-custom + `provider_config.json` rules | models map，limit、kinds/defaultKind 等原生字段；3.14+ 同步写 providerRules/modelRules（`inputFormat.supportsImage/supportsVideo/supportsPdf`），旧版本忽略；`--supports-images/--supports-video/--supports-pdf` 只投影到规则，不写入 legacy config.json |
| KimiCode | providers.arkcli-custom | models map，max_context_size、max_output_size、capabilities 等；必须提供正整数 max_context_size |
| Grok | model_providers.arkcli-custom | model table，context_window、max_completion_tokens 等原生字段 |
| WorkBuddy | 无独立 Provider，provider 必须为空 | models array，每项含完整 URL 与密钥，maxInputTokens/maxOutputTokens、supportsToolCall/supportsImages 等；支持既有对象/裸数组文件 |
| Antigravity | 无独立 Provider，provider 必须为空 | `gateway` 块（协议仅显式落盘）+ 默认模型与内联或显式远端目录；双写 `~/.gemini/config/config.json` 与 `~/.antigravity/settings.json`；方舟 base 写 `gateway.url` 前去掉尾部 `/v3`（Antigravity 自己拼 `/v1/chat/completions`） |

表中扩展字段以目标 Harness 对应版本的 schema 为准。arkcli 不声称已验证目标运行时接受任意字段。

API base URL 与密钥由 CLI 参数确定。Provider ID、model 引用、管理标记、credentials refs、catalog 文件路径由 helper 生成；冲突原生值报错。协议选择保留原生字段，例如 Codex wire_api、Pi/OpenClaw/DSH api、OpenCode/ZCode npm；是否支持取决于目标版本。Codex 省略 wire_api 时使用 responses，不自动改成 chat。

重配尽力读取 ownership sidecar，撤销上次仍受管的变更，再应用新数据。记录缺失或损坏时以当前可解析文件为新 baseline；pending 记录仍可用于重配或恢复。已有同名 provider、归属不符和配置漂移均不阻断 configure/reset。实际格式解析、文件 I/O、并发写入及事务失败继续返回错误。新记录含固定 v0 与最后成功读回的 v1；reset 恢复 v0，目标文件内后来修改的字段和新增模型也会还原。独立 sessions、其他客户端、其他 scope 的凭证保留。sidecar 含恢复所需的原始凭证，按 0600 落盘；files 会列出该 sidecar，禁止把它作为普通日志上传。

### 受保护还原 Claude Code CLI

使用 `arkcli helper reset claude-code --claude-profile cli --require-custom-ownership --format json`。该参数在三产品注册，只接受显式 CLI 目标；不支持 Desktop、all 或其他 Harness。它在配置锁内读取并消费 custom 归属记录，有快照时恢复目标文件的初始 v0，覆盖其中的后续修改；旧记录沿用原还原规则。沿用文件事务和现有 reset JSON 格式。

只需要撤销 model/provider 与原生搜索开关、保留 MCP 时，给普通 reset 加 `--model-only`：例如 `arkcli helper reset opencode --model-only --format json`。Codex / DSH 同样支持各自的 scope/profile flags。该模式跳过 `RemoveMCP` 与托管路由，但仍按账本还原原生 WebSearch 关闭状态；Codex / DSH 在服务层只回滚模型条目，不改同一文件里的 MCP 段。Ark-Connector 只拥有连接配置，其链路默认按 model-only 处理（显式 `--model-only=false` 可完整 reset）。

没有有效记录时成功返回，不回退普通 reset，不清理 MCP、原生搜索或 shell 设置，不触碰 Desktop 和 sessions。成功还原后记录被移除，再次执行成功且不修改已恢复的配置。归属记录只提供恢复数据，不作为操作许可，也不依赖 status 返回 `can_reset_custom`。遇到 `unknown flag` 表示 CLI 版本不支持该接口，应升级，不能去掉参数重试。

原生透传没有 Ark 的 131072→128000 换算，没有固定 output=4096、固定 supportsToolCall=true 或按模型名补能力；Profile 模式继续保持旧行为。Claude Code 的旧 ANTHROPIC_API_KEY 会被暂时移除以避免 token 冲突，reset 可恢复；custom 不改 shell rc，不安装 Harness。

Claude Code 默认使用 ANTHROPIC_AUTH_TOKEN；如果原生 env 显式声明 ANTHROPIC_API_KEY 且其值与 --api-key 一致，则使用该原生 API key 通道并暂时移除旧 token。两个通道不能同时声明。有快照时 reset 恢复 v0 的认证字段。多模型清单追加到用户 settings.json 的 `modelPicker`（`options[]` 的 `model` 必填，`label` / `description` / `behavesAs` 可选）；helper 不设置 `replaceBuiltInOptions`，内置 Claude 型号和有效用户已有行都保留；缺少非空字符串 model、或 label/description/behavesAs 类型错误的行会被清理，避免每次启动出现 Settings Warning，有快照时 reset 恢复 v0 的整个模型选择配置；旧版本忽略该键并继续使用 `ANTHROPIC_MODEL`。

Custom Claude Code CLI 的 `ANTHROPIC_DEFAULT_HAIKU_MODEL` / `ANTHROPIC_DEFAULT_OPUS_MODEL` / `ANTHROPIC_DEFAULT_SONNET_MODEL` / `ANTHROPIC_DEFAULT_FABLE_MODEL`、`ANTHROPIC_SMALL_FAST_MODEL`、`CLAUDE_CODE_SUBAGENT_MODEL` 与顶层 `model` 默认全部写为 `--model`，再次配置切换模型时一并更新，避免沿用旧网关的槽位。

另默认写入字符串 `API_TIMEOUT_MS="3000000"`、`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC="1"`、`CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS="1"`。这些默认值允许由 custom JSON 的 `settings.env`、默认模型 env、`--setting-option` 或对应直接 flag（如 `--api-timeout-ms`）显式覆盖。磁盘已有值会被替换并记录原值；有快照时 reset 恢复 v0，删除首次配置后新增的目标字段，目标文件内的后续编辑也会还原。这些默认值仅适用于 custom Claude Code CLI，不适用于 Claude Code Desktop。


## Scope 与目标版本

上游配置全局时显式传参数，不依赖现有默认值。Claude Code 写用户 settings.json；Codex 用 `--codex-config-scope global` 写 CODEX_HOME/config.toml，profile 仍用既有 `--codex-config-scope profile --codex-profile NAME`。DSH 的 global 对应原生 home：`--dsh-config-scope home` 写 DSH_HOME/cordis.patch.yml；profile 用 `--dsh-config-scope profile --dsh-profile NAME` 写 profiles/NAME/cordis.patch.yml。params 的 configuration_scope 返回 flag、default、global_value、choices 与 profile_flag；configure/reset 共用这些选择参数。reset 使用相同参数，只撤销对应 scope 的所有权。DSH profile 需要由 DSH 创建/激活，helper 只写 patch；不同 profile 的凭证 refs 不互相覆盖。

DSH custom 直接写 Cordis entry 数组中的 llm-pi-ai/agent-default-model 配置；避免新版对 settings.yaml 的一次性导入和改名。旧 custom sidecar 仍可 reset；若 DSH 已导入旧文件，则对已导入的 native patch 做同样三方恢复。原生 YAML 标签和未修改的用户字段保留；重复 entry ID 等歧义会在写入前报错。

DSH 的 `settings["compaction-basic"].modelPolicies` 按 provider/model 精确覆盖压缩策略，可经 `--custom-config` 或 `--setting-option 'compaction-basic.modelPolicies[]:json=...'` 传入。Arkcli 不校验策略语义，也不探测或猜测 DSH 版本；按 provider+model 增量合并（保留用户其他 provider 条目、重复项 last-wins），仅丢弃结构性无效条目（非对象或缺 provider/model）。调用方显式传 `--dsh-version <semver>` 或设置 `ARKCLI_DSH_VERSION` 且版本低于 0.1.7-alpha.1 时，跳过 compaction-basic / preset 行写入并告警提示升级 DSH；未声明版本时按传入内容直接写入，旧版本导致的加载失败属于用户版本问题。web/desktop 可通过 `settings["preset-standard"]` 等传入完整 preset 行（含完整 `config.plugins`），Arkcli 整行透传并随 configure/reset 回滚。`--model-only` 会回滚 Arkcli 写入的 compaction-basic / preset 行改动，保留 MCP、原生搜索与用户手改。

Claude Code 的 Anthropic 客户端会在 base URL 后追加 `/v1/messages`；上游传 API origin 或其前缀，如 `https://gateway.example/anthropic`，不要重复追加 `/v1`。可用 `--setting-option 'env.ANTHROPIC_CUSTOM_HEADERS:string=X-Tenant: team-a'` 传该版本的原生请求头。auto-compact-window 是会话压缩设置，不能据此声称模型真实上下文或媒体能力。

Codex 始终生成独立 catalog：模型没有容量元数据时也会写入包含该模型的条目，只是省略 `context_window` / `max_context_window`，避免 Codex 因零容量拒绝模型或模型不出现在列表中；有预算时容量字段写 `E`，压缩阈值写 `min(E, 272000)`。每个条目由 helper 先补齐当前版本要求的原生默认字段，再用 model-option 覆盖；0.161.0/0.166.0 测试输入包括 `supported_reasoning_levels:json=[]`、`shell_type:string=shell_command`、`visibility:string=list`、`supported_in_api:bool=true`、`priority:int=0`、`support_verbosity:bool=false`、`truncation_policy:json={"mode":"tokens","limit":10000}`、`experimental_supported_tools:json=[]` 和 `base_instructions:string=...`。这些是运行时 schema 输入示例；真实模型的能力、instructions 和策略仍由上游确认。还可传 `input_modalities:json=["text","image"]` 与 context_window；不传时 input_modalities 缺省为 `["text"]`。每个额外模型使用 `MODEL::PATH` 前缀。请求头用 `--provider-option http_headers.X-Tenant:string=team-a`。

DSH 0.2.1-rc.5/0.2.2-rc.1 的模型原生字段包括 `input:json=["text","image"]`、`reasoningEfforts:json={"off":null,"high":"high"}`（或 false）；请求策略用 Provider `reasoning:string=high`，请求头用 `headers.X-Tenant:string=team-a`。实际是否使用这些值由模型、网关与运行时共同决定。stock headless profile 不启用凭证服务，不能据其启动环境推导 file-only Key 配置失效；Web Agent 使用 native credential refs。

兼容原则：helper 保留原生透传和既有 scope/default，避免随 Harness 升级自动重写能力字段。上游锁定 Harness 版本并选择该版本的原生字段；升级时验证加载、真实请求和 configure/reset。透传能表达新字段，但不能承诺未来未知 schema 自动兼容。

### Claude / Codex / DSH 的写入记录与连接状态

三者 custom `configured` 都要求当前 scope 的 `.arkcli-custom.json` 写入记录和当前连接一致。Claude Code CLI 只核对 Base URL 与 API key/auth token；Codex 根据 `model_provider` 解析选中的 provider，只核对其 base_url 和 bearer token，不核对模型、provider 名称、协议、调优或 catalog。DSH 保持原有检查：选中 provider/model、provider 参数和 `.credentials.yaml` 对应 ref 的真实值。单独保留 `arkcli-custom` 名称、删除记录或修改连接都不能报告已配置；写入记录用于状态归因与恢复，不作为 configure/reset 的许可条件。DSH 的 home 与 profile custom 记录和凭证引用隔离，reset 只撤销选中范围。仅 MCP patch 不等于模型已配置。

内置 Codex/DSH 同样写 `.arkcli.json` 专属记录、SHA-256 和前后快照；Codex 记录在选中 config 旁，DSH 在选中 scope 的 cordis.patch.yml 旁（兼容旧 settings.yaml 旁的记录）。DSH 支持 home/profile 模型配置，凭据仍在 home 共享文件中。内置 reset 三方撤销后保留无凭证的空记录，避免重复 reset 删除用户后改字段；旧版无记录配置不自动认领，但原配置仍可用。记录可被本机用户编辑，因此只用于管理归属，不作为鉴权或防伪签名。


## 快照与变更检测

新 custom 记录（及 Desktop 原生记录）在写原生文件前持久化 v0 与 pending 标记；完成所有写入并验证读回后发布 v1。v0 保存原始字节和文件是否存在，重配不改变；v1 只记录最后一次成功写入，status 绝不自动接受磁盘变化。两者放在同一个私有 JSON，时间使用 UTC RFC3339；legacy_record 的历史 captured_at 无法确定，不伪造时间。该记录可能包含凭证，禁止上传或输出内容。

`configuration.state` 为 clean/dirty/unknown，`configuration.connection` 为 matches_snapshot/changed/unknown/overridden。changes 返回 path、field（JSON Pointer）、kind、affects_connection；没有 before/after 值。JSON/TOML/YAML 按语义比较，空白和键序变化不 dirty；CC CLI 只把 ANTHROPIC_BASE_URL、ANTHROPIC_API_KEY、ANTHROPIC_AUTH_TOKEN 视为连接字段；apiKeyHelper、model、modelPicker、模型槽位、effort、timeout 和功能开关不影响连接，项目与进程环境覆盖使用同一连接字段范围。picker sidecar 仍用于恢复，缺失、变化或损坏不判连接失效。Codex 的 model/model_* 调优不影响连接，model_providers 只检查记录中与当前选中的 provider；其他 provider 的增删修改只标 dirty。Codex 只比较选中 provider 的 base_url 和 experimental_bearer_token；provider 重命名但 URL/Key 不变、协议/调优字段和 catalog 变化均不判连接失效。Desktop/DSH 原有连接检查保持独立。格式损坏、读取失败或未完成写入为 unknown；非连接 picker 文件的读取异常不改变 connection。

调用方不需要组合上述细节判断异常。`configuration_status` 在 list/status/configure 及 Claude 子项中直接给出 `configured`、`not_configured`、`error`；读取失败、pending、连接变化或覆盖异常均为 error，普通未配置为 not_configured。无关主题 dirty 且连接匹配仍为 configured。status/list 的 configured 布尔与此状态一致；configure 的旧 status 是操作结果，不能代替 configuration_status 的当前观察。旧版本没有该字段时保留旧兼容判断，不能凭空解释成 configured。非法参数等命令执行错误仍使用原来的非零退出及错误响应；Reset 后用同目标 status 查询恢复结果。

Claude all 任一子项 error 则整体 error，全部 configured 才整体 configured。Codex/DSH 无 scope 的聚合查询检查已观察到的各 custom snapshot，任一连接异常优先 error，不挂默认 scope 的 configuration；指定 scope/profile 查询获得定位详情。

configure 的 configuration_before 报告与上次 v1 的差异。写入期间使用文件内容与链接目标的乐观检查，发生变化时停止，回滚只恢复仍为本次所写内容的文件；无法完整回滚时保留 pending 恢复记录。此机制不对第三方进程提供 OS 级互斥，也不能证明另一个客户端已加载配置。当前目录 Claude settings.json / settings.local.json 覆盖只在 status 中报告，不拦截显式写入；进程环境差异只报告 environment_override_unverified。其他终端、管理策略和任意运行时覆盖不在已验证范围。

Reset 恢复选中目标的 v0：原本没有的原生文件被删除，已有文件恢复原始字节。DSH 共享 credentials 只恢复该 scope/profile 的引用，Desktop 共享元数据只恢复本产品条目与选择，保留其他条目。sessions、独立 MCP 文件、shell 与另一客户端均不属于 custom Reset 的目标。Desktop 保留不含快照/凭证的 cleared receipt，防止再次 Reset 误认旧所有权。

安装结果独立于上述配置结果。`--claude-profile all` 的 clients 中 cli/desktop 分别返回 installed/installed_known 与 configuration，顶层安装状态未知。Codex/DSH 的 list 聚合多个 scope，不给聚合行挂默认范围的快照；使用相同 scope/profile 的 status 获取准确配置观察。

无可用记录的普通 reset 仅清理当前目标固定位置的保留 provider/连接字段，保留其他 provider、用户偏好及独立凭据；无法恢复已经丢失的任意历史值。DSH 原生写入自动迁移可识别的旧版扁平凭据布局，无需先 reset。

### Antigravity 模型与协议

- `--wire-protocol` 支持 `genai` 和 `openai`，Plan、Platform、BYOK 都可传。不传则不写 `gateway.wireProtocol`，由 Agy 默认使用 `genai`。方舟接口只走 OpenAI Chat Completions，调用方必须显式传 `--wire-protocol openai`；不要依赖之前的隐式默认。`provider` 只是逐模型归类，不决定协议。
- `--input-modality` 只接受 `text` 和 `image`；未声明就按文本输入，不推断图片或其它模态。`--output-modality` 只接收模型元数据，不写 Agy 原生输出字段。
- 用 `--reasoning-effort` 写模型的原生思考配置：Agy 的 OpenAI gateway 从 `supportsThinking` + `thinkingBudget` 推导 `reasoning_effort`，helper 会把全部档位映射为对应预算（`none=-1`、`minimal=512`、`low=1024`、`medium=4096`、`high/xhigh/max=16384`；`none=-1` 表示关闭思考）；Plan 路径在未显式指定时使用目录为该模型提供的 `DefaultReasoningLevel`。同时在 `models.list` 中把服务端返回的支持档位（含 `none`/`minimal`/`low`/`medium`/`high`/`xhigh`/`max`）完整保留：至少两个档位时展开为 `<模型ID>:<level>` 变体，`displayName` 写成 `<模型名> (<Level>)`，让 Agy `/model` 把可识别档位聚合成级联菜单；只有一个档位时保持单条并写入该档位。也可直接用 `--model-option` 写 `supportsThinking:bool=true`、`thinkingBudget:int=...` 等原生字段；未提供的可选字段不补默认。内联模型上下文窗口可选：未提供时不写 `maxTokens`、由 Agy 默认处理（与 Claude Code / Codex 行为一致）。`--setting-option` 可传 `models.tiers` 或 `models.listSource`；选择显式远端目录时不生成内联列表，也不能搭配内联模型选项。
- `helper configure antigravity` 不写 MCP；原生设置里的 MCP 不能通过模型配置更改。用 `helper params antigravity` 查询字段是否可用于受管模式、允许值和缺省值。

### Antigravity 自定义子代理

- 在现有的 `helper configure antigravity` 后重复传 `--subagent-config <JSON|@文件>`；受管 Plan / Platform 和 BYOK 都可用。每个参数是一份定义，`name`、`description`、`instructions` 必填。示例入参：`{"name":"reviewer","description":"只读审阅变更","instructions":"读取 diff 并返回建议，不修改文件。","model":"inherit"}`。`name` 用小写标识，不占用内置子代理名。可选 `tools` 只声明原生工具名，不安装或修改 MCP。
- 每个定义的 `model` 可选 `inherit` / `flash` / `pro`，不传就用 Agy 原生 `inherit`。需要给档位指定实际模型时，另外显式写 `models.tiers.flash` / `models.tiers.pro`；子代理不使用独立 URL 或 Key。
- 只写指定的 `~/.gemini/config/agents/<name>.md`。已有同名的手写定义、目录式定义或后来被编辑的受管文件不会被覆盖；配置时不传参数就不碰定义。`reset` 和 `reset --model-only` 都清理本产品写入且未被修改的子代理，并释放归属记录；保留手写或已编辑的定义。`--model-only` 不改 MCP。
- `helper params antigravity --format json` 会公布 `subagent-config`，scope 为 `subagent`。配置成功仅代表文件写入成功，未验证子代理实际运行。
