# Session 与 Files

`session resources list/get/add` 是数据面命令，支持显式 `--api-key` / `--base-url`。显式地址必须同时提供显式 Key，且地址应为 MA 数据面地址，不是 BYOK 模型的 BaseUrl；只提供 Key 时使用当前产品、Region、环境的 MA 标准地址，不继承套餐路由。普通 `session create/get` 仍使用控制面认证；火山带 InitEvents 或内联资源的创建例外，认证规则见下文。

## Env / Session

### Session Fork 与共享实例

`agent session fork <session-id>` 走 Open 数据面，只接受已确认的 Codex / DeepSeek Harness 源会话。`--after-turn-id` 与 `--before-turn-id` 互斥，均省略时使用最后一个已结束的主线程 Turn。可传 `--title`、`--tags` 数组、`--initial-events` 数组、`--environment-id` / `--environment-overrides` 和 `--agent-overrides`；对象使用 Open snake_case JSON/YAML 或 `@file`。Agent 只允许 model 覆盖，id/version 必须匹配源快照；不能内联新建资源。

```bash
arkcli agent session fork <session-id> --after-turn-id <turn-id> --dry-run
arkcli agent sandbox-instance create --name <name> --environment-id <env-id> --idempotency-key <stable-key> --wait --timeout 300
arkcli agent sandbox-instance get <sbi-id>
arkcli agent sandbox-instance list --status ready --page-all
arkcli agent session create --agent-id <codex-agent-id> --sandbox-instance-id <sbi-id>
```

Fork 无幂等保证，CLI 不自动重试；结果不明时先查询，勿直接重发。返回的 status、forked_from 和共享实例绑定按服务端原样输出；子会话不继承 Goal / Plan 模式。共享 Fork 继承原实例，不能另设 Environment。

Sandbox Instance 支持 create/get/list/update/delete。创建必须提供稳定 `--idempotency-key`，同次请求重试复用原键与原正文；AuthorizationId 不是这个键。`--wait` 返回实际 ready/failed 等状态，超时保留实例 ID 并标注 `wait_status=timeout`，不取消服务端创建。列表使用 `page/next_page`，达到分页上限时保留 next_page。update 支持 description/metadata/expires-at；delete 需要 `--yes`，`--force` 可删除仍有运行或排队任务的实例。expires_at 与 ttl_seconds 不代表到期自动删除承诺。

`session create/list`、`+new session` 和 `+iterate` 支持 `--sandbox-instance-id`；绑定时不自动选择环境，与 environment/environment-id/environment-overrides 互斥，Resources 仅允许 file，不接受 TOS 或 MemoryStore。由服务端原子校验 ready、Codex 引擎、租户、项目与开白；DSH 不因支持 Agent 创建而获得共享绑定能力。共享响应可以省略 EnvironmentId，不能用实例 ID 或模板 ID 补写。实例文件共享、会话凭证独立，删除 Session 不删除实例或共享目录。运行 JWT 的创建限制原样保留。

### Session 项目一致性

创建 Session（包括 `session create`、`+new session`、`+iterate`）时，所选 Agent、Environment 及其他带项目归属的关联资源必须与 Session 处于同一 Project；override 不豁免该要求。

- 先通过 `auth status` 确认所选 Platform profile 的项目上下文，再用资源的 list/get 返回值核对实际 `ProjectName`。`account-wide` / “账号全部资源”只是查询范围，不是具体 Project，也不证明列出的资源属于同一项目。
- 若 Session 的目标 Project 尚未确定、资源归属缺失或存在冲突，先补查或向用户确认，不按名称、同账号、可见性或创建时间推断。对没有项目归属的资源，不虚构 `ProjectName`。
- 选择环境时先筛选同 Project 的候选，再按用户需求选择，并显式传 `--environment-id`（或入口支持的 `--env-id`）；不能依赖账号范围内“最新环境”的自动选择。没有同项目候选时，确认后在目标项目创建，不借用其他项目资源。
- 使用已确认的项目级 Platform profile 完成创建；没有对应 profile 时按 Profile skill 处理，不擅自修改全局默认，不伪造全局 `--project-name`。创建后用 `session get` 回读项目与资源绑定；预览成功不能代替项目归属核对。

```bash
arkcli agent env create --name arkcli-<domain>-env-<timestamp> --config '{Type: cloud, Networking: {Type: unrestricted}}' --format json
arkcli agent session create --agent-id <agent-id> --environment-id <env-id> --title arkcli-<domain>-session-<timestamp> --format json
arkcli agent session get <session-id> --format json
```

Session 标准 CRUD 走 OpenTOP；火山 `session create` 显式提供 `--initial-events` / `InitialEvents`，或内联新建 Agent / Environment 时改走 Open 数据面，返回 snake_case Session，见 [InitEvents](#创建-session-时提交-initevents火山)。Session resources / events / threads 走数据面直联。
线上创建 cloud env 时需要显式带 `Networking: {Type: unrestricted}`；只传 `{Type: cloud}` 会被后端校验为缺少 `config.networking`。

读取 Session 时保留 stdout、stderr 和退出码，先检查业务错误，再按实际 envelope 取字段：OpenTOP 通常为 `Result.Id` / `Result.AgentId`，其他入口可能包在 `data`；以完整 JSON 为准，不能把顶层 `.Id == null` 当作 Session 不存在。字段未回显、成功空结果、权限失败、鉴权失败和解析错误分别报告；已有完整响应只修正本地取值路径，不为取错层级重新查询，也不合并 stderr 后当 JSON 解析。

### Session TOS 资源

创建 Session 时可以直接绑定一个 TOS 目录。CLI 会把它编排为 `Resources` 数组中的一项，字段与前端及 OpenTOP 契约一致：`Type=tos`、`TosBucket=<bucket>`、`TosKey=<prefix>/`。

只有用户明确要求绑定 TOS 且提供了地址时才传 `--tos-path`。用户未提到 TOS 时不要默认绑定；用户要求绑定但没有给出地址时，先询问完整的 `tos://<bucket>/<prefix>/`，不要猜 Bucket 或 Prefix。

```bash
arkcli agent session create \
  --agent-id agent-xxx \
  --environment-id env-xxx \
  --tos-path tos://my-bucket/analysis/ \
  --format json
```

`--tos-path` 也接受不带协议的 `my-bucket/analysis/`。它表示目录而不是单个对象，因此 prefix 必须非空并以 `/` 结尾；`tos://bucket/`、`bucket`、`bucket/path` 会在 CLI 层校验失败。已有的 `--resource '[...]'` 仍可使用；同时传两者时 TOS 资源会追加到原始资源数组中。

`arkcli +new session` 和 `arkcli +iterate` 创建 Session 时同样支持 `--tos-path`。该参数只绑定已有 TOS 目录，不负责创建 Bucket、上传对象或申请 TOS 权限；调用前需确保账号已开通 TOS，并对 Bucket/Prefix 有读取权限。

### 其他创建时资源

复杂资源在 `session create --resource` 中声明，不等同于仅支持 file 的 `session resources add`。例如绑定用户已选定的 memory store：

```bash
arkcli agent session create --agent-id <agent-id> --environment-id <env-id> \
  --resource '[{Type: memory_store, MemoryStoreId: ms-xxx, Name: user-memory}]' --format json
```

规范字段使用 PascalCase，类型值仍是 `memory_store` 等 snake_case。当前 CLI 也会把 `memory_store_id` 等已注册别名归一化为 `MemoryStoreId`，不能断言 snake_case 必然失败。遇到 required 错误，先检查资源对象层级、真实 ID 和本地 Preview 的最终 payload；不要反复猜字段、虚构 ID 或擅自创建替代资源。

### Environment 自定义脚本

火山云环境另有 `TemplateId / BuildScript / Spec`，见 [模板、构建脚本与规格](#云环境模板构建脚本与规格火山)。BuildScript 用于预构建，SetupScript 用于 Session 初始化，不可混淆；self_hosted 不支持这些云环境字段。

火山 `config.mounts` / `Config.Mounts` 支持 `type/bucket/prefix/region/access`，用于 Codex 独立实例的 storage；挂载点固定 `/mnt/session/storage`，不提供自定义 `mount_path`。省略保留，`[]` 清空。它不同于 Session resources。16x/32x 规格需要账号开白，失败不自动降配。

Environment 的初始化脚本位于 `Config.SetupScript`。可以直接传文本，也可以用 `@` 读取本地脚本文件：

```bash
arkcli agent env create \
  --name arkcli-analysis-env \
  --config '{Type: cloud, Networking: {Type: unrestricted}}' \
  --setup-script @./bootstrap.sh \
  --format json
```

`--setup-script` 会覆盖 `Config.SetupScript`；复杂的 `Config` 仍可用 `--config @./env.yaml` 或 `--file` 透传。CLI 会把 `setup_script`、`networking` 等常见 lower/snake case 写法归一化成 OpenTOP 的字段。

### Session overrides

override 模型运行参数前，按[模型参数 metadata](model-config.md)查询目标模型；切换模型需重新查询，不自动注入默认值。

Session 创建可以对已有 Agent / Environment 做一次性配置覆盖。override 内的 `System`、`Tools`、`McpServers`、`Skills` 和 Environment `Config` 是服务端定义的替换语义，非 nil 字段不会与基 Agent 自动合并；传数组时要传完整数组。`Multiagent` 按字段是否出现区分省略、`null` 和空数组，不能一概当作整对象替换；具体配置和语义见 [Multiagent](agent.md)。

```bash
arkcli agent session create \
  --agent-id agent-xxx \
  --environment-id env-xxx \
  --agent-overrides '{model: {id: doubao-seed-2-1-pro-260628, thinking: enabled, reasoning_effort: low, service_tier: auto}, Tools: [...]}' \
  --environment-overrides @./environment-overrides.yaml \
  --format json
```

`--agent-overrides` 映射为 `AgentWithOverrides`，`--environment-overrides` 映射为 `Environment`，缺少 override 对象中的 `Id` 时 CLI 会从 `--agent-id` / `--environment-id` 补齐。override 是服务端 one-of 变体，CLI 会在最终请求中移除对应的 `AgentId` / `AgentVersion` 或 `EnvironmentId`，避免同时传两个互斥变体。`arkcli +new session` 和 `arkcli +iterate` 也支持同名参数。需要传自定义 Agent 配置时不要同时使用 `--agent` 和 `--agent-overrides`。

`AgentWithOverrides.Model` 支持 `Id/Provider/Protocol/BaseUrl/Headers/TokenLimits/InputModalities` 及 `Speed/Thinking/ReasoningEffort/ServiceTier`；不再过滤用户显式提供的模型接入字段。类型、省略语义和请求凭证见 [BYOK](byok.md)。按目标模型能力选择参数，不猜默认值，也不把配置保存成功当成推理成功。

上述模型结构归一化同时适用于 `--agent-overrides`、`--agent-overrides @file` 以及通用 `session create --file` 内的 `AgentWithOverrides`。显式空值 `--agent-overrides=` / `--environment-overrides=` 是无效输入，CLI 返回 validation error，不创建 Session。

### 归档（火山）

`agent agent archive <agent-id>`、`agent env archive <env-id>`、`agent session archive <session-id>` 是不可逆归档，不是删除，也不自动中断任务。先 get 核对目标，再取得用户对归档的明确确认，才加 `--yes`。不要因为归档失败自动改用 delete 或 interrupt；没有恢复命令。

```bash
ARKCLI_NO_UPDATE_NOTIFIER=1 ARKCLI_CALLER_TYPE=ai_agent ARKCLI_CALLER_NAME=codex ARKCLI_SKILL_NAME=arkcli-agent arkcli agent session archive <session-id> --dry-run --format json
ARKCLI_NO_UPDATE_NOTIFIER=1 ARKCLI_CALLER_TYPE=ai_agent ARKCLI_CALLER_NAME=codex ARKCLI_SKILL_NAME=arkcli-agent arkcli agent session archive <session-id> --yes --format json
```

Agent 归档不产生新版本，保留历史配置；Environment 归档不删除数据。已有 Session 的行为以服务端为准，不承诺停止运行或释放费用。Session 归档要求满足后端状态前提，运行中拒绝时先汇报，不能擅自结束用户任务。

火山三类 `list` 默认排除归档资源，查询归档资源必须带 `--include-archived`。Agent / Environment 另支持 `--status active` 或 `--status terminated`，可重复；只查归档资源时同时传 `--include-archived --status terminated`。单独传 `--status terminated` 不会自动包含归档资源，空结果不能据此判断没有归档资源。这里 `terminated` 是后端归档筛选值，不写成 `archived`。Session `--status` 仍使用它原有的运行状态枚举，不套用 Agent/Env 枚举。

```bash
ARKCLI_NO_UPDATE_NOTIFIER=1 ARKCLI_CALLER_TYPE=ai_agent ARKCLI_CALLER_NAME=codex ARKCLI_SKILL_NAME=arkcli-agent arkcli agent env list --include-archived --page-all --format json
ARKCLI_NO_UPDATE_NOTIFIER=1 ARKCLI_CALLER_TYPE=ai_agent ARKCLI_CALLER_NAME=codex ARKCLI_SKILL_NAME=arkcli-agent arkcli agent agent list --include-archived --status terminated --page-all --format json
ARKCLI_NO_UPDATE_NOTIFIER=1 ARKCLI_CALLER_TYPE=ai_agent ARKCLI_CALLER_NAME=codex ARKCLI_SKILL_NAME=arkcli-agent arkcli agent env list --include-archived --status terminated --page-all --format json
```

看实际 `ArchiveTime` / `Status` 判断归档结果；旧响应缺字段不推断为已经归档。若服务端版本尚不支持 Status，不把空结果当作“没有归档资源”。`--page-limit` 是最多请求页数，达到上限后检查 NextPage。BytePlus 不新增上述 flags/命令，继续使用旧查询方式。

## Files 与 Session Resources

### 查看挂载资源

先 `agent session get <session-id>` 核对 Session，再 `agent session resources list <session-id>` 查看接口实际返回的挂载项。需要单项时用 `resources get <session-id>` 按该命令 help 中的资源 ID/file ID/mount path 筛选；文件 metadata 用 `agent file get <file-id>`，内容用 `agent file download`。列出的挂载项不等于完整 Sandbox 目录树。沙箱读取与打包使用下方明确的会话任务流程，不生成内部接口命令。

Memory 挂载须使用返回的 store ID，再查询 `agent memory-store get` / `memories list` / `memories get --view full`。条目默认 basic 视图不包含正文；Path 更新后以响应中的 ID 和 Path 为准，不假设旧 ID 仍可用。不连接 OV 内部存储，也不据此绕过账号或资源权限。

- 本地文件上传到 Files API：`arkcli agent file upload --path ./data.csv --purpose user_data --wait-active`。
- URL/TOS 注册：`arkcli agent file upload --url https://... --purpose user_data` 或 `--url tos://bucket/path/file --tos '{bucket: b, prefix: arkfiles/}'`。
- `agent file upload/delete` 支持命令级 `--dry-run`：只输出零网络 `preview.v1`，不会上传、轮询或删除。删除预览不要求 `--yes`，真实删除仍需要明确确认并传 `--yes`。
- 视频/特殊文件预处理可传 `--preprocess-configs`；有效期可传 `--expire-at <unix-seconds>`。
- 上传后等待状态：`arkcli agent file wait <file-id>`。
- 查询已有文件：`arkcli agent file list --purpose user_data --limit 20`；全量遍历用 `arkcli --page-all agent file list`，CLI 默认 `limit=100` 并沿 `has_more + last_id -> after` 拉取。
- 用户给本地路径并要挂到已有 session 时，优先一步完成：

```bash
arkcli agent session resources add <session-id> --path ./data.csv --mount-path data.csv
```

这会先上传 file，再等待 active，最后 add session resource。
`session resources add --path` 支持透传上传相关参数：`--purpose`、`--tos`、`--preprocess-configs`、`--expire-at`、`--wait-timeout`、`--wait-interval`。

边界：

- `session resources add` 当前只支持 `type=file`、`file_id`、`mount_path`，不支持 PRD 中更复杂的 `github_repository` / `memory_store` 参数。
- 后端会自动在 `mount_path` 前添加 `/mnt/session/uploads/`。CLI 在 add 前会向 stderr 提示这一点，但不会改写用户传入的路径；例如传 `reports/data.csv`，最终路径为 `/mnt/session/uploads/reports/data.csv`。避免重复传入 `uploads/` 或完整受管前缀，并且不要传包含 `..` 的越界路径。
- `resources get <session-id> <resource-id>` 或 `--resource-id` 使用单资源 GET。`--file-id` / `--mount-path` 遍历分页后筛选；达到 `--page-limit` 时报告截断，不报不存在或唯一。`resources list` 支持 `--limit 1..1000`、`--after` 和全局 `--page-all`，将 `next_page` 传入下一次 `after`；游标仅适用于原 Session。`+debug/+export` 同样遍历资源分页，未取完时保留游标和 warnings。
- 线上数据面当前没有原生 resources update/delete，CLI 保持 fail-fast unsupported。
- `session resources add` 后端会复制源文件到 session 受管 uploads 路径，因此 resources list 看到的 file_id 可能不同于 add 时传入的源 file_id。
- 不要调用 ArkBFF/NodeBFF 获取文件；CLI 只直连 `/api/v3/files` 数据面。

### 产物下载与工作区交付

`/workspace` 是工作目录；需要交付的文件必须写入 `/mnt/session/outputs/`，由平台登记到当前 Session 的 Files API（`purpose=agent`）。查询产物优先使用下列命令，不能沿用 `file list` 的默认 `purpose=user_data`：

```bash
arkcli agent session artifacts list <session-id> --page-all --format json
arkcli agent file download <file-id> --output ./report.pdf --format json
arkcli agent session artifacts export <session-id> --output ./session-artifacts --page-limit 100 --format json
```

- `artifacts list` 使用 `GET /files?scope_id=<session-id>&purpose=agent`，默认每页 100、单页返回；`--page-all` 默认最多 10 页，`--page-limit` 调整预算。`--after` 接同一 Session 的 `last_id`。只有从第一页开始且 `listing_complete=true` 才表示本次列表已遍历完；不保证运行中 Session 后续不再生成文件。
- 文件定位使用列表实际返回的 `id`、`filename`、`description`（若提供路径）；同名多条时核对精确 ID，不能选第一个。挂载文件用 `resources get --mount-path/--file-id` 取得 Session 副本 ID 后再下载。没有找到时区分分页截断、尚未登记、已过期/删除与仍在 `/workspace`，不能伪造 file ID。
- `file download` 重新请求文件 metadata，附 `X-Ark-PreSignedURL-ExpiresAfter: 86400` 获取 `download_url`，通过不带 API Key 的 HTTPS 请求下载。401/403 时最多重取一次链接，文件身份/大小/文件名变化则失败。服务端未提供 URL 时明确报错，不猜 `/files/:id/content` 或拼 TOS 对象地址。
- `--output` 必填且父目录必须存在；单文件与导出目录都不得已存在。下载完成后核对 metadata 的 bytes，输出本地 `sha256`；这是本地校验值，不是服务端 SHA256 认证。单文件上限 1 GiB，失败清理临时文件。
- `artifacts export` 自动遍历全部页面，不需要 `--page-all`；超过预算时在下载前失败。每个文件放在编号子目录下，保留 basename，避免同名覆盖和远端路径越界。最后生成 `manifest.json`，包含 ID、原文件名、相对本地路径、大小、SHA256，不保存签名链接。中途失败保留已成功的文件，不产生完成清单；重试选择新目录。空列表导出为零文件清单，不能称作完整工作区。
- 两种下载命令支持叶子级 `--dry-run`，仅展示零网络、零写入计划；动态文件列表、URL、大小与目标路径可用性列为 unresolved。`artifacts list` 是只读执行，不提供 `--dry-run`。
- 交付前检查命令成功、清单与实际文件存在，给用户本地可访问的文件链接；CLI 在远程宿主执行时说明宿主位置，不把沙箱路径或临时签名 URL 当成本地交付。

**读取 Sandbox 目录/文件、导出工作区**：当前文档和 `release/20261110` 没有公开的任意沙箱文件读取/目录导出 API。用户明确要求后，通过已存在的 Session 发任务，让 Agent 使用 `read/glob/bash` 等工具读取指定路径；这会运行 Agent、产生事件及用量，不是本地只读 Files 查询。先核对会话未终止、不会打断其他工作；不自动创建或换 Session。

```bash
# 读取目录或文本；将路径和范围换成用户指定值
arkcli agent session events send <session-id> \
  --text '请列出 /workspace 下的目录和文件，并读取 /workspace/README.md；不要修改文件。' --wait

# 用户要求整个工作区交付时，先生成归档到产物目录
arkcli agent session events send <session-id> \
  --text '请将 /workspace 当前文件打包为新的 /mnt/session/outputs/workspace-export.zip，不覆盖已有产物，不跟随符号链接。报告实际包含、排除和失败的路径以及最终归档路径。' --wait
arkcli agent session artifacts list <session-id> --page-all --format json
arkcli agent file download <实际归档的file-id> --output ./workspace-export.zip --format json
```

等待任务实际完成，再核对工具结果和归档登记；不能仅凭 Agent 口头回复宣布成功。未登记的单文件可让 Agent 复制到新的 outputs 路径再按上述流程下载。无工具权限、已终止或后台工作未完成时说明具体障碍，不调用 `/v1/inner`、不自动升级配置。`artifacts export` 仅导出已登记产物，清单明确 `workspace_complete=false`、`atomic_snapshot=false`；`+export` 为诊断包，`trajectory export` 为 ATIF，三者不可互换。

依据：[上传与挂载文件](https://ark.volcengine.com/ark-stg/region:cn-beijing/docs/upload-and-mount-files)、[云沙箱参考](https://ark.volcengine.com/ark-stg/region:cn-beijing/docs/cloud-sandbox-reference)（2026-11-20 核对）。目标产品的区域、账号权限及部署版本仍以实际响应为准，不用预览或编译成功证明线上可用。

## 调试与导出

- 已知 Session ID 的异常定位用 `arkcli +debug <session-id> --format json`，结合 Session、近期 events、resources 和 threads 分清失败、等待确认与仍在运行；聚合结果中的 warnings 表示部分查询失败，不等于对应数据为空。
- 用户需要诊断包时用 `arkcli +export <session-id> --output ./session-diagnostics.tar.gz`。它导出 CLI 可见的诊断数据，不是完整工作区、memory store 或环境快照；以 archive 的 manifest/notes、事件数量和 warnings 说明范围与限制。
- 导出文件位于当前 CLI 宿主；交付前检查可能含有的消息、代码或业务数据。远端沙箱路径不能当成用户电脑路径，不自动上传或公开诊断包。

## 示例

> `file upload --purpose user_data` 受 Files API MIME 类型限制（如 PDF、PNG/JPEG 等，不含 `text/csv`）；`session resources add --path` 默认也走 `user_data`，挂载 CSV 等任意工作区文件请显式传 `--purpose agent`。

```bash
arkcli agent file upload --path ./report.pdf --purpose user_data --wait-active --format json
arkcli agent session resources add sess-xxx --path ./sales.csv --purpose agent --mount-path sales.csv --format json
```
## 工具版本

Session 的 AgentWithOverrides.Tools 是完整数组；不提供就沿用绑定 Agent 的配置，不自动升级旧工具集。显式选择 20260916 或提示词增强工具前，读取 [工具配置](agent.md#默认-agent-工具)，保留完整的其他工具、权限与 Models。

## 云环境模板、构建脚本与规格（火山）

仅适用于火山产品的 cloud 环境。

| 参数 | 写入字段 | 语义 |
| --- | --- | --- |
| `--template-id base\|browser` | `Config.TemplateId` | 默认 base；browser 使用浏览器镜像，服务端向 Session 主 Agent 注入所配置版本的 playwright-cli Skill，不修改 Agent 资源；不要手工猜该 Skill ID |
| `--spec 1x\|2x\|4x\|8x` | `Config.Spec` | 依次为 2C4GiB、4C8GiB、8C16GiB、16C32GiB；不使用旧前端的 1C2GiB 映射或 16x |
| `--build-script <text\|@file>` | `Config.BuildScript` | UTF-8、无 NUL、最多 256KiB，整体 Config 还受服务端大小限制；更新省略/null 保留，空串清空 |

```bash
arkcli agent env create --name browser-task \
  --config '{Type: cloud, Networking: {Type: unrestricted}}' \
  --template-id browser --spec 2x --build-script @./build.sh --format json
arkcli agent env get <env-id> --format json
arkcli agent env update <env-id> --build-script '' --format json
```

仅 `cloud` 支持上述配置。self_hosted 不传任何模板/规格/构建字段，包括空值；无效组合和枚举由服务端校验，不擅自修正后重放。更新环境先读取当前 Config 再合并显式字段；影响后续 Session，不改变已创建的快照。

创建 Session 时可以一次性覆盖同样的字段：

```bash
arkcli agent session create --agent-id <agent-id> --environment-id <env-id> \
  --environment-overrides '{Config: {Type: cloud, TemplateId: browser, Spec: 2x, BuildScript: "echo prepare"}}' \
  --format json
```

覆盖值只进入新 Session；不要使用 `session upgrade` 修改 TemplateId/BuildScript/Spec。复杂脚本放入完整 JSON/YAML 文件的 `Config.BuildScript`，对象内的 `@path` 不会展开。`--build-script @file` 才会读取本地脚本。

### 如何判定成功

- Env 保存成功不代表镜像构建完成。保存会异步预热，失败不回滚资源；当前没有公开构建状态/日志查询命令，不编造 build wait/get。
- 预热依次安装 Packages、执行 BuildScript、再按标记规则执行 SetupScript；没有用户 Env 与资源挂载，脚本不能依赖这些输入。
- Session 冷启动注入 Env 后运行 Packages → BuildScript → SetupScript；有可用快照时可跳过前两项，SetupScript 仍按既有标记/hash 规则处理。失败可能发出 session.error 后继续初始化；“Session idle”不能证明脚本成功。
- 验证需检查 Session 的 Environment 快照、events 中的错误，并在沙箱执行最小检查（如 import 或版本查询）。不提供未实现的公网预览/屏幕 API，不把 browser 模板当成已经访问过网页。

## 创建 Session 时提交 InitEvents（火山）

适合“创建会话并立即执行任务”。可使用现有 Agent/Environment ID，也可使用下文的内联创建对象。

```bash
arkcli agent session create --agent-id <agent-id> --environment-id <env-id> \
  --title task-<timestamp> \
  --initial-events '[{"type":"user.message","content":[{"type":"text","text":"计算 17×23，简短回答。"}]}]' \
  --format json
```

`--initial-events` 接受 JSON/YAML 数组或 `@file`，事件必须使用 Open 的 snake_case。完整 `--file` 请求可用 `InitialEvents`（兼容 `initial_events`），其余 Session flags/overrides 原样使用，CLI 会映射到 Open 契约；显式 flag 覆盖文件相应字段。不会把事件正文中的键名/文字进行别名替换。

| 输入 | 行为 |
| --- | --- |
| 未提供 InitialEvents | 保留原 OpenTOP CreateSession 路径，不注入事件 |
| 显式 `[]` | Open 创建空会话，不自动发消息 |
| 非空数组 | 同一次 Open 创建请求提交初始事件，勿随后重复 send |
| `null` / 非数组 | 参数错误；不能表示“空事件” |

后端允许最多 50 条 `user.message`，或单条 `user.define_outcome`；不混用两类。message content 可使用 text/image/document/video 等后端支持块，文件引用先按 Files 流程准备，不在远端请求中塞本地文件路径。define_outcome 需要 description、rubric，可带 max_iterations；格式参考 [事件说明](events-chat.md)，不拼未支持的事件类型。

### 认证与结果

- 此路径是 `POST /api/v3/sessions`，需普通 Platform API Key。仅控制面 SSO 不足以调用数据面；先按主 Skill 的认证流程检查，禁止使用 Agent Plan/Coding Plan 路由。
- 支持显式 `--api-key`；只有显式 Key 时按产品/Region/环境选择 MA 标准地址；显式 `--base-url` 必须配显式 Key，不使用 BYOK 模型 BaseUrl。
- Open 返回原生 `id / status / agent / environment`，不要按 TOP 的 `Result.Id` 取值。退出码 0 仅表示会话与初始事件受理，不等待回复、不表示模型/工具执行成功。
- 用返回的 Session ID 查 `session get` 与 `events list/stream`；确认本次 user event 和后续终态，按 [只读恢复](events-chat.md#异步发送后的只读恢复)处理旧事件/分页，不重复发送初始消息。
- 请求不自动重试。超时或断连后先按标题、Agent、环境、创建时间查询 Session；无法确认时报告“结果未知”，不要盲目再创建。`--dry-run` 只验证离线请求，不检验额度、权限和模型可用性。

火山 `session create --agent @agent.json --environment @environment.json` 支持零资源创建。新建对象包含 `name`（Agent 还须 `model.id`），不带顶层 `id/type`；嵌套 `config.type` 正常保留。Agent 与 Environment 可分别新建、引用、覆盖；带 `id`（包括空/null）的对象始终按引用处理，不自动转成创建。内联新建与对应已有 ID、版本、override、checkpoint 恢复互斥。

只要包含内联新建，就使用一次 Open `POST /sessions`，没有初始事件时也如此；纯已有引用且未提供 InitialEvents 保留 TOP 路径。返回完整 snake_case Session 与 `created_resources`；从实际响应读取新资源 ID，不假设固定包装。生成资源是标准持久资源，删除 Session 不级联清理 Agent/Environment。预览零网络；真实创建无幂等保证，超时后先查回，禁止自动重发或自行清理资源。CLI 支持不代表所选生产环境已全量发布。

## Goal / Plan 控制与观测

仅对已确认的 Codex / DeepSeek Harness 会话开放，Loop 暂不开放。DSH `minimal` 或关闭对应 orchestration 能力的配置会被拒绝。

```bash
arkcli agent session goal set <session-id> --objective '完成任务并验证结果' --token-budget 100000
arkcli agent session goal set <dsh-session-id> --objective '完成任务并验证结果' --max-goal-rounds 10
arkcli agent session goal pause <session-id>
arkcli agent session goal resume <session-id>
arkcli agent session goal clear <session-id>
arkcli agent session goal get <session-id>
arkcli agent session goal wait <session-id> --timeout 300
arkcli agent session plan enter <session-id> --objective '先拟定实现方案'
arkcli agent session plan get <session-id>
arkcli agent session plan confirm <session-id> --plan-event-id <latest-event-id> --objective '按确认的方案实施'
arkcli agent session plan exit <session-id>
```

`token-budget` 仅 Codex，`max-goal-rounds` 仅 DSH，不互换、不静默丢弃。每次写入只发送一条标准 XML 转义的纯文本 `user.message`，不自动重发；写命令支持零网络 `--dry-run`。返回 `status=accepted, applied=unconfirmed`，需查看后续事件判断是否生效；运行时可能以文字拒绝并返回旧目标，HTTP 2xx 不能证明已设置目标。

`goal get` 按主线程 `update_goal` 的 use/result ID 配对，保留原结果、`raw_status`、证据事件和时间。结果只代表最近观测，缺少配对或运行时未提供结构化结果时为 `unknown`，不能推断没有目标；特别是 DSH 不应假定一定产生 Codex 的目标事件形状。显式 `goal:null` 才表示观测到没有目标。合成事件参与状态更新，不算真实模型工具调用。

`goal wait` 通过分页轮询事件跨 Turn 等待，按持久化时间重叠读取并去重，网络断开后保留游标与配对状态。不会因 idle 结束；complete/paused/blocked/预算限制或显式清除可结束等待。超时不暂停服务端目标，输出 `wait_status=timeout`；历史分页不完整则报错，不声称完成。

`plan get` 分别显示 mode、proposed_plan、checklist 及其证据；未知模式保持 unknown，不因读到清单就判定已确认。确认要求准确的最新方案事件 ID（Codex 为 proposed_plan 消息，DSH 为 plan-review 提问），后端仍会校验并发更新与过期方案。DSH `requires_action` 下可合法确认，不统一拒绝。`plan exit` 不带 objective 只切模式，带 objective 才开始实施；Fork 不继承 Goal/Plan 运行模式。


## Environment 出网黑名单、SandboxInstance 运行时与 TurnObservation

- **Environment 出网策略**：`agent env create/update` 支持 `--networking-type limited|unrestricted`、`--allowed-host` 与 `--denied-host`（`DeniedHosts` / `denied_hosts`）。`--denied-host` 仅允许用于 `unrestricted` 模式，`--allowed-host` 仅允许用于 `limited` 模式；`update` 会在合并现有 Environment Config 后再次校验互斥关系，切换模式时须显式清空原冲突列表。
- **SandboxInstance 创建扩展**：`agent sandbox-instance create` 支持 `--runtime loop|codex|dsh` 与 `--expiration-policy pause|delete`；火山构建另支持 `--template-id` 与 `--template-version`（与 `--environment-id` 互斥）。
- **Session 逻辑轮观测**：`agent session get <session-id> --include-turn-observation` 按需返回可降级的 `TurnObservation` 快照（`Status` 可为 `complete` / `not_found` / `unavailable`，`OpenTurns` 未知为 `null`，确认空闲为 `[]`）。
