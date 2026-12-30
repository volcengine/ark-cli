# Claude Code Desktop

## 配置与共存

Claude Code 是单个 catalog 产品 `claude-code`，CLI/TUI 和 Desktop 是客户端选择。
使用 `--claude-profile cli|desktop|all`；交互向导先选 Claude Code，再选客户端。configure/status 不传默认 cli，保留旧脚本行为。

CLI 的 `configured` 识别 ArkCLI 专属配置：内置配置在已有 `helper/claude-model-picker.json` 中记录 `managed_by=arkcli` 和连接字段指纹，并核对当前 settings；仅有 URL、Key、模型、超时或开关不算已配置。旧版没有指纹的配置不会被自动认领，仍可正常使用，用户重新 configure 后才补写标识。用户修改无关偏好不影响识别，连接字段变化则不再报告匹配。Desktop 核对原生配置旁的 ArkCLI receipt、连接摘要、appliedId 和 deploymentMode；配置完成不等于应用已加载或推理成功。
它通过 Desktop 的应用级第三方推理设置接入；同一设置也会影响 Desktop 的其他推理功能。
`--claude-profile all` 共用一次解析的 profile、凭证、默认模型和完整 ModelList；单端配置可使用不同 profile。
Desktop 不从 CLI 的 `ANTHROPIC_BASE_URL` 获取第三方路由。

```bash
arkcli helper configure claude-code --claude-profile desktop --profile <plan-profile> --model <direct-model-name>
arkcli helper configure claude-code --claude-profile desktop --profile <platform-profile> --endpoint <ep-id>
arkcli helper status claude-code --claude-profile desktop --format json
arkcli helper reset claude-code --claude-profile desktop
```

沿用产品已有的 profile、凭证导出准入和 Platform 文本 Endpoint 校验。

不提供 `--dry-run`，不自动安装或启动 Desktop，不配置 MCP/Skills/hooks/工具集。
需要共享 Code MCP 时，另行使用该产品支持的 `helper mcp claude-code`。

## 文件和模型列表

`--claude-profile desktop` 直接写入 Desktop 原生配置，无需开发者模式、文件选择或手动 Import / Apply。
macOS 的文件为：

- `~/Library/Application Support/Claude-3p/configLibrary/<ArkCLI 产品专属 UUID>.json`：网关、凭证、完整模型列表。
- 同目录 `_meta.json`：保留其他条目，注册本产品配置并更新 `appliedId`。
- `Claude/claude_desktop_config.json` 和 `Claude-3p/claude_desktop_config.json`：仅合并 `deploymentMode=3p`，保留 MCP 和其他字段。
- 原生条目旁的 `.arkcli.json`：`managed_by=arkcli`、连接摘要和撤销快照；可能包含恢复所需凭证，权限 `0600`，不得输出或分享。

Windows 的普通目录为 `%APPDATA%/Claude`，第三方目录为 `%LOCALAPPDATA%/Claude-3p`；Linux 使用用户配置目录下的 `Claude` / `Claude-3p`。`CLAUDE_USER_DATA_DIR` 可指定 Desktop 自定义数据目录。不同 ArkCLI 编译产品使用不同配置 ID。
当前产品状态目录的 `helper/claude-code-desktop/config.json` 和 ownership 文件保留用于兼容旧版及管理代理；仅有这些文件不证明原生配置已写入。macOS / Windows 受管模式下原生配置只有本地代理 token，上游 Key 留在 `gateway/gateway.json`。所有凭证文件均为 `0600`。
不修改 Claude CLI 的 `~/.claude/settings.json`、`~/.claude.json` 或 shell rc。

`inferenceModels` 保存完整模型列表：所选默认模型第一，其余去重保留。
macOS / Windows 使用受管本地代理：`name` 是每个真实模型 ID 对应的稳定 `claude-arkcli-<hash>` 路由，`labelOverride` 保留真实模型名称。Desktop picker 发出的路由名由代理转换回准确的 Ark 模型 ID；JSON 响应和 SSE 的模型字段映射回同一路由，其余 payload 保持原义。
设置 `modelDiscoveryEnabled=false`；不猜测 `behavesAs`、Claude tier、1M 或推理能力。代理使用所配置的 Anthropic 兼容 base URL，按照上游 bearer/x-api-key 方式认证。
Linux 仍生成直连配置，不安装后台服务；Desktop 会校验 Anthropic 路由，非 Claude 模型需要已有网关提供兼容路由。不得把直连文件生成成功说成该模型可在 Desktop 使用。

## 使用、状态与撤销

configure 完成后重启 Claude Desktop；如果出现登录页，选择“或使用此设备上保存的 Gateway 配置”。不再要求手动导入和 Apply。它修改应用级推理配置；设备管理策略仍可能覆盖本地配置，应用加载和真实推理须分别验证。

`configure.status=configured`，`runtime_verified=false`；保留既有 `preparation` JSON 字段，原生写入成功时其 `status=configured`、`prepared=true`、`activation_known=false`，并返回 `model` / `models`。`activation_known=false` 表示未验证运行中的应用，不代表缺少手动激活操作。
`status.configured=true` 要求本产品原生 receipt 与连接字段匹配、`appliedId` 指向本产品条目、两份配置的 `deploymentMode` 为 `3p`，且没有取代本地配置的 `hybridPointer`。仅有 URL/Key/模型或相同配置 ID 不构成所有权；连接、选择或模式变化后不再报告匹配。无关偏好变化不影响识别。
`list` 仍只有一行 Claude Code，`clients[]` 分别报告 CLI/Desktop；`status --claude-profile all` 返回两端状态，`configure --claude-profile all` 返回 `status=configured` 和各端结果。`installed_known=false` 表示安装状态未知。
旧版只有准备文件时仍返回 `pending_activation`；重新 configure 后迁移为原生配置。Connector 同时接受旧状态和新状态；新配置展示“已配置，请重启”，不显示导入路径。`activation_hint` 只作人类可读提示。

reset 必须显式指定 `--claude-profile cli|desktop|all`；省略时报错且不写文件。CLI 与 Desktop 分别撤销，all 在同一文件及受管服务事务中处理。
Desktop reset 返回 `status=reset`：有有效快照时恢复受管原生 profile 的 v0 和之前的配置选择，保留无关 MCP 与其他配置条目；受管 profile 内的后续修改会被初始基线覆盖。清理准备文件及 ArkCLI 受管代理；用户提供的网关不停止。完成后重启 Desktop。保留不含凭证的空 receipt，重复 reset 不误删其他配置。
原生配置或撤销记录不可解析时不盲写；失败回滚文件和受管服务。旧版已经手动导入的独立条目不自动认领或删除。
Key、地址或模型列表改变后重新 configure；需要应用读取更新时重启，无需再次导入。

## 受管代理生命周期（macOS launchd / Windows Task Scheduler）

`configure` 自动注册当前用户的后台服务（macOS launchd LaunchAgent、Windows Task Scheduler 任务），健康检查成功才返回准备成功。关闭终端不影响代理；崩溃或被 kill 后由服务管理器（launchd / Task Scheduler）节流重启，用户登录后自动启动。端口、token 和模型路由在重启和重配后保持稳定。
服务运行当前产品状态目录内的受管二进制副本，不依赖原安装路径或临时构建目录；重新 configure 会更新副本，并在启动失败时恢复旧文件和原先运行的服务。配置/reset 的 `all` 事务同时覆盖文件和服务；CLI-only reset 不影响代理。
`preparation.gateway` 报告 `managed`、`supervisor`、`label`、`address`、`running`、`pid` 和最近上游 HTTP 状态。该健康检查只访问本机，不证明凭证仍有效或上游模型可用。错误响应不自动重试，断开的流也不重放；用户在 Desktop 重试中断请求。
代理仅监听 IPv4 loopback，验证独立本地 token，只开放模型列表、消息、token 计数及健康检查；不转发客户端 Cookie/Authorization 到上游，不记录请求正文或密钥，也不跟随上游重定向。端口被其他进程占用时配置失败，不结束其他进程。

官方 Gateway 面向 Claude；受管代理解决路由名校验与转发。它不改变实际模型能力，不能把“路由通过校验”或“代理健康”视为全部 Desktop 功能兼容。完整 Desktop 会话仍需实机验证。

## 自定义网关

显式传 `--base-url` 时，Desktop 直接使用该地址、传入的 API Key、认证方式和模型 ID；地址沿用现有 URL 校验与末尾斜杠规范化，不替换成 localhost，也不生成模型别名。
显式直连配置在所有平台都不创建或启动 ArkCLI 本地代理、受管二进制或后台服务（macOS launchd / Windows Task Scheduler），无需额外模式参数。原生文件及私有准备文件包含用户提供的 API Key，权限为 `0600`；不能分享配置文件内容。
用户网关负责满足 Desktop 的协议和模型路由要求；直连配置不探测用户网关，返回 `configured`（旧准备文件除外），`preparation.gateway` 缺省，不能把配置成功说成推理已验证。
从旧受管配置切换时，先在同一事务中停用后台服务（launchd / Task Scheduler）并移除受管文件；后续失败恢复原文件和原先运行的服务。切回普通 profile 时恢复 macOS / Windows 受管配置，启动失败则保留直连配置。
直连 reset 撤销本产品原生配置并清理准备文件，不停止用户网关；保留其他条目，受管 profile 按 v0 快照恢复。地址、Key、模型清单变化后重新 configure 并重启 Desktop。
`--claude-profile all` 两端直接共用同一用户地址与模型集合，失败统一回滚，CLI-only reset 不影响 Desktop。

与 DSH/Codex 共用 `configure`、`params`、原生参数和 additional-model 入口。
`--claude-profile` 只选择 Claude 客户端，与 DSH 的 home/profile、Codex 的 global/profile 作用域独立；其他 Harness 不接受 `--claude-profile`。

```bash
arkcli helper params claude-code --claude-profile desktop --format json
arkcli helper configure claude-code --claude-profile desktop \
  --base-url https://gateway.example/api/compatible \
  --api-key @/private/path/key.txt --model model-a \
  --model-name 'Model A' --additional-model model-b \
  --model-option model-b::labelOverride='Model B' \
  --gateway-auth-scheme bearer --format json
```

自定义输入不和 `--profile`/`--endpoint` 混用。`--model-name` 映射 `labelOverride`；
`--gateway-auth-scheme` 允许 bearer/x-api-key。
`--model-option` 可传官方原生模型字段，按字段类型校验；只有用户明确提供时才写 capability/tier。
`--setting-option` 只接受 `inferenceGatewayAuthScheme`、`defaultModelEffort`、`alwaysStartWithDefaultModel`。
不接受 provider 对象或覆盖路由、凭证、模型清单等关键字段。

同时配置的公共参数用法：

```bash
arkcli helper params claude-code --claude-profile all --format json
arkcli helper configure claude-code --claude-profile all \
  --base-url https://gateway.example/api/compatible \
  --api-key @/private/path/key.txt --model model-a --additional-model model-b
arkcli helper reset claude-code --claude-profile cli
arkcli helper reset claude-code --claude-profile desktop
arkcli helper reset claude-code --claude-profile all
```

需要原生扩展时，使用 `--custom-config @/private/path/claude.json`，文件示例：

```json
{
  "version": 1,
  "harness": "claude-code",
  "models": {"model-a": {}, "model-b": {}},
  "profiles": {
    "cli": {
      "settings": {"env": {"API_TIMEOUT_MS": "3000000"}},
      "models": {"model-a": {"label": "Model A"}}
    },
    "desktop": {
      "settings": {"alwaysStartWithDefaultModel": false},
      "models": {"model-a": {"labelOverride": "Model A", "supports1m": false}}
    }
  }
}
```

公共 `models` 声明完整 ID 集合，客户端内只能为这些 ID 补充原生字段。
`all` 不接受未分组的 model/provider/setting 原生选项或 `--additional-model id=<JSON>`，防止不同 schema 误用；纯 ID 的 additional-model 可共用。
单端保留原有原生参数/顶层 custom-config 形态，但 envelope 的 `harness` 始终是 `claude-code`。
未选择的客户端、未知字段或无效类型会报错；不自动转换或丢弃原生属性。

两端先校验，再共用产品写锁和文件事务；失败恢复本次操作前的文件，不输出部分成功。
重复配置同步替换两端托管模型列表；custom CLI reset 使用已有 Before/Applied 记录恢复被覆盖的用户字段，并保留未被接管的用户设置。
普通 profile/custom 切换继续复用现有 ownership 机制；Desktop 配置流程负责原生配置、私有准备文件和受管服务；reset 仅撤销仍受管字段，旧版手动导入的独立条目不自动认领。
普通 configure、custom configure 和交互向导成功后，都会提示所选客户端的完整 reset 命令及影响范围；非交互 JSON 的 `reset_hint` 同步携带此提示。`all` 提示会说明两端影响及单端替代命令。

## 官方依据

- [Desktop configuration format](https://claude.com/docs/third-party/claude-desktop/configuration-format)
- [In-app configuration](https://claude.com/docs/third-party/claude-desktop/in-app-configuration)
- [Model list](https://claude.com/docs/third-party/claude-desktop/configuration#inferencemodels)
- [Code third-party configuration](https://claude.com/docs/third-party/claude-desktop/code#always-applied)

## Configuration profile contract

Use `--claude-profile cli|desktop` to select the target for configure, params, status and reset. `--profile` still selects the ArkCLI credential profile. `all` explicitly selects both Claude configurations; reset always requires an explicit target. JSON reports `config_scope: "profile"` and `profile_name`, with `profiles` for aggregate results. The old hidden `--client` flag and `client`/`clients` output fields remain compatibility aliases; conflicting flags fail before any write. Existing native files and ownership records are reused, so configurations written by earlier versions can still be inspected and reset. Custom configuration uses `custom-config.profiles.cli`/`.desktop`; the old `clients` envelope is accepted alone but cannot be combined with `profiles`.

The canonical configuration target is `target: {harness, scope, profile}` in configure/status/reset output. Use `target.profile` to identify the native configuration; `--profile` still selects the ArkCLI credential profile.

For non-Claude configure responses, the historical top-level `profile_name` remains an alias for the ArkCLI identity profile. Use `target.profile` for the native Codex/DSH target. Claude `profile_name` identifies its cli/desktop configuration.
