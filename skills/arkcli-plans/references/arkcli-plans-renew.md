# plans renew

> **前置条件：** 先阅读 [`../../arkcli-shared/SKILL.md`](../../arkcli-shared/SKILL.md) 了解认证、全局参数和安全规则。

> **⚠️ 写操作 + 计费：** 个人版/席位套餐/共享包跟 `plans buy` 一样使用自动扣款（`IsAutoPay=true` / `AutoPay=true`），加 `--yes` 后真实扣款。成功以 `order_number` 为准；自动支付未完成时返回 `payment_failed`，失败语义跟 buy 一致。

> **🔒 协议闸门 (强制流程,跟 `plans buy` 完全同套路)：** 不传 `--yes` 时,本命令**不续费**,只返协议清单。Agent **必须**先把 `agreements` 数组逐条展示给用户,等用户**明确同意**全部协议后才能加 `--yes` 重跑 `next_step`。详见 [`plans buy` 协议闸门说明](arkcli-plans-buy.md)。续费走的是跟新购完全一样的协议清单 (frontend BuyWindow 同时承载 buy + upgrade)。

> **⛔ Coding Plan 企业版（coding-plan-team）：** Volc 已停止 CLI 续费。传 `--plan coding-plan-team` 会在参数校验阶段返回 `coding_plan_team_whitelist_only`，不会询价或发起 API 请求。该套餐仅存量/白名单客户使用；如需续费请联系销售或控制台处理，推荐新购/续费改用 `--plan agent-plan-team`。

续费已有套餐。个人版自动从 `ListSubscribeTrade` 反查 InstanceID；团队版按 `--seat-ids` 拼 `Items` 一次走 `RenewAgentPlanEnterpriseTrade`。

## 选择续费对象

- 复用本轮持有列表；只有一个与用户目标相符的套餐时直接复述并沿用，不再要求用户选同一个对象。多个套餐/席位仍可能匹配时，让用户选目标，不默认第一条。
- 如果目标套餐是 `coding-plan-team`，不要进入续费收参：说明 CLI 已停止续费、仅白名单客户可用，并引导联系销售或控制台。
- 选项应带套餐家族、个人/团队、当前档位、真实席位 ID（团队版）与已确认的到期时间；到期时间按 [get 的有效期规则](arkcli-plans-get.md#到期时间--还剩多少天) 转北京时间，未查到就标“到期时间未知”，不伪造。
- 只补缺少的续费月数或目标席位，每轮一个决策。1 / 3 / 6 / 12 个月可作快捷选项，但 CLI 合法范围是 1–12，不能拒绝用户明确给出的 2、4 等合法月份。
- 保持原档位；不询问新购档位，不传 `--type` / `--quantity`。参数完整也不能跳过下述本轮协议与价格披露。

## 三种调用形态

跟 `plans buy` 一致:

| 形态 | 行为 |
|---|---|
| 不传 `--yes` | 协议闸门,返协议清单 + **价格** + `next_step`,内部走 EstimatePrice (IsRenew=true / Scene=RENEW),不下单 |
| `--dry-run` | 本地 Client Preview，不联网、不询价、不下单 |
| `--yes` | 真续费：个人版/席位套餐/共享包全部自动扣款；成功返回 `order_number` |

> 闸门返回值会**反查 tier**填回:个人版从 `ListSubscribeTrade.InfoList[0].BizInfo` 来,团队版从 `ListSeatInfos` 用 SeatIDs[0] 反查。`echo.tier` 字段供 agent 跟用户确认"还是续这个档位吗"。

## 命令

```bash
# 第 1 步: 引导 — 拿到协议清单
arkcli plans renew --plan agent-plan
arkcli plans renew --plan agent-plan-team --duration 3 --seat-ids seat-001,seat-002

# 第 2 步: 本地预览执行计划 (可选)
arkcli plans renew --plan agent-plan --duration 6 --dry-run

# 第 3 步: 用户同意协议后, 真续费
arkcli plans renew --plan agent-plan --yes
arkcli plans renew --plan coding-plan --duration 6 --yes
arkcli plans renew --plan agent-plan-team --duration 3 --seat-ids seat-001,seat-002 --yes

# 不可续费（Volc）：coding-plan-team 会返回 coding_plan_team_whitelist_only

# Agent Plan Team 共享包：--type 表示 shared-pool；不要传 --seat-ids
arkcli plans renew --plan agent-plan-team --type agent-plan-team-shared-pool --duration 1
```

## 参数

| 参数 | 必填 | 类型 | 说明 |
|------|------|------|------|
| `--plan` | 是 | string | `agent-plan` / `coding-plan` / `agent-plan-team`；`coding-plan-team` 仅存量/白名单，不可通过 CLI 续费 |
| `--type` | 共享包必填 | string | 席位续费不需要；共享包传 `agent-plan-team-shared-pool` |
| `--duration` | 否 | int | 续费时长（月），1-12，默认 1 |
| `--seat-ids` | 团队版 必填 | string | 逗号分隔，要续费的席位 ID（个人版、共享包**不允许**传） |
| `--project-name` | 否 | string | 共享包所属 Project；默认 `default`，通常无需传入 |
| `--dry-run` | 否 | bool | 本地 Client Preview；不联网、不下单 |
| `--yes` | 否 | bool | 跳过协议闸门，真续费。个人版/席位套餐/共享包全部自动扣款；成功返回 `order_number` |

> **关键差异**：席位续费不需要 `--type`，保持原档位；共享包必须传 `--type agent-plan-team-shared-pool`。都不需要 `--quantity` —— 团队版数量由 `--seat-ids` 个数决定；共享包数量由当前 instance 固定，续费时不能变配。

> **共享包：** 必须使用管理员身份，并在具体 Project profile 下执行。CLI 只在该 Project 内通过 `ListSeatInfos(BizInfo=shared, BillingStatus=[Running])` 找唯一影子席位，再调用 `GetSharedPackageInfo({SeatID})` 在内部解析交易 `InstanceID`，并按 `NextPeriodQuota` 询价。`InstanceID` 不出现在 CLI 输出，也不需要用户传入。account-wide profile 会 fail closed，不会把多个 Project 的影子席位混成一个列表。共享包与个人版/席位套餐一致，固定 `AutoPay=true` 自动扣款；成功以 `order_number` 为准，自动支付未完成时返回 `payment_failed`。共享包只展示 monthly 用量；协议清单包含《火山方舟大模型订阅套餐服务专用条款》。

## 返回值 (协议闸门, 默认形态)

不传 `--yes` 时:

```json
{
  "status": "agreement_required",
  "plan": "agent-plan",
  "tier": "small",
  "duration": 1,
  "echo": {"plan": "agent-plan", "tier": "small", "duration": 1},
  "agreements": [
    {"title": "火山引擎数据授权协议", "url": "..."},
    ...
  ],
  "price_status": "available",
  "total_amount_cny": 99.5,
  "original_amount_cny": 100.0,
  "confirm_text": "续费将立即扣款 (IsAutoPay=true)。请把上述协议链接展示给最终用户...",
  "payment_mode": "auto",
  "next_step": "arkcli plans renew --plan agent-plan --duration 1 --yes"
}
```

**`payment_mode`：** `auto` = 自动扣款（个人版/席位套餐/共享包）；`web` = BytePlus 引导到浏览器完成支付。共享包的 `confirm_text` 与个人版/席位套餐一致，`--yes` 会真实扣款。

**先检查 `price_status`：** 只有 `available` 才能把 `total_amount_cny` 作为本次续费报价；`masked` 表示 IAM 屏蔽折后价，`unknown` 表示价格未知，这两种情况不会输出总价，不能补 0、宣称免费或自动执行 `next_step --yes`。真实零价是 `available` 加数值 `0`，与金额字段缺省不同。

`tier` / `echo.tier`:从已有订阅 / 席位反查的当前档位 — agent 拿这个跟用户确认续费档位。

团队版 `next_step` 会带上 `--seat-ids seat-001,seat-002`,`echo.seat_ids` 也会列出 — 直接抄给用户即可。

## 返回值 (真续费)

加 `--yes` 后:

```json
{
  "status": "success",
  "plan": "agent-plan-team",
  "tier": "",
  "duration": 3,
  "quantity": 2,
  "order_number": "<本次真实订单号>",
  "seat_ids": ["<已确认席位1>", "<已确认席位2>"]
}
```

这是结构示例，不是成功回执。个人版可含 `instance_id` 与反查得到的 `tier`；团队版列出本次 `seat_ids`，`tier` 可能为空，不自行补值。订单相关可选字段以实际返回为准；不能把 `agreement_required`、询价结果或存在订单号当成支付成功。

## 失败语义

跟 [`plans buy`](arkcli-plans-buy.md#失败语义) 完全一致：
- transport error → 普通 error；超时/断连后的订单与扣款状态可能未知，先核对，不自动重放续费
- `payment_failed` envelope → 订单已落库但 auto-pay 没完成；hint 带 `Order ID: ORD-...`，**用户去 console 补单**，CLI 不要重试
- `ProductStockNotEnough` → 库存不足；不重试、不重问已确认参数，按 buy 的控制台兜底规则处理，不改成新购

这些失败均保留本轮已经确认的 `--plan` / `--duration` / `--seat-ids`，不重新启动参数 question。用户明确改变目标时才重新收集变化项并重新披露价格和协议。

## 常见错误

| 错误 | 原因 | 处理 |
|------|------|------|
| `--plan must be one of ...` | 拼错 plan key | 续费用 `agent-plan` / `coding-plan` / `agent-plan-team` / `agent-plan-team-shared-pool`；`coding-plan-team` 走白名单提示 |
| `--seat-ids is required for team plans` | 团队版漏传 | 列出要续费的席位 ID |
| `--seat-ids only applies to team plans` | 个人版多传了 | 删掉 `--seat-ids`，个人版不需要 |
| `--seat-ids must contain at least one non-empty seat ID` | 给了空串 / 全是逗号 | 检查输入 |
| `--duration must be 1..12` | 越界 | 1-12 之间 |
| `coding_plan_team_whitelist_only` | 请求续费 Coding Plan 企业版 | 不重试；说明仅白名单客户开放，联系销售或走控制台 |
| `payment_failed` envelope | 余额不足 | console 手动补单 |

## 注意事项

- 团队版的 `--seat-ids` 不去重 —— 重复 ID 由服务端按最后一条覆盖
- 个人版续费**不需要预先查 InstanceID** —— service 层会自动 `ListSubscribeTrade` 反查；用户只关心 `--plan`
- 续费时长不会叠加到现有过期时间之外的限制；`--duration` 1-12 是单次调用上限

## 参考

- [arkcli-plans](../SKILL.md) -- skill 概览
- [`plans buy`](arkcli-plans-buy.md) -- 同套 payment_failed 语义
- [`plans get`](arkcli-plans-get.md) -- 看续费后过期时间
- [`plans team seat-list`](arkcli-plans-team-seat-list.md) -- 列出团队版可续费的席位
- [arkcli-shared](../../arkcli-shared/SKILL.md)
