# 接口链路与 Gap

## 本期接入边界

- BYOK 的模型字段和每次请求凭证已接入，参数及边界见 [byok.md](byok.md)。火山已提供 Dream create/list/get/cancel/wait，参数、单次创建和异步状态见 [dream.md](dream.md)；BytePlus 暂不支持 Dream。
- Todo Write 复用 `--tool`，不属于基础 toolset，也不需要 Models。启用前读 [Todo 配置](todo-write.md)，包含权限前提、仅开启 Todo 的完整条目及保留其他工具的更新方式。
- 国内搜索提供方切换不新增 CLI flag，也不擅自把已有 web_search 改成其他工具；以回读配置和实际工具结果验证。未知工具结果与事件类型应保留原始 JSON，不因不能 pretty 展示而丢弃。
- MA 开通继续走已有服务开通检查和确认；不新增未经确认的开通 Action。trace、原始 kernel event、main/subagent header、出网白名单和 Nacos/TLS 的内部改动不扩展成用户命令；PE tool 的公开契约未确认。

## 接口链路

- Agent: `CreateAgent` / `GetAgent` / `ListAgents` / `UpdateAgent` / `DeleteAgent` / `ListAgentVersions`
- Skill: public SkillHub V1 `GET /v1/skills`（CLI 兼容输出名 `ListMarketSkills`）+ data-plane `POST /api/v3/skills` for `CreateSkill` + TOP `Get/List/DeleteSkill`、`Create/List/Get/DeleteSkillVersion`
- Env: `CreateEnvironment` / `GetEnvironment` / `ListEnvironments` / `UpdateEnvironment` / `DeleteEnvironment`
- Session: `CreateSession` / `GetSession` / `ListSessions` / `UpdateSession` / `DeleteSession`
- Session data-plane: `GET/POST /api/v3/sessions/:session_id/resources`, `GET/POST /api/v3/sessions/:session_id/events`, `GET /api/v3/sessions/:session_id/events/stream`, `GET /api/v3/sessions/:session_id/threads`, `GET /api/v3/sessions/:session_id/threads/:thread_id`
- Files data-plane: `GET/POST /api/v3/files`, `GET/DELETE /api/v3/files/:file_id`
- Memory: `ListMemoryStores` / `CreateMemoryStore` / `ListMemories` / `CreateMemory` 等
- Vault: `ListVaults` / `CreateVault` / `ListOAuthProviders` / `CreateVaultOAuthFlow` / `ListCredentials` / `CreateCredential` 等

## 当前已对齐 / 已有可接受替代

- Agent / Env / Session / Memory / Vault / Credential 主体 CRUD 已有命令面。
- Memory 条目创建使用 `--path`、`--content`，更新支持修改 Path / Content；创建和更新均不支持 tags。Memory 更新已移除 `--tags`，通过 `--file` / stdin 传入的顶层 Tags（大小写不敏感）会被过滤，不会保存或修改标签。
- Environment 自定义脚本已支持：`--setup-script` 写入 `Config.SetupScript`，支持 `@file`。
- Session 创建、`+new session`、`+iterate` 已支持 `AgentWithOverrides` / Environment overrides；对应快捷参数是 `--agent-overrides` 和 `--environment-overrides`，底层仍直联 OpenTOP，不走 BFF。
- Credential ENV 与 OAuth 换签已支持：ENV 通过 `Auth.Type=environment_variable`、`SecretName`、`SecretValue`、`Networking`，OAuth 换签通过 `Auth.Refresh`；敏感值支持 `@file`。
- Skill 搜索走无需鉴权的 SkillHub V1 `GET /v1/skills`，只映射 `query`、`pageNumber`、`pageSize`、`sourceType` 和 `keywords`；custom skill 创建 zip 走数据面 `POST /api/v3/skills`，避免 TOP 大小限制；custom Skill 的版本更新、删除、查询和下载走 OpenTOP Skill/SkillVersion actions。
- Files API 已有 `list/get/upload/wait/delete/download`；`session resources add --path` 可自动 upload -> wait active -> mount。`session artifacts list/export` 固定查询 `purpose=agent` 并支持分页与本地内容交付；任意沙箱读取和工作区归档走 [Session 任务流程](session-files.md#产物下载与工作区交付)，没有公开直读 API。
- Event send 已支持 `--events` 数组、text/tool confirmation，以及 `--image` / `--document` 多模态便捷参数：file ID 可直接发送，本地路径或 `@file` 会自动上传 Files API、等待 active 后发送。参数互斥与事件格式见 [events-chat.md](events-chat.md)。
- Session events/list/stream、threads/list/get 走数据面直联，不依赖 ArkBFF。
- Session 主体列表已对齐 `ListSessionsForTop`：`--agent-id` 发送 `AgentIds`，`--page/--limit` 发送 `PageNumber/PageSize`，`--page-all` 使用页码连续拉取。
- `+tail` 已有人类可读 pretty 输出；`+new session` 无参数时是 PRD 会话选择器入口，可继续已有 session 或选择 agent/env 起新 session；`+new session <agent-id> --environment-id <env-id>` 固定创建新 session 后 one-shot/stdin/TTY REPL，支持 `/allow`、`/deny`、`/interrupt`。`+chat <prompt>` 保留为 Responses API 快速对话。继续已有 session 也可走 `agent session events send/stream` 或 `+tail`；`+new session`、`+iterate`、`+tail` 的数据面等待由 stream + list 补偿 channel 负责。
- `+debug` 已聚合 session/events/resources/threads；`+export` 已导出可见诊断包。
- `+new-agent --fork` 已支持复制已有 Agent，并默认用 `copy-<source-name>` 命名。
- `+iterate` 已支持 GetAgent 当前版本 -> 可选 UpdateAgent -> CreateSession -> `--message` one-shot / TTY REPL；`--environment-id/--env-id` 是可选参数，未传时真实执行会用 `ListEnvironments` 自动选择当前项目最近创建的 Environment；没有可用环境才要求用户创建或显式传入。
- 火山新建 Agent 不传 `--tool` 时发送 `agent_toolset_20260916`，含 bash/read/write/edit/glob/grep/web_fetch/web_search；传 `--tool` 时按完整数组全量覆盖。旧版本不自动升级；BytePlus 默认仍为 `agent_toolset_20260701`。

## Channel（火山）

### 豆包工作伙伴

仅火山提供以下流程，BytePlus 不开放此 provider。先使用 `agent channel workmates auth start [--channel-id <id>]`，返回 AuthorizationId、AuthorizeUrl、ExpireIn、PollInterval；授权入口由用户打开完成，不自动授权或发布。按返回间隔有界执行 `auth status --authorization-id <id>`；已有 Channel 用 `auth status --channel-id <id>`。两种 ID 必须且只能提供一种；pending 不重复 start，succeeded 才表示授权成功。

创建前目录查询用 `agent channel workmates users --authorization-id <id> --keyword <text>` 或 `departments`；已有 Channel 改用 `--channel-id`。分页使用 `--page-size 1..100`、`--page-token <NextPageToken>` 和 `--all`，不是 Channel list 的 page。游标只能沿用同一身份和关键词；保留 UserId/DepartmentId/OwnerUserId 字符串精度。

创建沿用 `agent channel create --file ./channel.json --provider doubao_workmates --authorization-id <id>`，映射 `DoubaoWorkmates.AuthorizationId`。服务端解析发布者身份；不手填 UAT、owner 或飞书 AppSecret。Policy 使用此 provider 的 Visibility/Admins/Entries；更新仍遵循 ConfigVersion 和子对象替换规则。连接状态 pending/connected/failed 与授权状态分开核对，不用 Feishu 的 validate/app config 流程处理工作伙伴。

授权响应含临时私密句柄和链接，仅用于当前操作，不贴到报告或持久化日志；CLI 已屏蔽这些请求/响应的调试正文。auth start 和 channel create 的预览不请求服务端。AuthorizationId 不是幂等键；结果不明时先回查，不重复创建。

Channel 将飞书机器人消息路由到 Managed Agent Session，不是 CLI 自己监听飞书，也不是普通 Session 的别名。本节新命令仅在火山产品提供。

| 命令 | 用途 |
| --- | --- |
| `agent channel create --file ./channel.json` | 创建绑定；也支持 `--name`、`--provider`、`--app-id`、`--policy`、`--session-config`、`--enabled` |
| `agent channel get <id>` / `list` | 查询配置及 Validation；list 支持 `--name/--app-id/--agent-id/--provider/--enabled/--connection-status` |
| `agent channel update <id> --file ./patch.json` | 更新；`--enabled=false` 明确禁用；Provider 不可修改 |
| `agent channel delete <id> --yes` | 用户确认后删除绑定；不会删除历史 Session |
| `agent channel validate --file ./credentials.json` | 校验未保存的 Provider + FeishuApp；带 `--id <id>` 则校验并更新已保存 Channel 的验证状态 |
| `agent channel sessions list <id>` | 关联 Session 列表，支持 `--chat-type`、`--status`（重复）、`--keyword` |
| `agent channel participants list <id> --session-id <session-id>` | 参与者列表，可加 `--keyword`；Session 列表的 Participants 只是摘要，不能据此声称已列全 |
| `agent channel app register --app-name <name>` | 发起新应用注册，已有应用用 `--app-id`，两者不同时传 |
| `agent channel app status <registration-id>` | 单次查询注册状态；严格按返回 PollInterval 间隔查询，在 ExpireIn 内等待用户授权；不是自动授权 |
| `agent channel app config <id>` | 获取飞书应用回调/事件配置；默认脱敏；需要完整配置时按用户授权加 `--output ./private-channel.json` |

所有命令支持显式 `--file` TOP JSON/YAML 对象；不隐式读取 stdin。列表使用 `--limit/--page`，`--page-all` 沿 NextPage 合并 `Result` 数组，并保留 Summary/ProjectionSyncedAt/ProjectionDelayed。ProjectionDelayed=true 表示投影延迟，不是会话不存在。

创建请求示例（必须替换真实资源 ID，密钥不写在对话或命令参数中）：

```json
{
  "Name": "arkcli-feishu-channel",
  "Provider": "feishu",
  "Enabled": true,
  "FeishuApp": {"AppId": "<app-id>"},
  "Policy": {
    "Identity": {"Group": "bot", "P2P": "bot"},
    "Group": {"Trigger": "mention", "ReplyMode": "thread"},
    "Context": {"Enabled": true},
    "Display": {"StreamFinalAnswer": true, "ShowToolCalls": false}
  },
  "SessionConfig": {
    "Agent": {"Id": "<agent-id>", "VersionMode": "latest"},
    "EnvironmentId": "<env-id>",
    "MemoryIds": [],
    "VaultIds": []
  }
}
```

```bash
ARKCLI_NO_UPDATE_NOTIFIER=1 ARKCLI_CALLER_TYPE=ai_agent ARKCLI_CALLER_NAME=codex ARKCLI_SKILL_NAME=arkcli-agent arkcli agent channel create --file ./channel.json --app-secret-env FEISHU_APP_SECRET --dry-run --format json
```

`FEISHU_APP_SECRET` 由用户在安全环境预置，不输出它。用户确认实际接入飞书后才去掉 dry-run。SessionConfig.Agent.VersionMode 为 latest 时省略 Version；pinned 时使用已核实的正整数 Version。MemoryIds/VaultIds 空数组表示不绑定；SessionConfig 是整体替换，更新应提交完整对象。Policy 中显式提供的子对象也是完整替换，不把局部字段当深层合并。

update/delete/已保存的 validate/app config 接受 `--config-version`。省略时 CLI 仅 GetChannel 一次补当前 ConfigVersion；冲突保留错误，不自动刷新后重试。dry-run 会展示依赖查询和占位版本，不实际调用。

凭证 Valid 不表示机器人已连通：分别检查 Validation.Credential 和 Validation.Connection，再让用户从飞书发一条测试消息并回查关联 Session。Enabled=true 也不等于验证通过。失败时保留错误码和当前版本，不反复重建机器人。

注册返回 pending/succeeded/denied/expired/failed；仅 succeeded 表示授权完成。AppSecret、EncryptKey、VerificationToken 默认脱敏，成功凭证需要用户授权后用 status/config 的 `--output` 保存至新的 0600 文件，不能覆盖现有文件或把文件正文贴到对话。注册凭证有有效期，不承诺过期后可重复获取。

用户打开授权页后，按返回的 PollInterval 主动轮询 `app status`，无需等用户再次说“完成了”；以 ExpireIn 为截止时间，遇到 succeeded/denied/expired/failed 停止。pending 时不重复注册；过期或拒绝后先向用户说明，不自动重新申请授权。

### 已创建但连接失败：手动配置与复验

CLI 在 Connection=failed 或获取应用配置时增加顶层 `Guidance`，包含下一步命令；后端 `Result` 和错误码保持原样。退出码 0 只说明本次 API 调用成功，不代表飞书消息链路已接通。保留已有 Channel ID，不重新创建应用或 Channel。

1. 沿用创建时的 profile、环境，执行 `agent channel app config <id> --output ./channel-config.private.json`。文件必须是新路径，完整配置仅保存在本地私密文件中。
2. 打开对应应用的“事件与回调”，先核对安全配置，再配置地址。字段对应如下：

| 飞书页面配置 | 导出文件字段 |
| --- | --- |
| Encrypt Key | `Result.FeishuConfig.EncryptKey` |
| Verification Token | `Result.FeishuConfig.VerificationToken` |
| 事件订阅：发送到开发者服务器 | `Result.FeishuConfig.EventRequestUrl` |
| 回调配置：发送到开发者服务器 | `Result.FeishuConfig.CallbackRequestUrl` |

3. 按页面可编辑项完成配置；不把默认脱敏输出中的 `[REDACTED]` 当真实值。宿主要求人工填写敏感字段时，把这一步交给用户；不要把文件正文、EncryptKey 或 VerificationToken 发到对话中。按页面要求保存、发布。
4. 执行 `agent channel validate --id <id>`，分别查看 Credential 和 Connection。仍失败时保留错误码、RequestId 和当前版本，不能声称已连通。最后从飞书发送测试消息，执行 `agent channel sessions list <id>`，核实对应 Session 和回复。

自动配置报 `app_config_permission_denied`、缺少 `application:application:patch` 时，不要求用户反复搜索一个可能未对其开放的同名权限；可尝试上述手动配置。页面提示“Challenge code 没有返回”表示地址校验未通过，需核对安全参数、地址及服务端响应；仅凭该提示不能断定是密钥错误，也不要通过重复创建 Channel 解决。

不实现未公开的 ResetMapping、Retry 或内部文件投递策略命令；不调用飞书内部 API 绕过服务端权限。

## 当前 Gap

- PRD 中 `arkcli +new-agent "..."` 的 CLI 内置 LLM draft + confirm 未实现；当前由调用 arkcli 的 AI agent 负责自然语言理解、模型/skill/tools 选择，再调用结构化 `+new-agent` 或 `agent agent create`。
- PRD 中 `+outcome` shortcut 未实现。
- `+new session` 选择器已覆盖 P0 交互链路，但 token 数、近 7 天 session 次数等 PRD 展示字段依赖后端返回；当前只展示接口可可靠取得的 id/name/title/status/time/version。
- `+iterate` 尚未实现 PRD 的 TTY environment/resource 选择器和富 diff；当前省略 environment 时自动选择最近创建项，`--diff` 输出结构化请求预览。
- Session resources 原生 get/update/delete 未完全暴露；CLI get 由 list 派生，update/delete unsupported。
- `session resources add` 只封装了 file / local path 体验；`github_repository`、复杂 `memory_store` 等资源只能在 `session create --resource` 或底层 payload 中手写，缺少友好 typed flags 和 add 链路。
- `+export` 中 workspace tarball / memory snapshot 暂无可用读取接口，只能在 manifest 中标 unsupported。
- `arkcli agent +mcp-login` 只对后端 provider 列表中 `CredentialType=mcp_oauth` 的 URL 可靠；static bearer provider 走手动 credential create。Notion / Lark Base 等 provider 仍受后端 metadata discovery 可用性限制。
- PRD 示例中的 inline/local skill 目录形态未做成直接 `--skill '{type:inline,...}'`；当前推荐路径是本地 zip 用 `agent skill create --zip` 或 `agent agent create --skill-zip` 上传成 custom skill。
- `agent agent list` 默认拉单页；需要遍历全部候选时使用全局 `--page-all`，并按数据量设置 `--page-limit`。模糊复制/查找若仍返回多个候选，需要让用户确认。
- Env 创建对线上后端需要显式 `Config.Networking`；PRD 中只传 `{Type: cloud}` 的简写不够用，skill 文档已按线上行为改为 `{Type: cloud, Networking: {Type: unrestricted}}`。
- 数据面 `/api/v3/sessions/:id/events/stream` 支持重复的 `event_deltas=agent.message&event_deltas=agent.thinking` 查询参数；`events stream`、`+tail`、`events send --stream`（兼容 `--wait`）、`+new session` 和 `+iterate` 默认启用，`--no-event-deltas` 可回退到完整事件。CLI 会渲染 `event_start/event_delta` 并在最终完整事件到达时避免重复展示，断线补偿仍通过不带该查询参数的 `events list` 完成。
- 前端的 `StreamManagedAgentSessionEvents` 仍是 ArkBFF 的 POST 流式 preview 协议。CLI 按“不直连 ArkBFF”的约束直联数据面，因此只对齐已确认的数据面 Event Deltas 语义，不依赖或宣称复用 BFF preview 的请求封装。
- `[MA]开通时支持赠送额度包` 在需求单当前状态为已终止，现有 OpenTOP 仅有人工确认后的 `OpenChargeItems`，没有可确认的 gift quota 字段/Action；CLI 保持手动确认开通，不自动伪造赠送额度。
- “企业自定义 Skill”若指当前账号/项目下的 custom Skill，CLI 已通过 TOP `ListSkills` 选择并以 `Type=custom` 挂载；若要求额外企业 Skill 空间/组织 scope，当前公开 `ListSkills` 请求契约没有可确认的 enterprise/space 字段，不能硬接。现有 `--skill-space-id` 不代表后端已支持该过滤字段。

## Deployment（火山）

Deployment 保存可重复启动 Session 的任务配置。创建不运行；每次手动或定时触发产生独立 Run 和 Session。本组命令仅适用于火山产品。

### 创建与执行

先确认真实 Agent/Environment/资源归属及任务授权。全部命令使用 MA Open 数据面与普通 Platform API Key；只提供显式 Key 时使用 MA 标准地址，显式地址必须同时提供显式 Key，不使用模型 BYOK BaseUrl。

```bash
arkcli agent deployment create --name daily-summary \
  --agent-id <agent-id> --environment-id <env-id> \
  --initial-events '[{"type":"user.message","content":[{"type":"text","text":"整理今日待办。"}]}]' \
  --format json
arkcli agent deployment get <deployment-id> --format json
arkcli agent deployment run <deployment-id> --format json
arkcli agent deployment runs get <run-id> --format json
```

用户只要求保存配置时，不顺便 run。不默认加 schedule；定时执行可能持续产生模型/沙箱费用，须明确获准。

| 参数 | 说明 |
| --- | --- |
| `--name` / `--description` | 名称/描述；描述更新空串或文件中的 null 表示清空 |
| `--agent-id` / `--agent-version` | 既有 Agent；version flag 须同时给 agent-id；未指定版本时服务端在保存时解析并固定当前版本，不是每次 run 自动跟随最新版 |
| `--environment-id` | 既有环境 ID；不接受 inline Env，不提供 Agent override |
| `--initial-events` | JSON/YAML 数组或 @file；1–50 条 user.message 或单条 user.define_outcome，不混用；更新不可 null/空数组，省略保留 |
| `--resources` / `--vault-ids` / `--tags` | JSON/YAML 数组或 @file；不是逗号分隔。resources/vault_ids 更新 null/[] 清空，数组整体替换 |
| `--schedule` | `{type: cron, expression: "0 9 * * *", timezone: Asia/Shanghai}`；严格五段 cron、IANA 时区；更新 null 移除，省略保留 |
| `--file` | 原生 Open snake_case JSON/YAML 对象；显式 flags 覆盖对应字段，不读取隐式 stdin，不接受 `--file -` |

完整文件的 agent 可为 ID 字符串，或 `{"type":"agent","id":"...","version":3}`。resources 使用 `type/file_id/memory_store_id/access/mount_path/tos_bucket/tos_key/tos_region`；tags 为 `[{"key":"...","value":"..."}]`，不要沿用 TOP PascalCase。参数合法性、权限与资源可用性以服务端校验为准。

```bash
arkcli agent deployment update <deployment-id> \
  --schedule '{type: cron, expression: "0 9 * * *", timezone: Asia/Shanghai}' --format json
arkcli agent deployment pause <deployment-id> --format json
arkcli agent deployment unpause <deployment-id> --format json
arkcli agent deployment update <deployment-id> --schedule null --vault-ids '[]' --format json
arkcli agent deployment archive <deployment-id> --yes --format json
```

pause 只暂停计划触发，仍允许手动 run；unpause 不补跑错过的任务。archive 不可恢复，需要明确确认再带 --yes；它不会替用户终止已创建的 Session。更新只影响之后的 Run，不改已有 Session 快照。

### 查询与结果判断

```bash
arkcli agent deployment list --agent-id <agent-id> --include-archived --limit 20 --format json
arkcli agent deployment runs list --deployment-id <deployment-id> --has-error=false --limit 20 --format json
arkcli agent session list --deployment-id <deployment-id> --format json
```

- list 支持 status（active/paused）、search（完整 ID 或名称关键词）、created-at-gte/lte；runs list 还支持 trigger-type（manual/schedule）、created-at-gt/lt。时间为 RFC3339。
- Open 列表为 `data` 和 `next_page`；`--page` 是不透明游标，照抄 next_page，不加一。`--limit` 是每页条数（Deployment 最大 100，Run 最大 1000）；`--page-all` 自动翻页，`--page-limit` 是最大页数。达到页数上限时仍检查 next_page，不能说全量查完。
- 所有返回值为原生 snake_case。run 的 `error` 非空表示启动失败，CLI 返回非零；保存 Run ID，先 `runs get` 排查。`session_id` 和 `error` 均空表示尚未完成启动，不能算成功或重新 run。
- `session_id` 非空仅表示 Session 与 initial_events 受理，继续查对应 Session 的 events，才能判断模型/工具任务是否完成。`runs get/list` 是只读状态查询，退出码 0 不抹掉历史记录中的 error。
- 所有写请求禁自动重试。超时/断连时先用 Run ID 查询；有 Deployment ID 时列该 Deployment 的运行记录核对时间，不自动重发 run。只有配置保存成功，不代表 Cron 已执行。
- 写命令支持 `--dry-run`，只生成本地请求计划，不查询状态、不执行归档或启动任务；真实执行仍需独立授权。

## Webhook（仅火山）

把当前账号、Region、Project 下的资源变更和运行状态异步投递到用户的 HTTP(S) 接收地址。
这是项目级订阅，不是某个 Session 的 callback 参数，也不是飞书 Channel；不携带模型 token、工具输出或完整资源快照。
仅火山产品提供这些命令。接口以服务端实际部署为准；404 不应通过换账号、改 URL 或猜接口绕过。

### 开始前

1. 按主 Skill 的认证流程确认当前账号、Region、Project，使用普通 Platform Profile。控制面走 OpenTOP/STS，不需要为 Webhook 额外申请模型 API Key。
2. 确认用户拥有或明确授权该接收地址，以及允许把本项目选定事件的资源 ID 发往该地址。不要使用临时第三方收集站接收真实项目事件。
3. 先 `arkcli agent webhook list --format json` 查重，再确认 URL、订阅类型和密钥文件保存位置。每个项目最多 20 个端点（含已禁用的端点）。
4. 接收方必须能验签、去重并快速返回 2xx。CLI 不启动接收服务器、不自动修改用户的服务器代码。

### 命令与字段

所有命令都限定在当前 Profile 的 Region / Project；单次切换使用 `--profile <platform-profile>`，输出可用 `--format json`。
根命令不支持 `--project-name` / `--region`；需要新上下文时按 Profile Skill 创建或选择 Profile，不往 Webhook 请求文件中塞 ProjectName/Region。

| 命令 | 参数/结果 |
| --- | --- |
| `agent webhook create` | 必传 `--url`、`--events`、`--secret-file`；可传 `--description`、`--file`；返回 `Result.Id`（`wep-*`） |
| `agent webhook list` | 可选 `--status ACTIVE\|DISABLED`；`Result` 是数组，不分页 |
| `agent webhook get <endpoint-id>` | 回读 URL、Events、Status、失败计数和最近投递信息，不返回密钥 |
| `agent webhook update <endpoint-id>` | 至少传 `--url`、`--events`、`--description` 或对应 `--file` 字段之一；未传字段保留 |
| `agent webhook enable/disable <endpoint-id>` | 启用/禁用；启用只影响后续事件，不重放历史，不恢复已取消投递 |
| `agent webhook delete <endpoint-id> --yes` | 删除端点、清除签名密钥、取消待投递任务，需用户授权 |
| `agent webhook reset-secret <endpoint-id> --secret-file <new-path> --yes` | 立即轮换，旧密钥立即失效；协调接收端同步换钥 |
| `agent webhook test <endpoint-id> --yes` | 真实发送 `webhook.test` 测试事件；返回 `Result.Id`（`whe-*`）只代表入队 |
| `agent webhook events list <endpoint-id>` | 可选 `--limit`（每页 1–100）、`--page`（不透明游标）、`--event-id`、`--event-type`；结果为 `Result[]`、`NextPage` |
| `agent webhook events get <endpoint-id> <event-id>` | 查询事件与该端点对应的 `Result.Delivery`，用于判断是否真的投递成功 |

`--events` 可重复或用逗号分隔；**更新时全量替换订阅列表**，不是追加。
`--description ''` 清空描述；更新文件中的 `"Description":null` 同样清空，未提供才是保留。
`Url` / `Events` 不接受 null；URL 和事件枚举有效性由后端校验，CLI 不另设枚举白名单。
URL 默认受服务端公网安全策略限制；支持 HTTP/HTTPS，推荐 HTTPS；不跟随重定向，私网需服务端账号策略放行。

`--file` 为本地 JSON/YAML（不接受 `-`），只支持 `Url` / `Events` / `Description`；flags 覆盖同名字段。
EndpointId 用位置参数，Project/Region 由选定的 Profile 提供，不写入文件；这能避免用错项目/端点。

```json
{
  "Url": "https://receiver.example.com/ark-events",
  "Events": ["session.status_idled", "session.error"],
  "Description": "项目运行状态通知"
}
```

### 创建 → 测试 → 验收

以下 URL 是占位符，必须替换成用户授权的真实接收地址。先选择一个新的私密密钥文件路径，父目录须已存在；不要把路径放进项目仓库或共享目录。

```bash
arkcli agent webhook create --file ./webhook.json \
  --secret-file /absolute/private/path/webhook-signing-secret --dry-run

arkcli agent webhook create --file ./webhook.json \
  --secret-file /absolute/private/path/webhook-signing-secret --format json

arkcli agent webhook get <返回的wep-id> --format json
```

创建/重置返回的 `SigningSecret` 只保存到指定文件（0600、不覆盖），stdout 不打印密钥，仅给出 `SecretFile` 路径。
不要 `cat`、回显或粘贴密钥到对话；通过用户认可的密钥部署方式交给接收服务，不能在未配置验签时宣布可用。

完成接收端配置并获准实际发送后：

```bash
arkcli agent webhook test <wep-id> --yes --format json
arkcli agent webhook events get <wep-id> <test返回的whe-id> --format json
```

检查 `Result.Delivery.Status`：

- `PENDING` / `RUNNING`：仍在处理，间隔几秒查询；给本地观察设置有限时长（例如 60 秒），到时仍未完成只报告待完成，不重复提交 test。
- `SUCCEEDED`：接收端返回 2xx；仍需核对接收端业务处理结果，2xx 不保证下游业务成功。
- `FAILED` / `CANCELED` / `EXPIRED`：没有成功；结合 `AttemptCount`、`LastErrorCode`、`FinishedAt` 和端点信息排查。
- `Delivery` 缺失或刚提交后短暂查询不到：尚不能判断成功，有限等待后保留 event ID 报告。

test 可在 DISABLED 端点执行，不自动启用、不更新业务投递统计，也不能证明所有业务事件已正常触发。
Webhook 事件 ID 与 Session 原始 event ID 不同，不把 `whe-*` 交给 `agent session events ...`。

### 更新、分页与异常恢复

改 URL 必须先禁用；确认影响后按下面顺序执行，CLI 不偷偷禁用/启用端点：

```bash
arkcli agent webhook disable <wep-id> --format json
arkcli agent webhook update <wep-id> --url https://new-authorized.example.com/ark-events --format json
arkcli agent webhook get <wep-id> --format json
arkcli agent webhook test <wep-id> --yes --format json
# 核对该 test 的 Delivery 成功后，按用户意愿启用
arkcli agent webhook enable <wep-id> --format json
```

事件列表沿用全局 `--page-all`、`--page-limit`（最大页数，不是每页大小）、`--page-delay`。
复用响应中的 `NextPage`，不要自行递增或解析；达到页数限制仍有 NextPage 代表尚未读完。

```bash
arkcli agent webhook events list <wep-id> --event-type session.error --limit 20 --format json
arkcli agent webhook events list <wep-id> --event-type session.error --limit 20 --page '<NextPage原值>' --format json
```

CLI 对 Webhook 写操作只发一次，不做自动重试。超时、断连、解析错误不代表未生效：

- 创建失败：先按已知端点 ID 回读，没拿到 ID 就 list 对照 URL/时间/描述，不能立刻再次 create。
- 创建/重置前会预留密钥文件；失败也保留它（可能为空）。不要用 `--secret-file` 覆盖旧文件来重试。
- 已创建但没拿到密钥，或已轮换但本地保存失败：确认实际端点、解决存储问题，获准后 `reset-secret` 到**另一个新文件**，同步接收端配置；不要假称可通过 get 再次读出旧密钥。
- `test` 的响应丢失：先查 `events list --event-type webhook.test`，不要自动补发。
- 跨项目、已删除或不存在的端点可能统一返回 404；先核实当前身份/Region/Project/ID，不用全账号遍历绕过资源隔离。

服务端当前约定：单次回调超时 5 秒，最多 3 次尝试；投递窗口 24 小时、查询记录保留 7 天。
达到连续业务失败阈值（20 次）可自动禁用；安全地址/重定向失败可立即禁用。
这些是后端投递策略，不是 CLI `test` 的等待/重试参数。先排查 `DisabledReason`、`LastErrorCode`，不要反复 enable。

### 当前可订阅事件

以下来自后端 `release/20261027`；不代表部署环境必然已发布，也不是客户端硬编码校验列表。

| 类别 | 事件 |
| --- | --- |
| Session 运行 | `session.status_run_started`、`session.status_idled`、`session.status_terminated`、`session.error` |
| Thread / 评估 | `session.thread_status_running`、`session.thread_status_idle`、`session.thread_status_terminated`、`span.outcome_evaluation_end` |
| Session 记录 | `session.updated`、`session.deleted` |
| Agent | `agent.created`、`agent.updated`、`agent.deleted` |
| Environment | `environment.created`、`environment.updated`、`environment.deleted` |
| Memory Store | `memory_store.created`、`memory_store.deleted` |
| Vault | `vault.created`、`vault.deleted` |
| Credential | `vault_credential.created`、`vault_credential.deleted`、`vault_credential.refresh_failed` |

`webhook.test` 仅由 test 生成，不可加入订阅；不要凭名字编造 Deployment、Dream、token 流事件。
通知包含资源定位信息；需要完整资源或事件正文时再按对应 Skill 查询。

### 接收端验签约定

请求头为 `Webhook-Id`、`Webhook-Timestamp`、`Webhook-Signature`。
密钥去掉 `whsec_` 前缀后做标准 Base64 解码，得到 32 字节 key。
使用 HMAC-SHA256 对 `id + "." + timestamp + "." + 原始HTTP请求体字节` 签名，结果标准 Base64 编码并加 `v1,` 前缀，与签名头做常量时间比较。
时间戳为 Unix 秒，校验正负 5 分钟窗口；验签之前不要重新序列化正文。
验签后按 `Webhook-Id` 去重，容忍重复和乱序，尽快返回 2xx，再异步处理业务。
