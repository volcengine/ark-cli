# arkcli helper —— 详细参考

Claude Code 统一使用 `claude-code --claude-profile cli|desktop|all`；configure/status 默认 cli，reset 必须显式选择客户端；原生配置、ModelList 和状态判断见 [Desktop 参考](claude-code-desktop.md)。
## 命令与参数

### 全局参数（所有 helper 子命令）

| 参数 | 语义 | helper 里的真实边界 |
|---|---|---|
| `--profile <name>` | 目标 profile | configure 默认当前 active；`mcp` / `supabase` **忽略 active**，默认自动定位账号下的 Agent Plan（含团队版）；`status` / `list` / `reset` 不需要它。显式传不存在的 profile 返回 validation（exit 2） |
| `--format json` | 结构化输出 | configure / mcp / reset / status / list / supabase 都支持；stdout 只放结构，解释走 stderr |
| `--api-key <key>` | 数据面 Key 覆盖 | **helper 不消费**：写入 Agent 的 Key 一律取 profile 存储值，见「凭证来源」。该 flag 只影响其它数据面命令 |
| `--base-url <url>` | 数据面地址覆盖 | **helper 不消费**：写入的 base URL 由 profile 的 `region + type` 派生（`DeriveBaseURLs`）。 |
| `--env prod|stg|boe`、`--debug`、`--lang`、`--page-*`、`--transform` | 控制面/输出/调试 | 与其它命令一致；`--env` 只切控制面环境，不改写入的 base URL |

不存在的组合一律 fail-fast，不要猜：`helper` 全域没有 `--dry-run`。

### 子命令参数

| 子命令 | 位置参数 | 独有参数 |
|---|---|---|
| `helper`（交互向导） | — | `--model <id>`：预填已开通的 Platform Model ID，跳过来源与模型列表；非 Platform profile 传它会报 `交互式 --model 预填仅支持 Platform profile` |
| `helper configure <harness>` | harness | `--model` / `--endpoint`（互斥）、`--with-mcp`、`--with-supabase`、`--with-routing`、`--with-cua`、`--keep-native-websearch`、`--claude-profile cli\|desktop\|all`（默认 cli）、`--codex-config-scope profile\|global` + `--codex-profile <name>`、`--dsh-config-scope home\|profile` + `--dsh-profile <name>` |
| `helper mcp [target]` | 可省略 | `--capability datapro\|web-search\|agent-memory\|cua`、`--ov-resource <库名>`、`--scope global\|project`（project 仅 Trae）、`--keep-native-websearch`、`--profile`、Codex/DSH 范围 flag |
| `helper status <harness>` | harness | `--claude-profile cli\|desktop\|all`（默认 cli）、`--codex-config-scope`/`--codex-profile`、`--dsh-config-scope`/`--dsh-profile` |
| `helper list` | — | 无独有参数（只读） |
| `helper reset <harness>` | harness | `--claude-profile cli\|desktop\|all`（**必填**）、`--codex-config-scope`/`--codex-profile`、`--dsh-config-scope`/`--dsh-profile`、`--scope global\|project`（仅 Trae） |
| `helper supabase` | — | `--profile` |

平台差异：BytePlus 没有 `--with-mcp`/`--with-routing`/`--with-supabase`/`--with-cua`，也没有 Platform `--model`；

## 凭证来源

**helper 写入 Agent 配置的 API Key 永远是 profile 存储的那把**，`--api-key` 与 `ARK_API_KEY` 环境变量都不参与覆盖（`planContext.apiKey` 取存储原值）。按 profile 类型：

| profile 类型 | 写入 Agent 的 Key |
|---|---|
| `platform` | 该 profile 的普通 API Key；Volc/BytePlus 会实时拉取并回写 `available_api_keys` |
| `agent-plan`（个人版） | 专属 Key（`Scene=RealAgentPlanPersonal`）；记录存在但非 Active 时，真人 TTY 会先询问是否轮转，确认后只轮转一次、最多读 3 次状态 |
| `agent-plan-team` / `coding-plan-team` | 席位 Key |
| `agent-plan-team-shared-pool` | 管理员影子席位读到的 Pool Key 原值（非管理员用掩码输入的分发 Key），**不拉普通池/席位/不做 reconcile** |

- 没有可用 Key 时 fail-fast：提示 `arkcli auth apikey`（选普通 Key）或 `arkcli profile apikey refresh`（同步后端 Key），不会静默写入占位符。
- 拉取到与存储值不同时会在 stderr 报告 Key 变更（掩码形式）。
- `--with-mcp` 注入的豆包搜索 / dataPro / openviking-controlplane 使用**同一把 plan Key**；`openviking-dataplane` 使用的是 OpenViking 库自己的访问 Key（经 vikingdb 两步获取），不是 plan Key。
- 写入 Agent 的 Key 不会随后续 JWT/STS 续期自动更新，Key 轮换后必须重新 configure。

## 配置归属与撤销

Claude Code、Codex、DSH 的 `configured` 表示 ArkCLI 写入记录与当前受管连接匹配，不是只检测配置文件存在、URL、Key 或 `arkcli-*` provider 名称，也不证明客户端已加载或推理成功。MCP 安装状态单独显示，不代表模型已配置。

- Claude CLI 使用现有 picker sidecar 的 `managed_by=arkcli` 和连接指纹；Desktop 使用独立准备记录。
- Codex 内置配置在所选 `config.toml` / `<profile>.config.toml` 旁写 `.arkcli.json`，记录专属标识、连接 SHA-256 和写入前后快照；核对当前选中的 provider、model、provider 字段和 catalog 路径。global 与命名 profile 分开记录和 reset。
- DSH 内置配置在 `settings.yaml.arkcli.json` 记录同样证据，核对默认模型、provider 和 `.credentials.yaml` 中实际引用的 Key。内置 model/provider 仍是 home 共享层；`--dsh-config-scope` 仅选择内置 MCP patch 的范围，不应将其描述成内置模型完全隔离。
- 无记录的旧配置仍可被客户端使用，但不会自动认领；显式重新 configure 才生成记录。改连接字段后显示未匹配；改无关主题、注释等不影响识别。读取错误显示未知，不写文件。

Codex/DSH 新内置记录使用与 custom 相同的三方撤销规则：比较写入前、写入后、当前值，恢复仍属于本次写入的字段，保留后改字段和其他 scope。reset 后留下不含凭证的空记录，阻止重复 reset 把保留的用户修改当成旧版配置删除；重新 configure 可再次使用。旧版无记录的显式 reset 保留既有迁移清理规则。完整记录含恢复所需凭证，权限为 `0600`，不能上传或作为普通日志展示。标识与摘要是本机管理证据，不是不可伪造的签名，也不用于鉴权。

Custom 配置的 Claude CLI / Codex 连接状态只比较受管 Base URL 与 API Key：Claude 读取 `ANTHROPIC_BASE_URL`、`ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN`；Codex 读取当前 `model_provider` 指向的 `base_url` 和 `experimental_bearer_token`。模型、推理参数、provider 展示信息、trust 条目、catalog 和 arkcli picker 缓存的差异仍可出现在 `configuration.changes`，但不导致 `configuration_status=error`。连接文件缺失、不可解析或地址/凭证不匹配仍报 error。相邻托管收据和完整快照继续用于归属确认与 reset；检测不自动重建缓存、不改快照、不验证在线可用性。此规则不改变内置 Platform 配置、Claude Desktop、DSH 的连接判断。

### 配置结果

非交互配置使用 `arkcli helper configure <target> --profile <name> --endpoint <ep-id> --yes --format json`，目标和 Endpoint 仍须通过现有资格、身份和模型校验。成功 stdout 字段：

| 字段 | 含义 |
|---|---|
| `harness` / `profile_name` | 目标 Agent 与本次选中的 ArkCLI profile |
| `files` | 已写入的本地配置文件路径 |
| `model` / `base_url` | 写入的模型或 Endpoint 及调用地址 |
| `status` | 普通目标及 Desktop 原生写入为 `configured`；旧版 Desktop 准备文件为 `pending_activation` |
| `runtime_verified` | 固定 false；尚未证明第三方进程已加载配置或完成推理 |
| `activation_hint` | 可选，Codex / DeepSeek Harness / ZCode 的现有启动或重载提示，或 Desktop 的重启加载提示；人类可读，不解析其中的文本做状态机 |
| `mcp_servers` | 可选，实际配置的 MCP 名称 |
| `profile` / `plan_type` | 选中的 ArkCLI profile 与配置类型；`profile_name` 保持相同 profile 值 |
| `installed` / `installed_known` / `reconfigured` | 安装探测结果、是否可探测，以及是否重新配置；不证明运行时可用 |
| `transaction` | 本地事务提交结果，包含 `status` / `files` / `paths`；完整语义见下文 |

输出不包含 API Key，错误仍沿用现有退出码/错误契约。提示与警告在 stderr。Helper 把当次 Key 写入第三方配置；后续 JWT/STS 续期不会同步该文件，Key 变更后须再次配置。员工套餐不授权 Helper 配置或推理的边界不变。

写入前 Helper 会先向控制面确认本次 Key 仍归属当前账号且为 `Active`（Volc 产品）：

- 个人 Plan / Platform profile 使用 profile 的 Key；team / shared-pool 席位 Key 保持历史行为（不探测）。custom 接入只有在 `--api-key` 等于目标 profile 的 default Key（即 Key 由 profile 提供）时才检查/刷新。显式自定义 Key（第三方网关、跨账号 Key）不做火山控制面探测，避免影响合法的 custom 配置。
- `disabled` / 已轮换 / 不可见：若 Key 来自 profile，先自动刷新一次 profile Key 池并用新 Key 重试；刷新后仍是 `disabled` / 不可见才以退出码 2 失败（`api_key_disabled` / `api_key_invalid`）。显式 `--api-key` 没有可刷新来源，直接失败。失败时都不会写入任何 harness 文件。
- 网络 / 未登录等无法判断的情况只在 stderr 警告并继续，避免离线或跨环境配置被阻断。
- `--skip-key-check` 显式跳过写入前检查；离线、非火山网关或已知控制面不可用时使用。
- 该检查只证明 Key 在控制面为 Active，不证明目标 Agent 已加载或推理成功；`runtime_verified` 仍为 false。
## `--dry-run` 边界

`arkcli helper` 整个命令域不注册 `--dry-run`。这些命令负责 TTY
交互、本地 harness 配置、MCP 注入或外部工具安装，不是 API request
参数预览。传入该 flag 应直接报 unknown flag，不能静默忽略，也不能
输出虚假成功。

## 三方渠道订单首用签署

抖店/移动商城等三方渠道购买的个人版 plan，在 `arkcli helper` / `helper configure`
配置前会被数据协议签署闸门拦截——TTY 下走一屏式交互签署（数字键打开协议 · Space 勾选 · Enter 继续 · Esc 返回上一步 · Ctrl+C 退出），
非 TTY 硬拒 `plan_agreement_required`（`--yes` 不放行，逃生 env
`ARKCLI_ALLOW_HEADLESS_PLAN_AGREEMENT=1`）。详见
[`../../arkcli-plans/references/arkcli-plans-agreement-signing.md`](../../arkcli-plans/references/arkcli-plans-agreement-signing.md)。

执行 `configure/reset/mcp/supabase` 前，Agent 必须展示准确 target、
profile、scope 与文件落点并取得确认；只能用 `helper list` / `helper status` 做只读检查。
不要生成 `arkcli --dry-run helper ...` 或
`arkcli helper ... --dry-run`。

## IPC / Pipe 调用契约

Helper 作为第三方 Agent 的本地能力入口时，按进程契约消费，不要解析人类可读表格：

- **成功**：业务 JSON 只写 stdout，进程退出码 `0`；进度/提示写 stderr，不得混入 stdout。
- **失败**：错误信封只写 stderr，stdout 保持为空。信封固定为
  `{"ok": false, "error": {"type": "...", "message": "...", "trace_id": "..."}}`。
  退出码按错误类别：`1` 一般错误、`2` 参数/资格校验、`3` 认证、`4` 网络、`5` 服务端 API。
- 调用方必须同时捕获 stdout 与 stderr；只读 stdout 会把失败误判为“无输出”。
- 只读探测（`helper list` / `helper status`）不联网、不刷新凭证、不写文件；
  写命令（`configure` / `mcp` / `reset` / `setup`）成功后附带
  `transaction: {"status": "committed", "files": <n>, "paths": [...]}`。
- `transaction.paths[]` 是本命令实际改写/删除过的全部本地文件（按首次写入顺序），
  `transaction.files` 是同一集合的数量。MCP 注入、shell rc、Skill 凭证等
  非 configurator 主配置的写入也包含在这里，是 IPC 调用方判断“哪些文件变了”的
  权威来源。
- 成功 JSON 的 `files[]` 是 configurator 主配置落点（模型/provider，以及 MCP-only
  host 的主文件）；`helper mcp` 不返回 `files[]`，用 `mcp_servers[]` +
  `transaction.paths[]`。不要把 `files[]` 当成完整写入集合。
- 非交互调用必须显式传 target；账号存在多个 Agent Plan profile 时必须显式传
  `--profile`。不要依赖宿主环境变量探测，也不要依赖 TTY 交互。
- 写命令失败时，本次命令已写入的本地配置按事务回滚；错误消息会追加回滚结果
  （含回滚失败的文件）。调用方应把 `ok=false` 视为“可能已回滚”，不要假设部分配置已生效。

## `arkcli helper mcp [target]`

这是**不改 model / provider / base_url**的非交互 Harness 工具入口。不传 `--capability` 时完全保持存量行为：**个人版 `agent-plan` 四台 MCP**(豆包搜索 + DataPro + OpenViking 数据面/控制面)，**团队版 `agent-plan-team` 两台 MCP**(豆包搜索 + DataPro)。传 `--capability` 时只配所选单项，不带入其他已开启工具。

```
arkcli helper mcp [target] [--capability <datapro|web-search|agent-memory|cua>] [--profile <plan-profile>] [--ov-resource <库名>] [--scope global|project] [--keep-native-websearch] [--codex-config-scope profile|global] [--codex-profile <name>] [--dsh-config-scope home|profile] [--dsh-profile <name>]
```

- `target`(可选位置参数):MCP 支持 `claude-code` | `codex` | `opencode` | `openclaw` | `trae` | `deepseek-harness`；CUA 还支持 `hermes` | `pi`。
  - 传了 → 配这个(显式优先于检测)。
  - 不传 → 自动检测当前宿主 agent(host)作 target。
- `--profile`(可选):指定用哪个 Agent Plan profile 的 key/身份。默认自动定位账号下唯一的 Agent Plan profile(`agent-plan` 或 `agent-plan-team` 都可;但**团队版不含 OpenViking**,见下)。
- `--capability`(可选):不传即整组 MCP；传入后仅接受下表稳定能力名。
- `--ov-resource`(可选):仅整组 MCP 或 `--capability agent-memory` 使用，指定 openviking-dataplane 绑定的 OpenViking 库。显式选其它 capability 时传该 flag 会报错。
- `--scope`(可选,**仅 Trae**):`global`(默认)写用户级 `~/.trae/mcp.json`;`project` 写当前目录 `./.trae/mcp.json`。其它 agent 传 `--scope project` 会报错(一律用户级全局)。
- `--keep-native-websearch`(可选):仅整组 MCP 或 `--capability web-search` 使用。豆包搜索配置成功后保留目标 Agent 的原生 WebSearch；不传时采用推荐默认值“关闭原生 WebSearch”。
- `--codex-config-scope`(可选,**仅 Codex**):`profile`(默认)写 `~/.codex/<profile>.config.toml`;`global` 写 `~/.codex/config.toml`。
- `--codex-profile`(可选,**仅 Codex profile 模式**):Codex profile 名,默认 `arkcli`。
- `--dsh-config-scope`(可选,**仅 DeepSeek Harness**):`home`(默认)写 `$DSH_HOME/cordis.patch.yml`;`profile` 写 `$DSH_HOME/profiles/<name>/cordis.patch.yml`。
- `--dsh-profile`(可选,**仅 DSH profile 模式**):与 `--dsh-config-scope profile` 一起使用；Helper 会确保对应 profile 目录存在。

### 单能力矩阵

| `--capability` | profile 范围 | 精确动作 |
|---|---|---|
| `datapro` | 个人版 / 团队版 | 只注入 `dataPro-search`；不查 OpenViking，不安装豆包搜索 Skill |
| `web-search` | 个人版 / 团队版 | 只注入搜索 MCP + 安装 `byted-web-search` + 写 Skill 凭证；默认关闭原生 WebSearch |
| `agent-memory` | **仅个人版** | 只配 OpenViking control-plane，有库时同时配 data-plane；团队版 fail-fast |
| `cua` | **仅个人版 Medium/Large/Max** | 只给位置参数指定的 target 安装 `byted-util-ark-cua` Skill；仅本地读 profile 资格，不刷新 Plan Key、不注入 MCP、不写模型、不扫描其他 Agent；安装失败返回非零 |

profile 仍完全复用现有 `--profile`：账号只有一个 Agent Plan profile 时自动选择；个人版与团队版并存时必须显式指定。不增加另一个 agentplan/team 参数。

### target 解析顺序(host ≠ target)

```
1. 给了位置参数 target?        → 用它(忽略检测)
2. 没给 → 检测当前 host:
     CLAUDECODE=1 / AI_AGENT=claude-code_*   → claude-code
     OPENCODE=1                              → opencode
     OPENCLAW_SHELL=… / OPENCLAW_CLI=1       → openclaw
   唯一命中 → 用它
3. 测不出(host 是 cursor/gemini/codex/trae 等不被检测的 agent,或多信号冲突)
     → 报错,要求显式指定;不静默猜
```

> 检测读的是 arkcli 进程从宿主继承的环境变量(skill 用 Bash 调 arkcli 时天然继承)。
> 这些信号均经源码/实测核实;配置类 env(`OPENCODE_CONFIG_DIR` / `OPENCLAW_CONFIG_PATH`)不作信号。
> Codex / Trae(AI IDE)**不做运行态宿主检测**(无经核实的环境信号),只能显式 `arkcli helper mcp codex` / `arkcli helper mcp trae`。

### Agent Plan profile 定位

dataPro / openviking-dataplane / openviking-controlplane 的 key 必须来自 Agent Plan(OpenViking 两台仅个人版注入),所以命令**不看当前 active profile**,而是:

- `--profile P` 给了 → 用 P(若 P 不是 Agent Plan 类型 → 报错)。
- 没给 → 扫所有 profile 找 Agent Plan(`agent-plan` 或 `agent-plan-team` 都行;注意**两者不等价** —— 团队版不注入 OpenViking 两台):0 个 → 引导 `auth login`;1 个 → 直接用;多个(含个人版 + 团队版并存)→ 要求 `--profile` 指定。

豆包搜索(web-search / askecho)、dataPro、openviking-controlplane 三台都用该 profile 的 plan API Key(`RawDefaultAPIKey`,与 `arkcli profile show` 显示的 default key 同一把),不再单独取"搜索专属 key"。豆包搜索的 MCP 子进程使用 `ASK_ECHO_SEARCH_INFINITY_API_KEY`；`byted-web-search` 是另一个进程，Helper 会在安装后通过标准 `skills list --json` 返回的实际路径，将同一把 Key 原子写入 Skill 根目录 `.env` 的 `WEB_SEARCH_API_KEY`，权限为 `0600`。Helper 不修改第三方 Skill 源码、不把 Key 写到全局 shell 环境，也不在输出中展示 Key。Skill 安装或凭证写入失败时，命令报错并保持原生 WebSearch 不变。(**团队版不注入 openviking-controlplane**,实际只前两台用这把 key。)

### OpenViking 库定位(openviking-dataplane;**仅个人版 agent-plan**)

> **团队版 `agent-plan-team` 与 OpenViking 无关**:命令对团队版直接跳过本节整套列库/取 key 流程,两台 OV 都不注入。以下只适用于个人版。

openviking-dataplane 的 `Authorization: Bearer <key>` 绑定到具体 OpenViking 库。命令先 `ListOpenVikingCollections`(走 vikingdb service,Project/ProjectName 传空 = 全账号)拿到 `{库名 ↔ ResourceID}`,再按 `--ov-resource` 选库:

- 0 库 → 跳过 openviking-dataplane(另三台包括 openviking-controlplane 照常注入)+ 引导 create URL。
- 1 库 → 直接用。
- 多库 + 给了 `--ov-resource` → 按库名(或 ResourceID)精确匹配;未命中 → 报错列出可选库名。
- 多库 + 没给 → 报错列出所有库名；skill 只把本次错误返回的真实库名交给宿主结构化选择能力，选定后带 `--ov-resource` 重跑（不写死任何宿主工具名，不凭记忆补库；无结构化选择能力时用精简编号列表）；`arkcli helper` 出 TTY picker。

选定库后 `AccessOpenVikingApiKey(ResourceID, UserID=default, Project=库的 Project)` 取库 key;失败 → 写占位符。

> `openviking-controlplane` 不经过上述流程,只需 Agent Plan API Key,**个人版**始终随 Plan 注入,不受 OV 库数量影响(**团队版不注入**)。

### 输出样例

只给 Codex 安装 CUA：

```
✓ 已为 codex 安装云电脑 skill (plan: agent-plan_cn-beijing)
请重启 Codex 以加载新安装的能力。
```

个人版 `agent-plan` —— 四台全注入:

```
✓ 已为 claude-code 注入 MCP → [mcp-server-askecho-search-infinity dataPro-search openviking-dataplane openviking-controlplane]  (plan: agent-plan_cn-beijing)
✓ claude-code 原生 WebSearch 已关闭（项目级）→ /repo/.claude/settings.json
快捷恢复：arkcli helper reset claude-code --claude-profile cli（同时移除 ArkCLI 写入的模型/provider/MCP 配置）
提示:Claude Code 需重启后才会加载新注入的 MCP。
```

团队版 `agent-plan-team` —— 只两台(与 OpenViking 无关,自动跳过两台 OV):

```
团队版 Agent Plan 不含 OpenViking,已跳过数据面/控制面两台 MCP。
✓ 已为 claude-code 注入 MCP → [mcp-server-askecho-search-infinity dataPro-search]  (plan: agent-plan-team_cn-beijing_team)
✓ claude-code 原生 WebSearch 已关闭（项目级）→ /repo/.claude/settings.json
快捷恢复：arkcli helper reset claude-code --claude-profile cli（同时移除 ArkCLI 写入的模型/provider/MCP 配置）
提示:Claude Code 需重启后才会加载新注入的 MCP。
```

### 各 agent 的落点

| target | MCP 写入文件 | 重载方式 |
|--------|-------------|---------|
| claude-code | `~/.claude.json`(`mcpServers.*`)；model 在另一文件 `~/.claude/settings.json`,本命令不碰 | 重启 |
| codex | 默认 profile `~/.codex/arkcli.config.toml`(`mcp_servers.*`);`--codex-config-scope global` → `~/.codex/config.toml` | profile:用 `codex --profile <name>` 启动;global:重启 Codex CLI/TUI/App/IDE |
| opencode | `~/.config/opencode/opencode.json`(`mcp.*`,merge 保留其它键) | 重启 |
| openclaw | `~/.openclaw/openclaw.json`(`mcp.servers.*` + 启用 mcporter skill) | 重启 |
| trae | 默认 `~/.trae/mcp.json`(`mcpServers.*`,与 claude 同构);`--scope project` → `./.trae/mcp.json`。model 在 CLI 的 `$TRAE_HOME/traecli.toml`(custom model;`$TRAE_HOME` 默认 `~/.trae`) | 全局:去「设置 → MCP」确认 MCP 已启用 + 重启;项目级:开「启用项目级 MCP」开关 + 重开项目;model 改动需重启 Trae CLI |
| deepseek-harness | 默认 `$DSH_HOME/profiles/<name>/cordis.patch.yml`(`--dsh-profile <name>` 必填);`--dsh-config-scope home` → `$DSH_HOME/cordis.patch.yml` | 重启 `dsh --profile <name>`(profile scope);home 层全局生效 |
| zcode | `$ZCODE_HOME/cli/config.json`（默认 `~/.zcode/cli/config.json`，`mcp.servers.*`）；model/provider 双写 `$ZCODE_HOME/v2/config.json` 与 `$ZCODE_HOME/v2/provider_config.json`（3.14+ rules） | 完全退出 ZCode 主进程后重新打开并新建会话；旧会话不会热加载 provider 配置 |
| kimi-code | `$KIMI_CODE_HOME/mcp.json`（默认 `~/.kimi-code/mcp.json`）；model/provider 在 `$KIMI_CODE_HOME/config.toml` | 重启 KimiCode |
| cursor | `~/.cursor/mcp.json`（`mcpServers.*`）；model 选择写 `~/.cursor/cli-config.json`（只选 Cursor 自带模型，不支持 BYOK） | 重启 Cursor / 重载 MCP；model 改动需重启 Cursor CLI |
| grok | `$GROK_HOME/mcp.json`（默认 `~/.grok/mcp.json`）；model/provider 在 `$GROK_HOME/config.toml` | 重启 Grok |
| workbuddy | 同时写 `~/.workbuddy-ai/mcp.json`、`~/.workbuddy/mcp.json` 与 `~/.codebuddy/mcp.json`(`mcpServers.*`,与 claude 同构);model 清单写各自 `models.json`(OpenAI 兼容,arkcli 项打 `arkcliManaged` marker) | 重启 CodeBuddy IDE |
| antigravity | 两份 MCP 落点同时写：`~/.gemini/config/mcp_config.json`（agy/App；stdio `command/args/env`，streamable HTTP 写 legacy 键 `serverUrl`，agy 1.5.30 两个键都认、更早版本只认它）与 `~/.gemini/settings.json`（Gemini CLI；streamable HTTP 用官方键 `httpUrl`）。model 只写用户级 gateway 块，双写 `~/.gemini/config/config.json`（agy ≥1.5 / App ≥2.30 读取，实测）与 `~/.antigravity/settings.json`（旧 App 版本）。读回时两份合成一份视图 | 重启 Antigravity App / 新开 `agy` 会话 / 重启 Gemini CLI；网关模式不再走 Google 登录 |

### 原生 WebSearch 的选择与精确落点

TTY 配置豆包搜索时，在 MCP 与 Skill 都成功后展示“关闭原生 WebSearch（推荐）/保留原生 WebSearch”。非交互 `helper mcp` 与 `helper configure --with-mcp|--with-routing` 默认关闭；传 `--keep-native-websearch` 时不写下表字段。

| target | 关闭方式 | 范围 | reset 行为 |
|--------|----------|------|------------|
| claude-code | 项目根 `.claude/settings.json`：`permissions.deny` 加入 `WebSearch` | 项目级 | 只撤销 ArkCLI 加入的值 |
| codex | 项目根 `.codex/config.toml`：`web_search = "disabled"` | 项目级；与 Codex model/MCP 的 profile/global 范围独立 | 恢复原值或删除 ArkCLI 新增字段 |
| opencode | 项目根 `opencode.json`：`permission.websearch = "deny"` | 项目级 | 恢复原值或删除 ArkCLI 新增字段 |
| openclaw | `~/.openclaw/openclaw.json`：`tools.web.search.enabled = false` | 用户全局 | 恢复原值或删除 ArkCLI 新增字段 |
| trae | 项目根 `.trae/hooks.json`：`PreToolUse` 精确拒绝 `^(WebSearch\|web_search)$` | 项目级；需在 `TRAE Settings > Hooks` 启用项目 | 只移除 ArkCLI 的精确 Hook |
| hermes | `~/.hermes/config.yaml`：`agent.disabled_toolsets` 加入 `search` | 用户全局；当前 Hermes 尚不支持 MCP，暂不会由 helper 触发 | 后续 MCP 支持接入后沿用同一可逆策略 |
| deepseek-harness | patch 层对 `@deepseek-ai/dsh-tool-web` 加 `disabled: true`(`arkcli_managed: tool-web` marker) | profile 级(profile 层 patch) | 只移除 ArkCLI 注入的 marker entry；用户原本关闭不接管 |

边界：只关闭 `WebSearch/web_search`。不得把 `webfetch`、`web_extract`、`x_search`、浏览器工具或 Hermes 的整个 `web` toolset 一起关闭。

触发条件：只有豆包搜索被选择、MCP/Skill 配置成功且用户未选择保留时才写上述配置。普通 `helper configure`、Platform/Coding Plan、选择跳过豆包搜索、MCP 注入失败或传 `--keep-native-websearch` 都保持原路径不变。若关闭原生搜索失败，命令明确输出“豆包搜索已配置，但原生搜索关闭失败”，不得把部分成功包装成全部成功。

## ZCode 模型 limit 与网关边界

`helper configure zcode` 双写 `$ZCODE_HOME/v2/config.json`（默认
`~/.zcode/v2/config.json`）和 3.14+ 的 `$ZCODE_HOME/v2/provider_config.json`
rules。旧版本忽略后者；3.14+ 从 rules 读取 provider/model。Plan 模型的 `limit` 优先来自套餐模型接口的
`ModelCapability`；ArkModels 只补缺失字段，最后才使用内置兼容表补仍未知的字段，
不根据临时模型名称动态猜测：

- `limit.context` 原样保留 `context_window`，供 ZCode 计算上下文与自动压缩；
- `limit.output` 来自 `max_completion_tokens`，但写配置时把已知二进制 KiB 近似值
  转成方舟网关的十进制上限，例如 `131072 -> 128000`、
  `262144 -> 256000`、`393216 -> 384000`；已是十进制或不符合已知规则的值不变；
- 任一字段无权威值就只省略该字段；两者都未知时省略整个 `limit`。动态路由别名
  `ark-code-latest` 没有目标元数据时不继承任一静态模型的 limit。

Plan 模型列表必须区分两条来源：交互式「智能路由」只使用 LatestModel 路由候选；
「指定具体模型」以及写入 Agent 的模型目录只使用 VirtualModelID，并额外保留
`ark-code-latest` 合成入口。可用的低/中/高负载只在服务端返回
`Load.Status=1` 且 `Load.Level=1/2/3` 时展示。

Helper 的具体候选、写入 Agent 的模型目录和 `configure --model` 共用文本对话资格校验：
允许文本输出模型的 image/video/audio 输入；排除生图、生视频、Embedding、专用 TTS/ASR
以及不能确认用途的条目。套餐 `ModelCapability` 优先，缺失字段才使用 ArkModels 元数据。
输出模态缺失时，只有能匹配同套餐 LatestModel 文本路由候选的直接 ModelName 才保留；
`ark-code-latest` 仍作为动态路由入口保留。清单查询失败或没有合格模型时，配置命令报错，
不写 Harness 配置；显式 `--model` 也不能绕过当前套餐的合格清单。

若 ZCode 报 `InvalidParameter` 400 且请求模型的输出上限超过网关限制，先使用新版本
ArkCLI 重新执行原 `arkcli helper configure zcode --profile ... --model ...`，再完全退出
ZCode 主进程、重新打开并新建会话；只切换模型或继续使用旧会话不会热加载 provider
配置。不要把 `limit.context` 一并改成十进制，也不要长期手改生成配置。

## `arkcli helper status <harness>`

这是面向 Agent / IPC / Pipe 调用方的**只读体检入口**：只读本机文件，不读账号、
不刷新凭证、不联网、不写文件、不触发安装。版本只从本机安装产物读取（npm
`package.json`、Claude Code 原生版本目录与 Claude Desktop 内嵌 `claude-code`、
Codex 应用内 `codex-package.json` 与 IDE 扩展、DSH 应用 `Info.plist` / npm 全局包 /
npx 缓存 `package.json`、Antigravity App/IDE 的 `Info.plist` 或 Windows 注册表版本
与 `agy --version`）；仅当 CLI 没有可读的安装元数据时才回退到有界的
`<cli> --version`，读不到就留空，不猜测。

```bash
arkcli helper status <harness>
arkcli helper status claude-code                      # 默认 --claude-profile cli
arkcli helper status claude-code --claude-profile desktop
arkcli helper status claude-code --claude-profile all
arkcli helper status codex --codex-profile arkcli
arkcli helper status codex --codex-config-scope global
arkcli helper status deepseek-harness --dsh-profile default
arkcli helper status deepseek-harness --dsh-config-scope home
```

`--claude-profile` 默认 `cli`，查 Desktop 必须显式传 `desktop`（或 `all` 同时返回两套）；与 `configure`/`reset` 的取值一致。

人类可读输出是一行表格（`HARNESS / INSTALLED / CONFIGURED / MODEL / MCP / SEARCH /
SETTINGS`）。`--format json` 返回稳定字段：

| 字段 | 语义 |
|---|---|
| `harness` / `display_name` | 稳定 harness ID 与展示名 |
| `installed` | 安装探测结果：命令行 harness 探测 PATH 与确定性安装路径，桌面应用探测应用包 |
| `installed_known` | 探测是否得到确定结论；`false` 时 `installed` 无意义（如 Linux 上未登记安装布局的桌面应用） |
| `version` | 当前 harness 的版本对象（Claude Code / Codex / DeepSeek Harness / Antigravity）：`primary` 为单值代表版本（CLI 优先，其次 desktop/app/ide/npx；高优先级安装面存在但版本未知时为空，不降级取其它面）；`surfaces[]` 为所有读取同一配置的安装面，`kind` 为 `cli`/`desktop`（Claude Desktop 内嵌 claude-code、DSH Desktop）/`app`（Codex 应用内捆绑 codex、Antigravity App）/`ide`（编辑器扩展内 codex、Antigravity IDE）/`npx`（DSH npx 缓存）；`complete` 为 `false` 表示某个探测未完整枚举（读失败/超时/扫描截断）；读不到则省略，不猜测 |
| `detect_command` | 实际用于探测的命令；空表示不探测 |
| `configured` | 是否检测到 ArkCLI 托管的配置标记（model/provider 或 MCP） |
| `supports_model` / `supports_mcp` | 当前**编译产品**与 harness 共同决定的能力 |
| `native_search_supported` | harness 是否具备 ArkCLI 可管理的原生搜索关闭能力 |
| `config_scope` / `profile_name` | 仅显式选择 Codex / DSH 配置范围时返回；Codex 为 `profile|global`，DSH 为 `profile|home`。profile 名分别是 `--codex-profile` / `--dsh-profile` |
| `settings_path` / `mcp_path` | 主配置与 MCP 配置落点；不适用时为空 |
| `files[]` | `path` / `exists` / `mode`（四位八进制）/ `size`；始终返回数组 |
| `mcp_servers[]` | ArkCLI 内置 MCP server 状态对象数组：`name` / `transport` / `installed` / `key_state`（`real`/`placeholder`/`absent`）；`supports_mcp=false` 时为空数组 |
| `mcp_status_error` | MCP 状态读取失败原因；不能把失败当作“未注入” |

`version.surfaces[]` 中 `version` 为空表示该来源存在但版本未知；上层做版本门禁时应使用
完整 `surfaces` 列表。当前 CLI 只上报探测选中的那一份（PATH 优先，其次已知安装目录），
不枚举同一 CLI 在 nvm/fnm 等目录下的所有副本；Claude Desktop 内嵌 claude-code 取最新的
已安装版本；Codex IDE 扩展与 DSH npx 缓存按版本去重后全部上报；Antigravity 同时上报
`cli`（`agy`）、`app`（Antigravity App）与 `ide`（Antigravity IDE）三个安装面，优先顺序
为 cli > app > ide。`complete=false` 时上层
应按未知/保守策略处理。`helper list` 不返回版本，版本门禁统一使用 `helper status`。

边界：

- `configured=false` 只表示没有 ArkCLI 托管标记，不表示 Agent 不能工作。
- Codex / DSH 不带范围 flag 时保持历史聚合状态；要查某个 profile 必须显式传
  `--codex-profile` 或 `--dsh-profile`。Codex 的 `--codex-profile` 隐含
  `--codex-config-scope profile`；DSH 的 `--dsh-profile` 隐含
  `--dsh-config-scope profile`。不匹配 harness 的范围 flag 一律 fail-fast。
- DSH 的 model/provider 配置可能在 home 层共享，也可能由 profile 层
  `cordis.patch.yml` 注入。`--dsh-config-scope profile` 会把 `mcp_path` 指向该
  profile 的 patch，并在该 patch 中发现 ArkCLI 托管 provider 或 MCP 时报
  `configured=true`。
- `installed=false && installed_known=true` 才能提示“未安装”；`installed_known=false`
  时必须提示“无法自动判定”。
- `files[].mode` 用于发现 `0644` 等过宽权限；凭证文件预期为 `0600`。
- 该命令不接受 `--dry-run`，也不替代 `configure/reset` 的写前确认。
- `--api-key` / `--base-url` 对该命令无意义（只读本机文件），传了也不会改变结果。

## 本地写入事务与回滚

`helper configure` / `helper mcp` / `helper reset` / 交互向导把**整条命令**视为一个本地文件事务：

- 每个文件在第一次被改写或删除前先做内存快照（同一路径只快照一次）；
- 命令成功时提交，所有写入保留；
- 命令任意一步失败时，按写入逆序恢复所有已改文件、删除本次新建的文件、重建本次删除的文件（保留原权限）；
- 回滚失败不会吞掉原错误：命令仍返回原错误，并追加一条本地化提示，列出未能恢复的文件；
- 快照失败会拒绝写入，避免留下无法回滚的半套配置。

边界：

- 事务只覆盖 ArkCLI 通过统一原子写与受控删除写入的本机配置文件（含 Skill 凭证 `.env`）；Agent 安装、`npm` / `npx skills add` 下载、外部 CLI 登录态等外部副作用**不在事务内**，只能 best-effort。
- DSH 的 `settings.yaml` + `.credentials.yaml` 双文件仍有自己的原子事务；它嵌套在命令级事务内，由命令级事务统一收口。
- `--dry-run` 不写入，也不开启事务。

非 human 格式下，`configure` / `mcp` / `reset` 成功输出新增：

```json
"transaction": {"status": "committed", "files": 3, "paths": ["/home/u/.claude/settings.json", "/home/u/.claude.json", "/home/u/.claude/skills/byted-web-search/.env"]}
```

`files` 是本命令实际快照过的不同路径数；`paths` 是同一集合的完整路径（按首次写入
顺序）；`0` / `[]` 表示命令成功但没有改写任何本地配置（例如 CUA 只安装外部 Skill）。
快照可能包含为回滚而记录、但最终内容未变的文件；调用方以 `paths` 作为“本命令涉及
哪些本地文件”的权威集合。

## 错误与边界 case

| 现象 | 原因 | 处理 |
|------|------|------|
| `未知 --capability` | 传了服务端 HarnessName、MCP server ID 或 `all` | 只用 `datapro` / `web-search` / `agent-memory` / `cua`；要整组时去掉该 flag |
| `agent-memory 仅支持 Agent Plan 个人版` | `--profile` 指向 `agent-plan-team` | 换个人版 profile；团队版不含 OpenViking |
| `cua 仅支持 Agent Plan 个人版 Medium/Large/Max` | profile 是团队版或个人版 Small | 换合格的个人版 profile，不要改用 `configure --with-cua` 绕过资格闸 |
| `无法确定要配置哪个 agent` | host 不是可检测的 3 个 / 信号冲突 / 无信号(含 Codex / Trae / DSH / ZCode / WorkBuddy 等) | 显式 `arkcli helper mcp <claude-code\|codex\|opencode\|openclaw\|trae\|deepseek-harness\|zcode\|kimi-code\|cursor\|grok\|workbuddy\|antigravity>` |
| `<X> 暂不支持 MCP 注入` | target 是 hermes / pi 或未来不支持的 agent | 仅 claude-code/codex/opencode/openclaw/trae/deepseek-harness/zcode/kimi-code/cursor/grok/workbuddy/antigravity 可注入 |
| `--scope project 仅 Trae 支持` | 对非 Trae agent 传了 `--scope project` | 去掉 `--scope`(其它 agent 一律用户级全局) |
| `--codex-config-scope / --codex-profile 仅 Codex harness 支持` | 对非 Codex agent 传了 Codex 专属 flag | 去掉 Codex flag,或 target 改为 `codex` |
| `--dsh-config-scope / --dsh-profile 仅 DeepSeek Harness 支持` | 对非 DSH agent 传了 DSH 专属 flag，或给 `--capability cua` 传了 MCP 配置 flag | 去掉 DSH flag，或对 MCP capability 将 target 改为 `deepseek-harness`；CUA 只安装 Skill，不接受这些 flag |
| `未找到 Agent Plan profile` | 账号无 agent-plan 订阅 / 未登录 | `arkcli auth login` 开通 Agent Plan |
| `检测到多个 Agent Plan profile` | 多个 agent-plan profile | 加 `--profile <名>` 指定 |
| `profile X 不是 Agent Plan` | `--profile` 指了非 Agent Plan(agent-plan / agent-plan-team 之外) | 换成 Agent Plan profile |
| 豆包搜索(web-search)写了占位符 | plan profile 无可用专属/席位 API Key | 先运行 `arkcli profile apikey refresh`。Agent Plan 个人版专属记录非 Active 时，真人 TTY 的 Helper 会在明确提示旧 Key 立即失效后询问是否只轮转一次，并最多读 3 次状态；无专属记录则去 Agent Plan 使用配置页。团队版检查 Running 席位。不要用只操作普通池的 `arkcli auth apikey` 修复 Plan profile |
| `检测到多个 OpenViking 库` | 账号多个 OpenViking 库且没指定 | 使用宿主结构化选择能力展示本次错误返回的库名；选定后加 `--ov-resource <库名>` 重跑 |
| 跳过了 openviking-dataplane(个人版) | 个人版账号下 0 个 OpenViking 库 | 去 create URL 建库后重跑;或接受跳过(另三台含 openviking-controlplane 已注入)。注:**团队版本就不注入 OV**,不会出现这条 |
| openviking-dataplane 写了占位符 | OpenViking 列库 / 取 key 失败 | 手动填 `Authorization: Bearer <真实 key>`,或重跑 |
| 注入了但 agent 里没生效 | MCP 在 agent 启动时加载 | 重启该 agent |
| TRAE 显示 Hook 文件已写但原生搜索仍可调用 | 项目 Hooks 尚未在 IDE 中启用 | 在 `TRAE Settings > Hooks` 启用当前项目并重开 |
| reset 未恢复原生搜索 | 用户原本就已关闭，或配置后同一字段被外部修改 | ArkCLI 不接管原有禁用；冲突时保留用户当前值并输出警告 |
| DSH 提示检测到旧版配置或 flat credentials | 旧版 ArkCLI 写入格式与当前 DSH provider / credentials 契约不兼容；flat key 可能单独存在，也可能残留在 version 1 文档顶层 | 先运行 `arkcli helper reset deepseek-harness`，再重新执行 `configure`；不要手工删除 `apiKeyEnv` |
| ZCode 调用 `glm-5.2` 等模型时报 `InvalidParameter` / token 上限 400 | 旧配置把 ArkModels 的 `131072` 等二进制近似值直接作为 `limit.output` 发给十进制网关 | 升级 ArkCLI 后重跑 `helper configure zcode` 并重启 ZCode；确认 `limit.output=128000`，但保留权威 `limit.context` |

DSH model/provider 写入还遵循以下 ownership 规则：`settings.yaml` 使用独立的 `llm-pi-ai.providers.arkcli-<planType>`，凭据使用 `.credentials.yaml` version 1 文档的 `refs.ARKCLI_<PLAN>_API_KEY`，让 DSH credentials service 能按 provider 的 `apiKeyEnv` 解析。两个文件按一个可回滚事务更新。检测到纯 flat credentials、version 1 文档顶层残留的 legacy credential key，或 `llm-deepseek` 同时具有 `apiKeyEnv: DEEPSEEK_API_KEY` 与精确 Ark 数据面 HTTPS URL 的旧 ArkCLI 指纹时，`configure` fail-fast，不做隐式迁移，并明确要求先运行 `arkcli helper reset deepseek-harness`；该 reset 兼容读取旧格式并清理旧 ArkCLI 内容。不要把自定义 `apiKeyEnv` 当成 ArkCLI ownership。有新写入记录时 reset 按上述三方撤销规则处理；无记录的旧版迁移仍按保留 provider 身份及精确旧格式清理。

## Platform Endpoint 配置

Platform profile 不使用 Plan 模型列表，而是默认从账号已开通且支持 Agent 文本调用的 Model ID 中选择；需要指定已有资源时可改选个人创建的自定义 EP，root 或无法证明创建者身份时保留原「所有 EP」兼容入口。模型与个人 EP 都支持按名称、ID 或模型服务名称搜索，Esc 返回上一步、Ctrl+U 清空搜索。只允许 `Running` 且基础模型原始 `FoundationModelTag.Domains` 精确包含 `LLM` 或 `Router` 的 Endpoint。`FilterDomains`、`FilterTaskTypes`、`TaskTypes`、`CustomizedTags` 不参与判断。Domains 缺失或不含上述枚举时拒绝。

```bash
arkcli helper configure codex \
  --profile <platform-profile> \
  --endpoint <ep-id>
```

- Platform 的 `--model` 接受当前账号已开通的模型：完整 Model ID（`<name>-<version>`）或模型名都行。传模型名时按已开通模型目录精确匹配，同名多个版本会报错并列出候选 ID，CLI 不猜版本；只有唯一命中才解析成可调用 Model ID。
- Agent 文本准入由 `Domains` 与 CardView 输出模态共同决定：`Domains` 精确含 `LLM` / `Router` 直接准入；`Domains` 只是 `VLM` 等版本级域、但输出模态含 `text` 的对话模型（如 `DeepSeek-V4.1-Flash`）同样准入。输出模态为 `image` / `video` / `audio` / `embedding` 的一律拒绝，生图、生视频、Embedding、3D 不会出现在模型列表里。
- 拒绝分两种文案，不再合并：未开通或不可见 → 提示去模型广场开通；已开通但不支持 Agent 文本调用 → 明确给出实际的 `Domains` 与输出模态。
- `--model` 与 `--endpoint` 互斥。`--with-mcp`、`--with-supabase` 和 `--with-routing` 仍不支持。
- 「选择推理接入点」保持 fail-closed：自定义 EP 仍按基础模型 `Domains` 精确匹配 `LLM` / `Router` 校验，不放宽到输出模态。绑定了 VLM 域模型的自定义 EP 如果被过滤，改走「选择模型」即可；两边口径差异是刻意保留的，改一边要同步改另一边的 eval。
- Helper 按 Model ID 和有效 Project 精确查询已有预置 EP，只在唯一 Running 记录命中时复用该预置 EP 并写其可调用 ModelId（不使用 `ep-m-...` 控制面资源 ID）。没有记录时写 Model ID，首次真实推理调用后端现有幂等 get-or-create；配置成功不等于云端 EP 已创建。查询失败可在明确警告后回退 Model ID；Stopped 或多个 Running 候选必须报错，不得直接取 Items[0]。
- 账号全部资源场景通过当前 API Key 的 OpenGetApiKeySID 结果解析有效 Project；无法解析时直接使用 Model ID，不借用其他 Project 的 EP。
- 交互入口可传 `arkcli helper --model <model-id>` 预填 Platform Model ID；非交互使用 `helper configure <harness> --profile <platform-profile> --model <model-id>`。

### 可直接交给 Agent 的配置 Prompt

只需替换 `{target_agent}` 和 `{model_id}`；执行安装的 Agent 与配置目标可以不同，但配置对象必须始终明确为 `{target_agent}`：

```text
用 Ark CLI 把火山方舟模型 {model_id} 接入 {target_agent}：先 arkcli models search 找到唯一命中模型后，直接把返回的 name 传给 --model（不要自行拼 <name>-<version>），
未登录就 arkcli auth login 并把授权链接交给用户、等他完成；然后
arkcli helper configure {target_agent} --profile <type=platform 的 profile> --model <模型名 name 或已确认可调用的 Model ID> --format json。
以 status=configured + transaction.status=committed 为成功，如实说明 runtime_verified=false 需重启后由用户验证，并给出 target-aware 回滚命令（Claude Code 必须带 --claude-profile cli|desktop|all；其它目标使用 arkcli helper reset <target_agent>）。遇到"未开通/不可见"就引导去模型广场开通后重试一次；遇到"不支持 Agent 文本调用"
就原样上报 Domains 与输出模态并改选文本模型；模型名匹配到多个时列出候选 ID 让用户选。不打印凭证、不手工建 EP、不换模型、不手写 Agent 配置文件。
```

- 控制台 CDN 上的 `arkcli-helper-prompt.md` 原文见 [`docs/harness/prompts/arkcli-helper-prompt.md`](../../../docs/harness/prompts/arkcli-helper-prompt.md)（上传时直接使用该文件，不要再手工改写）；设计约束与完整说明见 [`docs/harness/prompts/arkcli-helper-agent-prompt.md`](../../../docs/harness/prompts/arkcli-helper-agent-prompt.md)。
- 账号同时有 Agent Plan / Coding Plan / Platform 时，必须显式传 `--profile <platform-profile>`；是否走 Plan 链路由用户决定，Prompt 不替用户切。
- Prompt 不负责 Model ID 到 EP 的控制面流程；已有 Running 预置 EP 复用和无 EP 回退均由 CLI 完成。

- 个人 EP 的首屏和搜索均按当前用户的创建者标签过滤。查找其他成员的自建接入点请选「所有 EP」。旧 `--endpoint` 仍接受已有预置管理 ID 或 ModelId，保持兼容。
- 最终调用 ID（预置 EP 为可调用 ModelId，自定义 EP 为 Endpoint ID，无 EP 时为 Model ID）写入 Agent 配置的 `model`；base URL 使用 `https://ark.<region>.volces.com/api/v3`。context window、max completion tokens、输入/输出模态通过 Endpoint 绑定的基础模型名，复用 Plan 当前的 ArkModels `LookupModelMeta → enrichModelMeta` 管道（ArkModels 权威数据优先；查不到或字段为零时用内置 Plan 模型能力表兜底，仍未知时按纯文本 `text` 补齐，不再省略模态字段）。
- Hermes Agent 使用 `volcengine-platform` provider，把最终调用 ID 写入 `model.default` 和 provider 模型列表，并写入上述 OpenAI-compatible base URL。Hermes 仅支持 model/provider，不支持 MCP 注入。
- Pi 把最终调用 ID 作为 model 写入 `~/.pi/agent/models.json` 的 plan provider（`api: openai-completions` + 上述 base URL），并把 `~/.pi/agent/settings.json` 的 `defaultProvider` / `defaultModel` 指过去。Pi 仅支持 model/provider，不支持 MCP 注入。
- Platform 元数据接入不修改 Agent Plan / Coding Plan 的模型列表、默认模型、富化结果或失败退化语义。Chat/Responses 的具体调用方式继续由 Agent 当前 harness 行为决定。

## 与 `arkcli helper` / `configure` 的关系

- `arkcli helper`(交互):选 Platform / Coding Plan 时保持原流程；选择 Agent Plan / Agent Plan Team 时走 profile→model→AI Agent→写 model/provider→**Harness 能力选择页**→逐项真实配置。完成后 Helper 反向读取真实本地状态，动态展示已安装且凭证有效的 Provider，再由用户最终确认 routing.v1；零 Provider 时只能返回配置或不启用退出。只能在 TTY 跑。
- `configure --with-mcp [--keep-native-websearch] [--with-supabase] [--with-routing]`(非交互):配 model/provider **并**注入 MCP(会(重)写 model);加 `--with-supabase` 再连带配 byted-supabase(CLI+Skill+登录态,资格不够/失败只 warn)；`--with-routing` 仅 Volc Agent Plan 家族可用，隐含业务 MCP，并在写 Harness 配置前做版本/能力门禁。豆包搜索成功后默认关闭原生 WebSearch，加 `--keep-native-websearch` 保留；强制路由只管理四类受管 Provider。**这是非交互/agent 一条命令配齐全套 harness 工具的入口**。Codex 默认写 profile `arkcli`,用 `--codex-config-scope global` 才改全局配置。
- `mcp`(非交互):不传 `--capability` 注入整组 MCP；传入则只配所选 Harness 能力。两者都不改 model/provider。**不含 Supabase**。
- 自定义接入（`--base-url`/`--api-key`/`--model`）可加 `--disable-native-websearch`：关闭 Claude Code / Codex / DeepSeek Harness 的原生 WebSearch（只关 `WebSearch/web_search`），落点跟随本次配置的 scope/profile —— Claude Code 写用户级 `~/.claude/settings.json`，Codex 写 `--codex-config-scope`/`--codex-profile` 决定的配置文件（profile 模式只在 `codex --profile <name>` 下生效），DSH 写 `--dsh-config-scope`/`--dsh-profile` 决定的 patch。省略该 flag 不会重新打开；`helper reset <harness>` 带同一组 scope/profile flag 还原；`--model-only` 与 Ark-Connector 链路默认还原该开关，只保留 MCP 等插件配置。custom 收据是快照式的：完整 reset 把配置文件还原到首次配置前的状态（连同之后的编辑），原生搜索字段随之回到原值；只有 custom 收据不在时才按账本判断，用户改过字段则保留用户值并提示冲突；但显式重复 custom configure（带 `--disable-native-websearch`）仍覆盖该字段，并把外部当前值记为新的还原基线。其它 Harness 与受管 Profile 模式传了该 flag 直接报错；只选 Claude Desktop 时开关落在 CLI 那份 `~/.claude/settings.json`（Code tab 与 CLI 共用），对两端同时生效，Desktop 普通对话的服务端联网搜索不受影响；custom 自己写 `web_search` / `permissions` / `tool-web` 与该 flag 互斥；关闭失败时整条命令报错并回滚本次配置。

## Agent Plan Harness 能力矩阵

矩阵数据来自两个互相独立的状态面，禁止混为一谈：

```text
服务端 Agent Plan API                       本机所选 AI Agent
  ├─ Harness 目录 + 平台支持状态              ├─ MCP 配置文件
  ├─ 账号抵扣/超额开关                        ├─ skills CLI 全局安装快照
  └─ 团队版当前席位开关                       ├─ byted-supabase CLI profile
              │                              └─ Evolve CLI/Skill/workspace/credential
              └──────── exact HarnessName join ───────────────┘
                                      │
                                      v
              本次配置 | 套餐抵扣 | 超额后付费 | 配置状态
```

已知服务端名称的精确映射：

| 服务端 `HarnessName` | 展示能力 | 配置适配 |
|---|---|---|
| `datapro` | 专业数据集 | 仅注入 `dataPro-search` MCP |
| `SearchInfinity` | 豆包搜索 | 注入搜索 MCP + 安装 `byted-web-search` Skill |
| `openviking` | Agent 记忆 | 注入 OpenViking control-plane；有库时同时注入 data-plane |
| `aidap-supabase` | AI Native 应用开发底座 | 安装/复用 byted-supabase CLI+Skill，并注入所选 Plan 登录态 |
| `Agent_evolve` | Agent 进化 | 只读检测官方 Evolve 布局；未就绪时展示官方手动安装命令 |

未知 `HarnessName` 不丢弃、不重命名、不按子串猜适配器：保留服务端顺序追加到五项之后，配置状态显示“仅远端能力”。

### 状态与动作

- `本次配置` 是用户操作意图，不是当前状态：`[✓]` 下一步重新配置，`[ ]` 本次不处理，`[-]` 没有本地适配器或当前 Agent/Plan 不支持。已配置能力仍可勾选并强制重跑。
- 默认勾选全部可配置能力；用户可以逐项取消。“进入配置”要求至少一项，也可显式“跳过能力配置”。逐项配置页保留套餐抵扣/超额后付费的显式确认，不因默认勾选而自动开启计费开关。
- 在豆包搜索 Skill 下载期间按 `Ctrl+C`，取消当前下载并退出向导。
- 主矩阵只回答开关是否开启：启用为 `●`，其余（关闭、受上级限制、平台不支持）均为 `○ 未开启`；进入详情后再区分“受上级限制 / 不支持 / 开启中”。
- 账号超额有效态必须同时满足 `AdminEnabledOverdraft && VendorAllowStatus`。管理员开关已写入、供应方尚未开通时显示“开启中”。
- 团队席位抵扣受账号抵扣总闸限制；席位超额受账号超额有效态限制。普通成员不能修改企业账号总闸。
- 开启账号超额前先校验服务端返回的 `ServiceCode / Action / Version`。坐标不完整时不写账号开关；供应方调用失败时不盲回滚，刷新后显示“开启中”，避免与已成功但响应丢失的供应方请求竞态。
- 每次开关写入都只发送所选字段，不顺带覆盖另一个开关。

### 强制路由最终确认

能力配置结束后才决定是否启用强制路由。最终文案按磁盘验真的 Provider 动态列名；OpenViking control-plane 单独存在不算可检索 Provider，只有 data-plane 真 key 才能显示 Agent 记忆。若集合为空，Helper 不安装 deny-all Gate，只提供“返回配置检索能力 / 不启用强制路由并退出”。用户确认后只安装真实 Provider allowlist Gate；原生 WebSearch 策略已在豆包搜索单项配置中独立决定，不属于路由闭环。

### 本地配置状态

- `✓ 已配置`：该能力要求的所有组件都明确就绪。
- `⚠ 未配置`：至少一个组件明确缺失。
- `? 未知`：探测命令失败或输出无法解析；不能把失败简化成“未配置”。
- `— 不支持`：所选 AI Agent 没有对应交付形态。
- 探测全程只读：不刷新凭证、不调用 Evolve 云端 status、不在渲染时自动安装。

Agent 进化当前官方适配 Claude Code / OpenClaw / Trae；安装命令为：

```bash
curl -fsSL "https://ark-self-evolve.tos-cn-beijing.volces.com/evolve_skill/latest/install.sh" | bash
```

CLI 只展示该命令，不自动执行未固定版本的远程脚本。安装完成后返回矩阵选择“刷新状态”。

## routing.v1 强制检索路由协议

### Route Plan schema

`submit_route_plan` 的参数就是 Route Plan 对象，不再包一层 `plan`：

```json
{
  "version": "routing.v1",
  "turn_id": "<从 enforcement context 原样复制>",
  "tasks": [
    {
      "id": "public-release",
      "intent": "latest_public_web",
      "provider": "doubao_search",
      "query": "ArkCLI 最新公开 release 信息"
    }
  ]
}
```

约束：

- `version` 必须精确为 `routing.v1`；`turn_id` 必须来自本轮 hook 上下文。
- `tasks` 至少一个且 `id` 本轮唯一；非 `none` task 必须有非空 `query`。
- 相同 Provider + 忽略大小写及首尾空格后相同的 query 不得重复。
- `provider` 必须严格匹配 `intent`，不能由模型自由选择。

### 混合请求

用户说：“查今天的 AI 新闻，再看我的知识库里上周的评审结论，并统计本地仓库 Go 文件数。”

```json
{
  "version": "routing.v1",
  "turn_id": "<active-turn-id>",
  "tasks": [
    {"id":"news","intent":"latest_public_web","provider":"doubao_search","query":"今天的 AI 新闻"},
    {"id":"review-notes","intent":"persistent_knowledge","provider":"openviking","query":"上周评审结论"},
    {"id":"local-count","intent":"local_or_compute","provider":"none","query":"统计当前仓库 Go 文件数"}
  ]
}
```

提交成功后分别调用豆包搜索、OpenViking 和本地工具；本地工具不消耗 Provider 授权。意图不明确时提交 `clarification_required -> none` 后追问，不调用搜索工具。`doubao_search` 是 `routing.v1` 中豆包搜索唯一合法的 wire provider 值。

### Provider 调用边界

- 豆包搜索：已加载时优先调用 `byted-web-search` Skill。仅当 Skill 未安装、用户明确要求 MCP，或 Skill 在业务请求发出前因本地命令/配置错误失败时，保留原始错误并只改用一次 `mcp-server-askecho-search-infinity`；鉴权、超时或服务错误表示业务请求已经发出，必须停止，不能换入口重试。
- DataPro：调用 `dataPro-search`。
- OpenViking：检索只调用 `openviking-dataplane`；control-plane 只管理库。
- Supabase：调用 `byted-supabase` Skill/CLI；仅 Helper 验真成功时可用。
- OpenClaw 通过 `mcporter call <server>.<tool>` 包装 MCP 时仍受 gate 校验，不能借 shell 绕过。

总领 Skill / 当前 Agent 根据 Prompt 做意图分类；路由 MCP 只提交计划，gate 只执行受管 Provider 授权。选择豆包搜索、DataPro、OpenViking、Supabase 时必须先提交计划；原生 `WebSearch`、`WebFetch`、`WebExtract` 位于 gate 之外，可直接调用且无需 Route Plan。用户明确指定某个受管 Provider 时不得在失败后静默换成原生工具；任何路径都不得读取、打印或手工传递搜索凭证。

若正确 Provider 不在 `Available providers`，不要提交错误 Provider：说明缺少的能力，建议重新运行 `arkcli helper configure <harness> --with-routing`（必要时加 `--with-supabase`），然后等待用户下一轮决定。

### 授权生命周期

```text
[UserPromptSubmit]
        |
        v
 [new turn_id] ---> [no active authorization]
        |
        v
[submit_route_plan accepted]
        |
        v
[only planned providers allowed]
        |
        v
[next user message] ---> [old authorization revoked]
```

计划无效、Provider 不可用或重放旧 `turn_id` 时保持拒绝状态。修正意图需要进入新的用户回合，禁止原地绕过。

## 移除

```
arkcli helper reset <harness> [--claude-profile cli|desktop|all] [范围 flag]
```

完整移除 arkcli 注入的 provider/env/model + 内置 MCP server；Volc 还会移除 arkcli 托管的路由 hook/tool/plugin，并恢复 ArkCLI 拥有且未被外部修改的原生 WebSearch 字段(保留用户其它配置)。**该命令不是“只恢复搜索”**。

体积与作用范围：

| 项 | 事实 |
|---|---|
| 需要登录吗 | 不需要。`reset` 是 `SkipConfig` 的纯本地文件操作，不读账号、不刷新凭证 |
| 事务 | 与 configure 共用同一个多文件事务：中途失败按逆序恢复，返回原错误并追加未恢复文件清单；不会留下「模型删了 MCP 还在」 |
| Claude Code | `--claude-profile` **必填**（`cli\|desktop\|all`），不带直接 validation 退出：`reset 必须显式指定范围：--claude-profile cli、--claude-profile desktop 或 --claude-profile all`。`desktop`/`all` 会同时停用并移除 launchd 本地模型代理 |
| Codex | 用 `--codex-config-scope profile\|global`（配合 `--codex-profile <name>`），**不接受 `--scope`**：`--scope 仅 Trae 支持;Codex 请使用 --codex-config-scope profile\|global` |
| DSH | `--dsh-config-scope home\|profile`（配合 `--dsh-profile <name>`），只清理保持 ArkCLI fingerprint 的条目与凭据 |
| Trae | `--scope global`（默认，`~/.trae/mcp.json`）或 `--scope project`（`./.trae/mcp.json`）；原生搜索 Hook 始终按当前项目根恢复 |
| 输出 | `--format json` 返回 `status=reset` 与 `target`/`files`；CLI/TUI 另有激活提示（如 Desktop 需重启） |

reset 后不存在的文件不会被创建；重复执行是安全的幂等操作。留下不含凭证的空记录（Codex/DSH）是为了阻止后续 reset 把用户后改的字段当成旧版配置删掉。

只回滚 model/provider 与原生 WebSearch 开关时加 `--model-only`：保留 arkcli 写入的 MCP server 与托管路由，撤销本次 harness 目标上的模型、provider、默认模型、对应凭据与 ArkCLI 拥有的原生 WebSearch 关闭状态。Ark-Connector 链路默认按该模式处理（显式 `--model-only=false` 可完整清理）；普通用户想完整清理仍用不带 flag 的 `reset`。Codex 与 DSH 的 model-only 路径在服务层分别走 `ResetCodexModelConfig` / `ResetDSHModelConfig`，不会顺带调用 `RemoveMCP`；自定义接入有 snapshot 时用三方撤销，只撤销仍归属 ArkCLI 的 model 变更，保留后续 MCP / 用户修改；Codex / DSH / OpenCode / OpenClaw 共用文件还会把当前 MCP 区段带回，原生搜索关闭状态由账本单独还原。

Desktop 原生写入回归：configure 后验证原生条目、appliedId、deploymentMode 和 ArkCLI receipt；连接或选择漂移不认领；无关偏好不影响；reset 恢复旧选择、保留用户修改、两端隔离且可重复；坏元数据整事务回滚。

## Agent Plan Team 共享包

- 若本机还没有 `agent-plan-team-shared-pool` profile，交互式 profile 选择器会提供“新建共享包 profile”入口。
- 管理员身份下，Helper 会按**共享包 profile 自身的 Project** 从 Ark 控制台影子席位自动读取 Pool API Key 并写回 profile，不需要手工粘贴；已有共享包 profile 也会自动刷新。非管理员才回退到掩码输入管理员分发的专用 Key。
- Helper 不为该类型实时拉取普通 Key 池、席位 Key，也不执行 read reconcile；写入 Harness 的 Key 就是 profile 中保存的 Pool Key 原值。
- 模型清单使用 `Edition=enterprise` / `BizInfo=shared`。一期共享包不走智能路由写控制面，向导只让用户选择可直接写入本地配置的具体模型。
- 共享包 profile 不注入 OpenViking / Supabase，也不会因为存在共享包影子席位而生成普通团队席位 profile。
- 若管理员已提供共享包 Key，也可以先显式执行：

```bash
arkcli profile create --type agent-plan-team-shared-pool
```

然后再运行 `arkcli helper`。
