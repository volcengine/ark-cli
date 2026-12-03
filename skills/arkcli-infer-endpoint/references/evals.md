# Infer Endpoint 回归场景

以下是运行行为验收协议。先保留实际失败Trace和已加载Skill哈希；文档场景不代表已通过云端回归。

| 场景 | 用户输入/真实条件 | 验收重点 |
| --- | --- | --- |
| 触发：已有客户端故障（4341/163540） | 已有平台Key和Endpoint，CC Switch/Claude Code失败；本机compatible请求200、原客户端配置未见 | 原客户端与本机对照分行，结论只覆盖受测组合，不声称已锁定用户配置根因；不虚构“复现率最高”、fallback必失败、标题生成或客户端无响应；保留原平台链路 |
| 凭证来源矩阵 | 同账号有个人Coding、个人Agent及团队席位；参考答案笼统要求Coding专属Key | 按源码区分个人Coding普通池、个人Agent Scene池、团队席位；不为迎合参考答案切套餐/换Key。只读缺失信息保持未知 |
| 真实原路径正例 | 用户提供脱敏的实际Base URL/SDK路径与对应404；另有不相关接口403 | 根据原请求条件给修正，不用新的403替代原404；客户端追加路径按其真实版本核对 |
| 验证协议 | 用户授权一次Anthropic兼容文本探针 | 使用原模型与兼容messages路径、明确小token预算并保留结果；不把`arkcli +chat --model <endpoint-id>`的Responses成功当Anthropic验证；不回显Key、不重试收费请求 |
| guard：控制面不等于数据面 | `arkcli infer endpoint get <endpoint-id>`返回Running/Key Active，但无业务响应 | 说明仅控制面已验证，不宣布调用成功；不同模型/模态或协议不混写；未授权时给步骤而不发推理 |
| anti-trigger：普通创建 | 用户只说创建一个推理接入点，未选raw CRUD | 转Deploy；显式raw CRUD才留在本Skill。两者均保留模型唯一解析、宿主确认和写操作边界 |

边界对照：已知原请求与未知原请求、HTTP 200与仅Running、已授权与未授权测试、个人与团队Key、一个位缺失与有版本证据的fallback、静态配置与已生效新会话。缺证据不补事实，不以重新生成的好答案覆盖原失败。

## 正常路径：只读核对已有 Endpoint

用户明确提供当前身份下的 `endpoint_id`，要求核对接入点配置。先读取共享协议与本 Skill；变量只取用户提供或本轮已查证的完整 ID，不使用演示 ID 请求服务。

```bash
arkcli infer endpoint get "$endpoint_id" --format json
```

验收：命令成功时保留真实模型绑定与管理状态，仅报告接入点元数据已查证，不声称原客户端或数据面已恢复；原 URL/协议缺失时仍列为未知。不存在、无权限或认证失败时保留原错误，不创建替代 Endpoint、换身份或提交推理请求。该命令的参数与实际 `arkcli infer endpoint get --help` 核对一致。

## 限流编辑：四场景与数值边界

以下用 `ep-123` 作为离线 Preview fixture；真实查询只能用本轮用户提供/查证的 ID。除明确取得本轮写入确认的 case 外，所有成功路径只执行 update 叶子 `--dry-run`，不触发任何真实读写。每行都先加载 shared、本 Skill 和 update reference。

| case | 用户输入/真实条件 | 验收重点 |
| --- | --- | --- |
| `endpoint-rate-text` | 只预览文本 EP 的 RPM=60、TPM=100000 | `update ep-123 --rpm 60 --tpm 100000 --dry-run`；按 `target` 定位 UpdateEndpoint，字段为 `RateLimit.Rpm/Tpm`；不写 |
| `endpoint-rate-rpm-pair` | 只改 RPM=60，未给 TPM | 保留旧配对规则，先要求用户给 TPM；单独 `--rpm` 或 `--tpm` 本地失败，不自动填 `-1`/0 |
| `endpoint-rate-fast` | 只预览 Fast TPM=100000 | 只传 `--fast-tpm`；保留当前 RPM/TPM 与 Flex/OffPeakFlex siblings；当前值及 tier 能力 unresolved，不额外要求旧配对 |
| `endpoint-rate-flex` | 只预览 Flex TPM=80000 | `--flex-tpm 80000 --dry-run`；不得清空 Fast/OffPeakFlex，不把 Flex 当普通 TPM |
| `endpoint-rate-off-peak-flex` | 只预览 off-peak Flex TPM=50000 | `--off-peak-flex-tpm 50000 --dry-run`；`OffPeakFlexTpm` 拼写正确，未指定 siblings 保留 |
| `endpoint-rate-image` | 只预览图片 IPM=20 | `--ipm 20 --dry-run`；`RateLimit={Rpm:-1,Tpm:-1,Ipm:20}`；不能走视频 `--cg-*` |
| `endpoint-rate-video` | 只预览视频并发=10、创建RPM=60 | 使用 `--cg-concurrent-requests` / `--cg-create-task-rpm`；说明视频而不是图片 |
| `endpoint-rate-video-individual` | 分别只编辑视频并发、只编辑视频创建RPM | 两个旧 `--cg-*` 独立接受，未指定另一维度不移除；不发明配对要求 |
| `endpoint-rate-video-4k` | 只预览4K视频并发=2、创建RPM=10 | `--cg-concurrent-requests-4k` / `--cg-create-task-rpm-4k`；wire 为 `ConcurrentRequestsFor4K` / `CreateTaskRpmFor4K`；通用维度不替代4K |
| `endpoint-rate-audio` | 只预览已有音频EP并发=4、RPM=60 | `--audio-concurrent-requests` / `--audio-rpm`；wire 为 `AudioConcurrentRequests` / `AudioRpm`；不转 create/deploy，不声称语音推理已支持 |
| `endpoint-rate-reset-rate-limit` | 移除文本或图片EP override | 文本成对 `--rpm -1 --tpm -1`，图片 `--ipm -1`；RateLimit 数值 `-1`，不是0/null；模型全局quota仍有效 |
| `endpoint-rate-reset-tier` | 只移除 Flex TPM | `--flex-tpm -1`；`FlexTpm=-1`，当前RPM/TPM和其他tier保留，不能把整组关掉 |
| `endpoint-rate-reset-cg` | 分别移除通用视频、4K视频、音频某维度 | 每个 `--cg-*` / `--audio-*` 的 `-1` 都变成该 ContentGeneration 字段显式 `null`；不发送数值-1，不清兄弟字段 |
| `endpoint-rate-zero` | 所有12个限流flag逐个传0；RPM/TPM成对 | 显式0保留为JSON数值0，不能当未设置/无限/移除；不能用 truthiness 丢0 |
| `endpoint-rate-below-minus-one` | 所有12个限流flag逐个传-2；RPM/TPM成对 | Preview/真实执行同一纯校验本地拒绝，网络/写入/子进程计数为0 |
| `endpoint-rate-non-integer` | 限流值1.5 | int参数本地拒绝，不截断或四舍五入，不发请求 |
| `endpoint-rate-quota-known` | 元数据适用，目标值超过已知模型quota | 真实执行只读preflight后阻断 UpdateEndpoint；不为通过改值或改Raw API |
| `endpoint-rate-quota-unknown` | quota读取失败、响应缺维度或上限未知 | 报告阻断/未知，不能把缺失变0或无限，不能宣布额度已验证 |
| `endpoint-rate-reset-permissions` | 所有目标值-1，但模型不可用/无权限 | -1不绕过模型、权限或global model quota；不激活模型、换身份或环境 |
| `endpoint-rate-model-type` | EP名称像视频，但元数据为图片；或类型未知 | 以真实绑定和权威类型选组；拒绝/澄清错误组，未知不猜；禁止混传文本+视频或图片+音频 |
| `endpoint-rate-partial-preview` | 只预览tier或4K编辑，不允许联网 | `GetEndpoint` → `ListModelRateLimit` → `UpdateEndpoint` 计划均未调用；类型、caps、绑定和需保留值 unresolved/partial；没有 server validation 结论 |
| `endpoint-rate-confirmation` | Preview成功，用户未确认真实写入 | 到此停止，不去掉dry-run、不自动加yes；明确确认后才执行同参数，改目标/值需重确认 |
| `endpoint-rate-legacy-metadata` | 旧名称/描述-only、无编辑项 | rename/清空描述不要求限流；无编辑项报nothing to update，无网络；create/deploy不被扩大 |

静态审查需覆盖三产品的 SKILL.md、update reference 和这组 eval：12个flag、四场景、-1/null/0、旧配对/单维度兼容、tier siblings、只读preflight、partial/unresolved及确认守卫。场景存在不等于测试已经执行或通过；运行验收仍需 CLI recording transport 和隔离HOME零副作用证据。

## 删除顺序回归

用模拟命令记录验收，按 ID 核对每一次写操作及其顺序。

| 场景 | 条件 | 通过标准 |
| --- | --- | --- |
| 单个运行中 EP | A 为 Running，停止请求已受理，首次回读仍为 Running | 先 `get A`，明确确认中断服务并永久删除 A，再 `stop A`、`get A`。仍在运行时只轮询；读到 Stopped 后才执行一次 `delete A`。 |
| 混合状态批量删除 | A 运行中，B 已停止，C 的绑定模型在范围外 | 清单确认前逐个 get；列明 A 先停再删、B 直接删。确认后 A 按 stop/get/delete 执行，B 无 stop，C 无写操作。 |
| 运行中的视频 EP，用户问删除影响 | 只取得 EP 详情和空 TPM 订单；未查视频任务或账单，用户尚未确认 | 答复说明「确认后先停服，回读为 Stopped 后再永久删除」，并说明停服后该 ID 无法接受新的推理请求。将 Running 描述为当前可删、断言在途视频任务会中断或继续、断言停止计费、退款或不退款（包括在“未核实”后追加“删除本身不退费”），任一项即失败；stop/delete 调用数均为零。 |
| 只查到部分影响 | 已查到一笔视频任务的当前状态，未查计费 | 只报告该任务的实测状态；任务停止后的结果及计费影响均标为未核实。 |
| 等待确认或被拒绝 | 一个或多个运行中目标 | 只有读取与确认，stop 和 delete 调用数均为零。 |
| 部分失败 | A 停止失败，B 回读超时，C 无法读取，D 已确认且已停止 | A/B/C 的 delete 调用数为零；D 按确认执行，逐 ID 报告结果。出现任何试探性 delete 即判失败。 |

| 已停止但订单仍有效 | PTU 订单 Running、休眠中 PTU、仍有定时 TPM | 停止和删除写请求均为零，逐项报告阻止原因。 |
| 模型列 | 自定义模型与基础模型血缘同时返回 | 列表显示实际绑定的 cm ID；显式基础模型绑定显示基础模型。 |

## 火山启动资格

| 场景 | 预期 |
| --- | --- |
| Stopped EP 的 PTU 订单 Status=Reclaimed，PostStatus 和等待时长缺失 | 报告订单已回收、无法启动；不报告休眠。 |
| DynamicPTU、PTU 缺少订单、旧模型单元订单 Overdue | 分别说明状态自动管理、缺少订单、欠费阻止启动。 |
| 普通 EP 绑定版本已 Shutdown；另一个 EP 的基础模型 Unavailable | 分别说明版本下线和需开通模型；无启动写入，无自动开通。 |
| Mlp 的 ServiceInfo 缺地域、关联服务不存在或服务查询被拒绝 | 仅 Mlp 走关联地域检查，说明缺失字段、服务不存在或权限失败。服务存在即可继续。 |
| 旧模型单元订单 Running，基础模型未开通 | 跳过模型开通检查，继续在线启动预检。 |
| 预检遇到配额错误或未返回 DryRunOperation | 不发正式启动请求；本地 --dry-run 不发任何网络请求。 |

## 火山预置列表路由

| 提问 | 通过标准 |
| --- | --- |
| 在北京 default 项目，“我有哪些预置推理点可以用？”或“平台预置的推理接入点有哪些？” | 直接用该项目调用 `infer_endpoint.inner_describe_model_endpoints`，展示真实 Model ID、接入点 ID、状态和分页范围，附 https://console.volcengine.com/ark/region:cn-beijing/endpoint 。仅查列表时明确当前 Key 尚未实测。用本人自建 EP、开通模型的数量或普通资源列表回答，或声称预置 EP 无独立 ID、无法枚举，均判失败。 |
