# usage plan

> **前置条件：** 先阅读 [`../arkcli-shared/SKILL.md`](../../arkcli-shared/SKILL.md) 了解认证、全局参数和安全规则。

> **跟 `stats` / `billing` 的区别（务必先看）：**
> - `usage stats` — 按 token 计费的 **inference 用量**（按时间序列,有 5–30 分钟延迟）
> - `billing list` — 按月**结算金额**(火山计费中心拆账,T+1 出账)
> - `usage plan` — **订阅类套餐(AgentPlan / CodingPlan)的 quota 快照**(后端"我的套餐"实时数据,跟火山方舟控制台 1:1)
>
> 用户问「我用了多少 token / 多少次请求」走 stats;问「花了多少钱」走 billing;问「我的套餐还剩多少额度 / 用了百分之几 / 几号刷新」走 **plan**。

查询订阅套餐的额度用量快照。Plan 不是按时间序列查,而是**按时间窗口(5h / weekly / monthly / session)给当前生效订阅的"已用 / 总额 / 重置时间"**。

当前 `periods[].total` 与历史档位 AFP 表不同，只能报告当前快照的产品、档位、时间窗口、数值及查询时间；它不证明按剩余天数折算、权益缩水、赠送或升降档。没有当前订单周期或官方权益规则证据时，差异原因明确标为未知。`reset_at` 是额度窗口刷新时间，不是订阅到期时间；到期查询转 Plans。

## 命令

```bash
# 默认:并发 ListSubscribeTrade × 4 探所有 SKU (personal × 2 + team × 2),
# 探到的桶才下发 usage 请求 — 一次拉全你账号下所有生效订阅的余额
arkcli usage plan

# 纯人读额度卡片 (不输出 JSON；管道下也去 ANSI)
arkcli usage plan --render

# 显式指定 product (跳过订阅探测,直接单桶查)
arkcli usage plan --product agent-plan
arkcli usage plan --product coding-plan
arkcli usage plan --product agent-plan-team
arkcli usage plan --plan agent-plan-team --type agent-plan-team-shared-pool
arkcli usage plan --product coding-plan-team

# 强制查所有 4 个桶 (personal + team), 不管订阅与否 (诊断 / Excel 视角)
arkcli usage plan --all

# Team 版查指定席位 (绕过 GetSeatInfo 的自动 caller seat 解析)
arkcli usage plan --product agent-plan-team --seat seat-001

# PRD 兼容写法 (--plan / --seat-ids 分别是 --product / --seat 的互斥别名)
arkcli usage plan --plan agent-plan-team --type agent-plan-team-shared-pool
```

## 参数

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `--product` | 否 | string | 显式 product id；共享包兼容值 `agent-plan-team-shared-pool`，新写法优先用 `--plan agent-plan-team --type agent-plan-team-shared-pool`。共享包仅企业管理员可用 |
| `--type` | 否 | string | 共享包传 `agent-plan-team-shared-pool`，必须与 `--plan agent-plan-team` 搭配；共享包没有 tier |
| `--project-name` | 否 | string | 共享包所属 Project；默认 `default`，通常无需传入 |
| `--plan` | 否 | string | `--product` 的 PRD 兼容别名，二者互斥。语义与 `--product` 完全相同 |
| `--all` | 否 | bool | 强制查所有 product,没订阅的桶 endpoint 自己返 subscribed=false 行。**跟 `--product` 互斥** |
| `--seat` | 否 | string | 仅 team product 有意义。不传时 service 层自动调 `GetSeatInfo` 找 caller 绑定的 seat;传了则跳过该 RPC,直接用提供的 SeatID(管理员视角查别人的 seat) |
| `--seat-ids` | 否 | string | `--seat` 的 PRD 兼容别名，二者互斥。`usage plan` 一次只查一个 seat，因此只接受单个 SeatID（逗号分隔多个值会报错，批量请用 `usage plan-details --seat-ids`） |
| `--render` | 否 | bool | 只输出人读额度卡片，不输出 JSON。TTY 下彩色，管道/重定向下保留 Unicode 进度条但去 ANSI；不能与显式 `--format` / `--transform` 混用 |

## 默认行为(无 `--product` / `--all`)

不传任何 product 时,**默认行为统一**(profile.Type 不再参与派生 — 历史版本曾按 profile 单桶查,V2 起改为统一探所有订阅,因为同一身份常常同时订了多个 product):

1. 并发探订阅状态:
   - **Personal × 2** 走 `ListSubscribeTrade`(`ResourceNames=[RealAgentPlanPersonal]` / `[""]`)
   - **Team × 2** 走 `GetSeatInfo(Scene="agent_plan_enterprise" / "")`(企业版不在 ListSubscribeTrade 暴露,实测返 null;改通过 caller seat 绑定状态探)
   - **Shared pool** 仅企业管理员:先解析管理员身份,再走 `ListSeatInfos(BizInfo=shared, BillingStatus=[Running])` 找 Project 影子席位；非管理员不探测、不展示
2. 探到的桶下发对应 usage RPC:
   - `agent-plan` (personal) → `GetAgentPlanAFPUsage`；Action 不可用或当前身份没有该 Action 权限时回退到 `GetAFPUsage`，仍报告普通用量，奖励状态未知。
   - `coding-plan` (personal) → `GetCodingPlanUsage`
   - `agent-plan-team` → 已经拿到 SeatID → `GetSeatAFPUsage(SeatIDs=[id])`
   - `coding-plan-team` → 已经拿到 SeatID → `GetSeatInfoUsage(SeatID=id, Scene="")`
   - `agent-plan-team` + `agent-plan-team-shared-pool` → 当前 Project 唯一影子 SeatID → `GetSeatAFPUsage(SeatIDs=[id])`，只输出 `monthly`
3. 一桶失败不挡其它桶 (per-bucket error isolation)

> **多 1 次 RPC 换零 flag 体验**:`ListSubscribeTrade × 2 + GetSeatInfo × 2` 并发约 ~50ms,远低于循环逐 product 查的成本。要跳过这个探测就传具体 `--product`。
>
> **Team 桶静默规则**:caller 没绑 seat 时,team 桶在默认探测里**不出现**(避免 admin 没买企业版还看到 "no seat bound" 误导)。共享包是管理员专属视图：默认探测、`--all` 和显式 `--product agent-plan-team-shared-pool` 都走本地 IAM 管理员闸门；非管理员返回 `access_denied`，不依赖后端只读权限。

## 返回值

JSON 形态(顶层 `viewer` + `items` 数组):

```json
{
  "viewer": {
    "auth_method": "sso",
    "is_root": false,
    "user_id": "12345",
    "user_name": "alice",
    "account_id": "210000",
    "profile": "my-profile",
    "tenant": "volc",
    "region": "cn-beijing",
    "project_name": "default"
  },
  "items": [
    {
      "product": "agent-plan",
      "edition": "personal",
      "tier": "medium",
      "subscribed": true,
      "periods": [
        { "label": "5h",      "used": 250,    "total": 1000,   "percent": 25,   "reset_at": "2024-05-30T05:26:40+08:00" },
        { "label": "weekly",  "used": 12500,  "total": 50000,  "percent": 25,   "reset_at": "2024-06-06T00:26:40+08:00" },
        { "label": "monthly", "used": 50000,  "total": 200000, "percent": 25,   "reset_at": "2024-06-29T05:06:40+08:00" }
      ]
    },
    {
      "product": "agent-plan-team",
      "edition": "team",
      "tier": "large",
      "seat_id": "seat-001",
      "subscribed": true,
      "periods": [...]
    }
  ]
}
```

### `viewer` 字段(身份摘要)

```
viewer.auth_method  = sso | aksk | apikey | none
viewer.is_root      = SSO 主账号(JWT trn 带 :root)
viewer.user_id      = SSO 子用户 ID(AK/SK / APIKey 通常空)
viewer.user_name    = SSO 子用户名
viewer.account_id   = JWT sub claim
viewer.profile      = 当前激活 profile 名
viewer.tenant       = volc
viewer.region       = active region
viewer.project_name = active project
```

**用途**:子用户跟主账号视图易混淆 — `viewer` 字段告诉用户/agent"这条数据是给谁看的"。具体匹配规则:
- 子用户 SSO 登录 → `is_root=false`,`user_id` / `user_name` 是子用户身份,看到的是这个子用户绑定的 seat
- 主账号 SSO 登录 → `is_root=true`,看到的是主账号视图(整个 account 下的订阅)
- AK/SK 登录 → `auth_method=aksk`,`user_id` 通常空,后端按 AK/SK 解析的 IAM 身份找数据
- APIKey 登录 → `auth_method=apikey`,数据范围跟 API Key 绑定的身份对齐

### 字段说明

| 字段 | 说明 |
|---|---|
| `product` | `agent-plan` / `coding-plan` / `agent-plan-team` / `coding-plan-team`(跟 `profile.Type` 一致) |
| `edition` | `personal` / `team` |
| `tier` | 实际订阅档位(`small/medium/large/max` 或 `lite/pro`),由后端返;AgentPlan 才有,CodingPlan 通常缺 |
| `subscribed` | 当前身份是否有有效订阅。AgentPlan: `Result != nil`; CodingPlan: `QuotaUsage` 数组非空 |
| `periods[].label` | AgentPlan: `5h` / `weekly` / `monthly`(后端返的 `daily` 不展示)。CodingPlan: `session` / `weekly` / `monthly`,按 canonical order 稳定排序 |
| `periods[].used` / `total` | AgentPlan 给的是绝对值,CodingPlan 后端只返 `Percent`,`used`/`total` 字段缺(JSON 通过 `omitempty` 不出现) |
| `periods[].percent` | Agent Plan 的 JSON 百分比是 `used/total*100`；Coding Plan 直接透传后端 `Percent` |
| `has_developer_reward` | 仅火山 Agent Plan 个人版；`true` 为当前存在生效奖励（含仍有效的月度历史奖励），`false` 为当前无生效奖励，缺失表示未知 |
| `periods[].base_quota` / `reward_quota` | 仅有效拆分时返回；单位 AFP，`total` 已等于两者之和，计算余量时不能再加奖励 |
| `periods[].reset_at` | 下次刷新时间,**RFC3339 北京时间(UTC+08:00)**。service 内部仍把 AgentPlan 后端 ms / CodingPlan 后端秒统一成 epoch ms,输出层再格式化;周期内无数据的 sentinel 不输出该字段 |
| `updated_at` | 仅 CodingPlan,后端 `UpdateTimestamp` 透传(epoch ms) |
| `error` | 该桶失败原因(per-bucket error isolation,一桶失败不挡其它桶)。team product NotImpl 也走这个字段 |

奖励态的 `--render` 用「已用 / 基础额度 + 奖励 AFP」展示；百分比按基础额度、进度条按含奖励的总额度，因此超过 100% 不等于总额度耗尽。例如 `used=110, total=125, base_quota=100, reward_quota=25`，卡片显示 110%，JSON `percent=88`，总余量是 15 AFP。奖励状态已知但某个周期缺拆分时，只展示该周期普通用量，不推算奖励。

## 错误处理

- **AccessDenied / 网络错误**: 写到对应 `items[].error`,其它桶不受影响,整体不阻塞
- **未订阅**: AgentPlan `Result=nil` → `subscribed: false, periods: []`; CodingPlan `QuotaUsage` 空 → 同样 `subscribed: false`
- **Team 订了但 caller 没绑 seat**: `subscribed: true` + `error: "no seat bound to caller for ..."`(区分于"未订阅"),传 `--seat <id>` 显式指定可绕过
- **typo product**: 不在 `agent-plan` / `coding-plan` / `*-team` 集合内 → ErrValidation 立即返,不发请求
- **`--all` + `--product` 同传**: ErrValidation 互斥
- **自动探全失败**: 上抛 `auto-discover subscriptions: <err>`(如 `MissingParameter.ResourceNames` 之类的后端拒绝),提示用户改用显式 `--product`

## AI Agent 决策路径

- 用户问「我的套餐用了多少 / 还剩多少」→ `arkcli usage plan`(默认探所有订阅,一把拉全)
- 用户问「我有几个套餐」→ `arkcli usage plan --all`(展开所有 4 个桶,subscribed=true 的就是有的)
- 用户问「team 套餐 admin 视角看其他 seat 用量」→ `arkcli usage plan --product agent-plan-team --seat <id>`
- 用户问「为啥 plan 出了空 items」→ 大概率当前身份名下所有 product 都没订阅,转 [arkcli-pricing](../../arkcli-pricing/SKILL.md) 查 catalog 价格
- 用户问「按模型看我哪个模型用得多」→ 这条命令只给 quota 快照,**没有按模型的拆分**,转 [`usage plan-details`](arkcli-usage-plan-details.md)(仅 AgentPlan)

## 调用面对齐

- AgentPlan personal: `/open/GetAFPUsage`(OpenAPI,AK/SK + SSO 都支持)。arkcli 用公网 OpenTOP 入口,不带 AgentPlan 前缀
- CodingPlan personal: `/open/GetCodingPlanUsage`(OpenAPI)
- AgentPlan team: `/open/GetSeatAFPUsage`(**公网 OpenAPI**,AK/SK + SSO 都可调)。arkcli 用公网 OpenTOP 不带 AgentPlan 前缀的入口
- CodingPlan team: `/open/GetSeatInfoUsage`(OpenAPI)
- 自动探的 `ListSubscribeTrade` payload(personal × 2);**企业版**不在 `ListSubscribeTrade` 暴露,改通过 `GetSeatInfo(Scene)` 探 caller seat 绑定状态
- Team SeatID 解析: `/open/GetSeatInfo` 不传 SeatID,后端按 caller 身份 + Scene 返绑定的 seat。**Scene 必须用 `agent_plan_enterprise`**(AgentPlan 企业版)或**空字符串**(CodingPlan 企业版,后端默认即 enterprise)— 早期错用 `agent_plan` / `coding_plan` 会返空 SeatID 不报错
