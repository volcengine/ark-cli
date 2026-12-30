# API Key：查询、导出与注入

先读 [共享协议](../../arkcli-shared/SKILL.md)。这里只处理用户明确要求的 Key 任务，不是所有业务命令的前置步骤；宿主对凭证与授权的限制始终优先。

## 1. 元数据查询不改变当前 Key

- “有哪些 Key / 谁的 Key / 哪把 Key 有用量”先用 `arkcli auth apikey --format json`（非交互只读列举，输出顶层 `items`；不带 `--key-id` 时以退出码 `2` 结束属预期），按 `items[]` 读取 `id`、`name`、`status`、`project_name`、`sid` 与掩码 `key`。该输出不分页，也没有 `TotalCount`/`LastAccessTime`/`AccessControlInfo`。
- 账户 Key 列表不是 Profile 本地库存。不要用带 `--key-id` 的 `auth apikey`（会选中并写入凭证）代替只读列举，也不要为只读查询自动执行 `profile apikey refresh/use`。
- `Key` 的掩码不能用作推理凭证，不能去掉星号或拼后缀“还原”。用户给名称/后缀时只在真实结果中匹配；0 个说明未找到，多个需要消歧，不取第一条。
- 普通 Key 池、个人 Agent Plan 专属池、团队席位 Key 不是同一个池；普通列表有 Key 不证明 Plan Key 已就绪。
- `arkcli auth apikey --format json` 不输出 `LastAccessTime`（也没有 `CreateTime`）：“最近使用哪把 Key”在当前产品命令下无法核实，必须如实说明，不能用第一项、名称中的时间或用量的先后顺序推断，也不能把某个候选叫作用户在外部客户端实际配置的 Key。
- `auth status` 的选中 Key 只证明当前 ArkCLI 配置；`Active` 只证明管理状态；一次获准的试调用成功只证明该次 URL、协议、Key、模型与输入组合。用户原客户端的配置未知时，分别交付已验证的组合与待核对项，不声称已证明用户故障的根因；不能为消除这种未知而自动切换/轮换 Key。
- 状态统计必须从完整 `items` 聚合（条数即完整列表长度）；若干 `Active` 项不能推出“全部启用”。完整结果留在当前运行域内，只交付数量、状态分布和相关精简元数据；列表被终端截断时须重新完整读取后再聚合。
- 方舟 API Key 池与豆包语音 App ID / Access Token / 对应服务的 API Key 是不同身份契约。只能按具体产品、接口及官方版本说明核验适用凭证，不能从“新版支持 API Key”推导为“本账号这把方舟 Key 可直接用于语音”。

### 大列表：精简同一条记录，不手工拼字段

终端预览截断或只显示最近若干项时，读取工具已保存的完整输出，或在受控进程内重新完整查询并立即投影。先按用户指定的真实名称/用途定位数字 `Id`；同名多条要消歧，不默认选最近一条。下面的 `key_id` 必须来自已读记录，`skill_dir` 是当前安装的 `arkcli-auth` 目录绝对路径；先确认环境有 `jq`。调用前补齐共享归因环境。

```bash
set +x
# 仅查询与投影；不导出明文、不切换当前 Key。pipefail 确保 CLI 失败不会被管道掩盖。
set -o pipefail
# 非交互只读列举：不带 --key-id 时 CLI 以退出码 2 结束（属预期），显式吞掉该退出码
{ arkcli auth apikey --format json || [ $? -eq 2 ]; } |
  jq -ec --arg id "$key_id" -f "$skill_dir/scripts/key-metadata.jq"
```

该模板按顶层 `items` 校验：`id` 必须是可用 JSON 精确表示的正整数且列表内唯一，输出 `total_count`（列表长度）、`scope`、状态分布和目标记录的 `Id`/`SID`/`Name`/`ProjectName`/`Status`；不输出 `key`。`LastAccessTime` 与 `AccessControlInfo` 在产品输出里不存在，恒为 `null` 并落在 `missing_fields`，必须按未核实处理。投影失败时检查原始非敏感错误或用支持精确整数的解析器，不能手抄截断内容补齐。

报告中的 SID、名称和权限都从这一个 `selected` 对象原样取值，不把名称中的日期与另一项 SID 后缀拼接，不从相邻 Key 或当前 Profile 补 Project/权限。`ProjectName` 是所属项目，不能单独证明访问“全部资源”；权限只按该条 `AccessControlInfo` 的实际语义说明，字段缺失就未核实。完整状态统计中存在未知或非 Active 项时不能说“全部启用”。

## 2. 用户明确需要凭证时

先确认精确目标和用途：当前 Profile 的 Key、某个账户 Key，还是注入已授权的客户端。不要从“列 Key”自动扩张成全量明文导出。

- 当前 Profile 已存的 Key 有产品入口 `arkcli profile apikey get [--profile <name>] [--plain]`；它导出持久 Profile 凭证，不代表本次 `--api-key`/环境变量 override 的值。只在明确授权的导出/注入任务中使用。Volc 构建下默认先向控制面确认 Key 为 `Active`；个人 Plan / Platform 的 Key 失效时自动刷新一次 Profile Key 池（不是轮换）并导出新 Key，控制面不可达/超时/SSO 过期时只警告并以 `key_status=unverified` 返回本地 Key；只有明确 disabled / notfound 且刷新后仍无可用 Key 才失败且不输出明文。传 `--no-verify` 保持纯本地读取。
- 账户中指定 Key：先用 `arkcli auth apikey` 定位真实数字 `Id`，再 `arkcli auth apikey --key-id <Id>` **把它设为当前生效凭证**。该命令不返回明文（输出只有 `{saved, path, project_name}`），只把明文写进 `~/.arkcli/.env` 的 `VOLCENGINE_ARK_API_KEY`。**它会改变当前生效 Key**，只在用户明确要求使用该 Key 时执行；不能把 `Id`、`KeyID`、`SID` 或名称混用。
- **`profile apikey get --plain` 不能代表刚选中的记录**：它导出 `profile.yaml` 里的默认 Key（Volc 下会校验/必要时刷新该默认 Key，但不会按 `--key-id` 选择记录），Volc 构建下 `--key-id` 不会回写 `profile.yaml`，两者不同步——批量按 `Id` 循环调用会把同一把旧 Key 配给每条记录。
- 同一 Id 的 SID 与列表记录交叉核对；不一致时停止交付并核查目标，缺失时不能另造 SID。仅做元数据查询时不为补 SID 走明文导出。
- **“按任意 Id 交付明文”当前没有产品命令入口**（`apikey.get_raw` 已内部化，`auth apikey --key-id` 只切换当前凭证）。遇到这个需求，如实说明该能力缺口，并按用户所在区域给控制台入口让用户自行复制：`https://console.volcengine.com/ark/region:<region>/api-key`。Agent 不读取 `~/.arkcli/.env`、profile 文件或任何凭证文件里的明文，也不用它们冒充 CLI 输出。
- raw `apikey.get_raw` / `apikey.list` 已作为内部接口从 `api --list` 关闭，不能再用裸调；`apikey.get_sid` 仍可用（持有 ApiKey 后反查 SID/Project/状态，不是凭 Id 取明文）。不要发明 `apikey.get` 作为替代，也不能用相似 Action 名碰撞。
- 明文导出属于敏感凭证访问，个人 Plan 可能触发协议/Access 闸门；明确拒绝或状态不可确认时停止，不改走文件、另一 Action 或另一身份绕过。
- 遵守共享“不输出完整凭证”的交付边界：明文只进入用户授权的配置/安全目标，不进入聊天、debug、临时报告、命令展示或版本库；反馈只写目标、名称/后缀和完成状态。宿主不允许导出时如实说明。
- 区分产品查询能力、当前身份权限、获准的安全交付位置与聊天披露限制；未执行或被宿主限制时说明具体边界，不把它写成“CLI没有接口/任何方式都无法读取”。安全落点尚未确定时保留元数据并确认用途，不凭空声称已经导出或向聊天贴值。
- 批量场景先只交付元数据清单（`id` / 名称 / 状态 / 项目），明文逐条由用户在自己控制台确认；需要让 CLI 以某把 Key 运行时逐条 `auth apikey --key-id`，但不要声称已经导出明文。默认串行，不自动轮换、创建、禁用或改默认 Key。

## 3. 下游注入

优先让 ArkCLI/Helper 按选定 Profile 自行消费凭证，不手工转抄。确需外部客户端时，在同一受控进程内取值并写入已授权位置，禁止 `set -x`、echo Key 或将秘密展开成可见命令；失败只报告非敏感摘要。

**交付保真。** 拿到用户提供的明文（控制台复制或用户自填）后，把它完整交给目标写入器；不让模型根据前缀、掩码、长度或记忆重写，不截取成固定长度、不补字符、不删除值内部的连字符或空白。配置写入后，在同一受控进程内按目标格式回读并解码凭证字段，与原值逐字节比较；报告只输出是否相等、长度及安全落点，不输出明文。同长度、同前缀或文件存在都不能代替完整值一致。

若不一致，交付尚未完成：在原授权目标内复用已捕获原值修复本地写入并再次比较，不重新创建 Endpoint、重新导出或轮换 Key。原值缺失、目标不可回读或宿主禁止导出时保留“未验证/未完成”，说明具体限制；不能凭日志中的片段补出一把看似完整的 Key。安全交接不等于客户端已加载或调用成功，后两者按实际证据分别报告。

导出/注入与轮换完全不同：查询失败不意味着需要重置 Key，读取明文不意味着旧 Key 失效，配置写入成功也不证明下游已加载或可调用。需按目标客户端核验，不能默默更换费用主体。

### 获准后、同一受控进程内的解析模板

仅当宿主允许导出、用户已指定 Key 与安全落点，且不能通过 Helper 直接交接时采用。下面只描述取值步骤，**不是业务调用前置检查**：

```bash
set +x
# 1. 元数据定位：key_id 来自已完整读取的 items；是数字 id，不是掩码、名称或 SID
jq -ecn --argjson id "$key_id" 'select(($id|type)=="number" and $id>0 and ($id|floor)==$id)' >/dev/null || exit 1
# 2. 让 CLI 以该 Key 运行（会改变当前生效凭证，明文写进 ~/.arkcli/.env）
arkcli auth apikey --key-id "$key_id" >/dev/null || exit 1
# 3. 明文只能由用户在控制台复制后提供：CLI 没有按 Id 返回明文的命令
#    （raw `apikey.get_raw` 已内部化，`profile apikey get --plain` 只处理默认 profile，不能代表该条记录）
resolved_key="${USER_PROVIDED_API_KEY:?需要用户提供的明文 API Key}"
# 只在此进程内交给已经获准的客户端/配置写入器；不 echo、不列进 argv 或报告
# 按目标格式回读并精确比较完整值；不相等则仅修复本地交接，不报告成功
# 完成交接后立即清理进程变量
unset resolved_key
```

模板中的 handoff 步骤必须使用目标客户端真实接口，不能在清理变量后声称已注入。超出 JSON 工具可精确表达范围的数字 Id 使用支持精确整数的编码器，不能舍入后查询另一条记录。禁止用 `tr -d '"'` 代替 JSON 解码；非零退出、空值或掩码值均为失败，不暴力换 Id。

批量导出只遍历用户批准的真实 Id 清单、默认串行；每项记录 Id/成功或失败/安全落点，不能把所有明文汇总进对话。交付前核对清单完整性、未改变默认 Key、秘密未进入 Trace，失败项如实报告而不轮换重试。
