---
name: arkcli-auth
version: 1.3.0
description: "arkcli 认证管理：交互式登录、Volc SSO 登录、查看状态、退出登录、生成 ARK API Key (apikey)、以及云开发机/CI 用 `arkcli init-volc` 从 VOLC_INIT_* 环境变量无交互引导 platform profile。0.1.16 起 SSO 登录走 Gate 1+2 自动绑定 Profile 切面 (type/region/project/owner_trn)；AK/SK login 通道暂关。当用户需要初始化凭证、排查鉴权问题、切换认证方式、生成或重选 ARK API Key、或在已注入凭证的环境无交互引导时使用。反触发：用户问 TTS/ASR/语音模型能力、接入或调用时，不要引导 `auth apikey`，转 models search 做发现；火山 Agent Plan 个人版/企业版 TTS 使用 arkcli-gen 的 +gen --modality audio，原生 ASR 使用 arkcli-understand 的 WS 入口。"
metadata:
  requires:
    bins: ["arkcli"]
  cliHelp: "arkcli auth --help"
---

# arkcli auth

**CRITICAL — 开始前 MUST 先用 Read 工具读取 [`../arkcli-shared/SKILL.md`](../arkcli-shared/SKILL.md)，其中包含认证闸门、配置排查与共享安全规则**
**CRITICAL — 用户目标是其他业务命令时，必须先判断是不是被认证阻塞，再决定是否进入本 skill。**
**CRITICAL — `auth` 是身份/TTY 工作流，全域不注册 `--dry-run`；不要生成该 flag。**
**CRITICAL — Key 列表、当前 Profile 选中 Key、最近有调用的 Key 是三个不同事实。声称“最近使用”前，须完整分页并按真实 `LastAccessTime` 解析时区后取最大值；列表第一条、名称中的日期、`CreateTime` 或 `Active` 状态都不能代替最近调用证据。查询/聚合与披露边界见 [API Key 查询与交付](references/api-key-query.md)。**

**⚠️ 0.1.16 变化总览（必读）**：
1. SSO 登录引入 **Gate 1+2**：浏览器流后比对 SSO trn 与 `is_default profile.OwnerTrn`，4-case 分别走 `BuildFirstProfile` (新建) / `GUIDE_SKIP` (复用) / 提示切 default / 提示新建。详见 `docs/runtime/volc-sso.md`。
2. **AK/SK 登录通道暂关**：`auth login --access-key / --secret-key` 已注释；火山默认 `arkcli auth login`（auto 优先 broker，特定可用性错误才回退原生 SSO）。`arkcli auth login --no-browser` 保留 auto 顺序；`volc-sso` 仅供用户明确指定原生 SSO 或诊断。
3. **auth status / auth whoami 输出新增 profile 切面字段**：`active_profile.{name,type,region,project,owner_trn}` 和 `profiles_summary[...]`；顶层 `auth_method/logged_in/volc_sso/ark_api_key` 等老字段全部保留（向后兼容）。
4. **Profile 管理迁移到 `arkcli profile`**：`config init/list/show/switch/delete` 已 deprecated，详见 [`../arkcli-config/SKILL.md`](../arkcli-config/SKILL.md)。
5. **0.1.17 首登动态选 project**：`BuildFirstProfile` 的 project 步骤改为经 IAM `ListProjects` 拉当前身份名下真实 active project 列表交互选（拉取失败/无权限回退兜底 `default`，不阻断登录）。登录后想换 project 不必重登：`arkcli profile project [<name>]`（拉同一列表重选，把 platform profile 重派生到新 project，个人版 plan profile 保留），详见 [`../arkcli-profile/SKILL.md`](../arkcli-profile/SKILL.md)。
6. **1.0.4 起 `arkcli auth login` 交互式浏览器 SSO 分支支持借用本机 volcengine-cli 登录态**：检测到 `ve >= 1.0.45` 且已 `ve login` 时,直接接管 STS 落一份 arkcli identity (`identity_store/<key>/metadata.json.source="ve"`, 不写 IDToken/refresh_token/ClientID; STS 由 volcengine-go-sdk 内部持 refresh_token 自动 refresh)。用户视角: 少一次浏览器授权; agent 视角: `auth_method` 变成 `"sts"` 而非 `"sso"`, 但 `logged_in=true`。检测失败 / ve 未登录 → 自动降级 arkcli 原生 SSO OAuth 流。详见 [`references/arkcli-auth-login.md`](references/arkcli-auth-login.md) 的"volcengine-cli 登录态借用"节。

## 适用场景

- 第一次登录 `arkcli`
- 切换到 Volc SSO
<!-- AK/SK 通道在 0.1.16 暂关 (见上方说明); 恢复后取消下条注释 -->
<!-- - 使用 AK/SK 做非交互登录 -->
- 登录后重新获取或切换 ARK API Key
- 查看当前凭证状态
- **回答"我是谁 / 我的 IAM ID 是多少 / 我属于哪个账号"——用 `arkcli auth whoami`**
- 清理本地登录状态
- 其他业务 skill 因未登录、凭证过期、身份不匹配而被阻塞
- **云开发机 / CI 已注入 `VOLC_INIT_*` 凭证，无交互引导** —— 用 `arkcli init-volc`（不是 SSO）

## 无交互引导（init-volc）

云开发机 / CI 等**已经把火山凭证注入成 `VOLC_INIT_*` 环境变量**的场景，用 `arkcli init-volc` 一条命令、零交互地落一个火山 platform profile 并设为 default，让后续 arkcli / OpenCode 调用开箱即用（数据面用 API Key，控制面用 STS）。

- 触发词："云开发机引导 / 无交互初始化 / 已注入 VOLC_INIT 怎么让 arkcli ready / CI 里跳过 SSO"
- 跟 `auth login` 的区别：`init-volc` **不登录、不交互、不联网**，纯消费环境变量；本地终端用户首次引导仍走 `auth login`（SSO）
- 详细环境变量契约、落地行为、输出见 [`references/arkcli-auth-init-volc.md`](references/arkcli-auth-init-volc.md)

## Agent 快速执行顺序

**待授权优先于重新登录。** 本轮或用户提供的上一轮状态为 `stage=authorize_pending`、用户尚未完成授权且没有 code 时，等待用户；不要重新执行任何 `auth login`、`config init` 或原业务命令。可只读检查一次 `auth status`：若已有所需的有效凭据则恢复原任务；`logged_in=false` 只说明尚未登录，不表示 pending 过期或丢失，仍须等待。仅收到 CLI 明确的会话过期/不存在错误或用户明确要求重启登录，才重开 Phase 1。

1. 业务命令开始前如果不确定认证状态，先执行 `arkcli auth status`
2. 需要识别当前用户身份（"我创建的 / 我的 xxx" 语义）时，用 `arkcli auth whoami`，不要去 `~/.arkcli/.env` 里手动解 JWT
3. **未登录或凭证失效时，火山方舟场景默认执行 `arkcli auth login`**（auto 优先 broker；不要把 `volc-sso` 当成默认恢复命令）。`volc-sso` 仅在用户明确要求原生 SSO 或诊断时使用。
   - 执行前用一句话告知用户："检测到未登录，我现在启动登录，请按 CLI 提示完成授权"
   - Bash 调用必须设 `timeout=600000`（10 分钟）
   - 启动失败（浏览器没装、`open` 失败、端口被占用、超时等）→ 不原地重试，给用户脱敏错误；无浏览器时优先按下面的 `--no-browser` 入口恢复
   - 命令成功后立即回到用户原始任务，不要停在 auth 结果
4. **agent / 沙箱 / CI 无浏览器登录仍从 `arkcli auth login --no-browser` 进入**（默认 auto 优先 broker，不要误当成强制原生 SSO）：broker 会打印 pairing URL 并 polling；仅实际回退原生 SSO 时按下面的两段式处理，不能预设让用户粘贴授权码：
   - **原生 SSO Phase 1（仅实际回退时）**：CLI 打印授权 URL 并以 JSON 输出 `{"stage":"authorize_pending","authorize_url":"...","next_command":"..."}` 后**立即退出**（不傻等）。把 `authorize_url` 原样转发给用户，请他在**任意设备**浏览器完成 SSO，复制页面显示的 **base64 授权码**回来。
   - **原生 SSO Phase 2**：仅 Phase 1 实际返回 `authorize_pending` 且用户完成授权后，拿到授权码再跑 `arkcli auth login --no-browser --code <授权码>` 完成登录（读 Phase 1 落盘的 PKCE/state 换 token）。`--code` **必须连 `--no-browser`**（单独写会报 `--code 仅在 --no-browser 模式下有效`）。
   - **两段必须同一运行环境**：Phase 1 落盘 `~/.arkcli/.sso-pending.json`、Phase 2 读它接力，**两条命令须共享同一 `HOME` / 同一持久化卷**（同一容器 / 开发机）；跨容器或跨 HOME 派发会让 Phase 2 报「没有待完成的…会话」。期间不要动 `~/.arkcli/`。
   - **flag 位置**：`--no-browser` / `--code` 注册在 `auth login`，并由 `volc-sso` 继承；两种入口都支持。Agent 示例统一用 `arkcli auth login --no-browser`，Phase 2 同时带 `--no-browser --code`。
   - **原生 SSO 两段式出错恢复**：`会话过期(TTL 10min)` / `没有待完成的会话` → **重跑 Phase 1**（确保同一 HOME）；`base64 解码失败` / `state 不匹配(CSRF)` / token 交换瞬时失败 → pending 仍在盘，**TTL 内纠正后直接重试 Phase 2**（贴对当前 authorize_url 的码，必要时从同一 URL 重新授权拿新码），**不必**重跑 Phase 1。
   - 真人终端（TTY）下 `arkcli auth login --no-browser` 仍是一条命令交互式（打印 URL 后当场粘贴），行为不变。
5. 用户明确要求挑选登录方式时，因 stdin 交互 agent 无法替用户选，让用户自己跑 `arkcli auth login`
6. 只有在用户明确要求清理本地凭证时，才执行 `arkcli auth logout`

## 核心规则

- `auth status` 是默认入口；不要上来就 `login`
- 登录成功后，应回到用户原始目标继续执行，而不是停在 auth 结果本身
- `auth logout` 是破坏性操作，必须由用户明确提出
- `auth status` 会对敏感字段做掩码，可直接用于排障，并会展示当前生效的 `project_name`
- `auth login` 成功后会输出 `auth_method`；凭证存储位置是实现细节，不再回显路径
- 默认登录（`arkcli auth login`，broker 优先，必要时回退原生 SSO）与 `auth apikey` 都会在选中 API Key 之后写入凭证存储；0.1.16 final clean-slate 模型: 整 arkcli 同一时间只 active 一个 identity, 新 SSO 跟旧 sub 不一致时清空所有 profile (含跨 tenant) 重建
- **API Key 必须按 profile 类型分池理解**：`platform` / `coding-plan` 个人版使用普通 API Key；`agent-plan` 个人版使用 `Scene=RealAgentPlanPersonal` 的专属 Key；`agent-plan-team` / `coding-plan-team` 使用 `GetSeatInfo` 返回的席位 Key。普通池里“有 Key”不能证明 Agent Plan/团队版 Key 可用。
- TTY 首登发现普通池为空时会先询问是否创建；确认后只调用一次 `CreateApiKey`，再最多读 3 次状态。Agent Plan 专属记录存在但非 Active 时会询问是否轮转；确认后也只轮转一次、最多读 3 次状态。非 TTY、用户拒绝或无专属记录时绝不写。
- TTY 首登中，如果用户选择的 profile 类型在 API Key 获取阶段报错（例如 Agent Plan 轮转后检查 3 次仍为 `Restricted`），CLI 会保留已选 region/project、从本轮候选中移除该失败类型，并重新让用户选择其他消费场景。失败类型不会再次 silent backfill，避免重复获取或二次轮转；这属于 profile 级重选，绝不会拿普通/Coding Plan Key 冒充 Agent Plan 专属 Key。
- **v3 ve handoff 分支** (1.0.4 起, 仅火山 SSO 交互式登录): 检测到本机装有 `volcengine-cli >= 1.0.45` 且已 `ve login` 时, `arkcli auth login` 会先尝试借用其登录态直接落 arkcli identity (省一次浏览器授权)。落盘差异见 [`references/arkcli-auth-login.md`](references/arkcli-auth-login.md): 不落 `token.json` (IDToken/refresh_token/ClientID 由 ve SDK 管), 但落 `sts.json` + `metadata.json.source="ve"`; `auth whoami` 显示 `auth_method="sts"` 而非 `"sso"`, 是合法登录态。检测失败 / ve 未登录 → 自动降级 arkcli 原生 SSO OAuth。
- `arkcli auth apikey` 只列举并选择**普通 API Key 池**，写入 identity/.env 兼容凭证；TTY 有匹配的 Platform Profile 时同时更新其默认 Key，输出目标 profile 和脱敏 new_default；它不读取或修复 Agent Plan 专属 Key、也不读取团队席位 Key。当前是 Plan profile 时优先使用 `profile apikey refresh` 或对应 Plan 的轮转/席位流程，不能把 `auth apikey` 的 `saved=true` 解读为 Plan Key 已恢复。它也不能让广场语音模型获得 `+chat` / `+gen` / `+deploy` / `+code-example` / `usage` / `pricing` 能力。
- `arkcli auth apikey create` 创建、验证并保存一把**普通 API Key**到当前 identity/.env 兼容凭证；TTY 必须确认，非交互环境收到 `requires_confirmation` 后必须走共享 Skill 的宿主确认流程；只发一次 `CreateApiKey`，随后最多做 3 次只读状态检查，成功输出不包含明文 Key。它同样不能创建或修复 Agent Plan 专属 Key、团队席位 Key；已有 Profile 要切换默认 Key 时仍用 `profile apikey refresh/use`。
- 火山 Agent Plan 个人版/企业版 TTS 使用 `arkcli-gen` 的 `+gen --modality audio`；个人版使用专属 Key，企业版使用席位 Key，不能用 `auth apikey` 的普通 Key 替代。原生 ASR 同样使用已绑定的 Agent Plan Key，走 `+understand asr/asr-align --audio-protocol ws-bidirectional|ws-unidirectional`。其他未实现语音能力只说明边界。
- **只查不切的 list API Key**(只想看 account 下有哪些 key,不想切换当前 key): 跑 `arkcli auth apikey --format json`(非交互只读列举,不带 `--key-id` 时以退出码 `2` 结束属预期),**不要**跑不带 `--format` 的交互式 `auth apikey` — 后者是交互式选择并写入凭证存储,会改变当前生效 key
- **当前已选 key 的元信息**(name / suffix / project / 状态): 看 `auth status` 输出里的 `ark_api_key` 字段,不需要再调远端

## 与其他 skill 的串联

查询 Key 列表、辨别掩码与明文、向下游注入凭证前，先读 [API Key 查询与交付](references/api-key-query.md)。保留“查元数据 → 定位真实 ID → 必要时授权导出”的业务流程；不要默认回显全部明文。

- `arkcli-models`、`arkcli-chat`、`arkcli-gen`、`arkcli-deploy`、`arkcli-usage` 被鉴权错误阻塞时，先回到这里
- 如果用户其实是在排查 profile / base-url / region 覆盖问题，应转 [`../arkcli-config/SKILL.md`](../arkcli-config/SKILL.md)

## 自然语言触发词 + 跨技能指引表

| 用户怎么说 | 走哪个命令/skill |
|---|---|
| "我是谁/我的身份/当前用户/哪个账号/我自己的 IAM 用户 ID" | `arkcli auth whoami` |
| "查同事 zhangsan 的 IAM 用户 ID/查别人的 IAM 用户 ID" | **转 `arkcli-profile`**（查看当前 profile 并列出可用 API Key）+ 提示用户使用 `arkcli iam` 命令（如有） |
| "API Key 泄露/废弃旧 Key/换新 Key/rotate/轮换 API Key" | **转 `arkcli-plans`**：`plans personal rotate-apikey` 或 `plans team rotate-apikey` |
| "命令突然报 key 失效/401/InvalidApiKey 但我没换过 key"（疑似后端轮换） | **转 `arkcli-profile`**：先 `arkcli profile apikey refresh` 同步后端 key 再重试（**遇失败才触发的反应式自愈，非预防性**）；refresh 救不了再看 [`references/auth-modes.md`](references/auth-modes.md) |
| "看账号有哪些 Key/Key 列表/只查不切" | `arkcli auth apikey`（非交互模式），只读查看 Active Key 元数据，不改变当前 Key |
| "看当前 Profile 的 Key 库存" | **转 `arkcli-profile`**：说明同步影响后用 `profile apikey list` |
| "切换默认 Key/用另一个 Key" | **转 `arkcli-profile`**：`arkcli profile apikey use <key>` |
| "创建一把普通 API Key" | `arkcli auth apikey create`；非交互环境按 `requires_confirmation` 走宿主确认流程 |
| "AK/SK 登录/access key/secret key" | **告知通道暂关**：当前版本 AK/SK 登录通道暂时关闭，请使用 SSO 登录，运行 `arkcli auth login`

## 命令一览

| 命令 | 说明 |
|------|------|
| `arkcli auth status` | 查看当前认证状态（凭证健康度） |
| `arkcli auth whoami` | 查看当前认证身份（用户名 / IAM 用户 ID / 账号 ID 等），脚本与 Skill 用 |
| `arkcli auth login` | 默认入口：auto 优先 broker，特定可用性错误时回退原生 SSO |
| `arkcli auth login volc-sso` | 仅用户明确指定的原生火山 SSO / broker 诊断入口；不作默认推荐 |
| `arkcli auth login --no-browser` | 无浏览器的 auto 登录，仍优先 broker；只有实际回退原生 SSO 才进入跨进程 Phase 1/2 |
| `arkcli auth login --no-browser --code <授权码>` | 无浏览器 SSO **Phase 2**：把 base64 授权码喂回完成登录（agent/沙箱两段式的第二步） |
<!-- AK/SK 通道 0.1.16 暂关; 恢复后取消下行注释 -->
<!-- \| `arkcli auth login --access-key <ak> --secret-key <sk>` \| 非交互 AK/SK 登录 \| -->
| `arkcli auth apikey` | 选择普通 API Key 并写入对应 identity store；不代表 Agent Plan 专属/团队席位 Key 可用 |
| `arkcli auth apikey create` | 创建、验证并保存一把普通 API Key 到当前身份；不输出明文 Key，不处理 Plan 专属/席位 Key |
| `arkcli auth logout` | 删除本地凭证 |

## 参考

- [`references/arkcli-auth-login.md`](references/arkcli-auth-login.md)
- [`references/arkcli-auth-status.md`](references/arkcli-auth-status.md)
- [`references/arkcli-auth-whoami.md`](references/arkcli-auth-whoami.md)
