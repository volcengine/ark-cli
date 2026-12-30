# billing summary

> **前置**: 先读 [`../../arkcli-shared/SKILL.md`](../../arkcli-shared/SKILL.md) (认证 / 全局参数)。

> **`billing summary` vs `billing list`**: 用户要**总金额 / 月度费用 / 按产品汇总**时用 `billing summary`（一次执行返回完整应付总额，stdout 不返回原始明细）；要**原始明细 / 逐行对账 / 导出**或显式 `--limit/--offset` 采样时继续用 [`billing list`](arkcli-billing-list.md)。

## 命令

```bash
# 单月总额（最常用）
arkcli billing summary --start 2026-11 --format json

# 跨月总额（闭区间，最多 24 个月）
arkcli billing summary --start 2026-10 --end 2026-11

# 限定查询范围（输出仍按 账期×产品×币种 汇总，不拆分 per-resource）
arkcli billing summary --start 2026-11 --product ark_bd
arkcli billing summary --start 2026-11 --endpoint ep-...
arkcli billing summary --start 2026-11 --apikey ark-...
# --split-dim 只改变上游扫描切片，不会让 groups 按 EP / API Key 拆分
arkcli billing summary --start 2026-11 --split-dim apikey

# 本人归属（与 billing list 同语义）
arkcli billing summary --start 2026-11 --mine --mine-by=apikey
arkcli billing summary --start 2026-11 --mine --mine-by=endpoint

# 可选硬性预算（默认不设全局行预算，直接流式扫完）
arkcli billing summary --start 2026-11 --max-rows 600000
```

`billing summary` 与 `billing list` 共享查询计划、产品白名单、fan-out、5 QPS 限流与 flow-control 重试；区别只在页消费者：`list` 保留原始 items，`summary` 逐页累加金额后立即丢弃明细。

## 参数

| 参数 | 必填 | 说明 |
|------|---|------|
| `--start` | **是** | 单个账期 `YYYY-MM`（距今 24 个月内） |
| `--end` | 否 | 范围终点 `YYYY-MM`（闭区间，省略 = 单月，最多 24 个月） |
| `--day` | 否 | 账单日 `YYYY-MM-DD`，必须属于 `--start` 的月份，**仅 `--interval=day\|detail` 生效**，不能与跨月 `--end` 范围组合 |
| `--interval` | 否 | `month`（默认）/ `day` / `detail` |
| `--endpoint` / `--apikey` / `--apikey-sid` | 否 | 单值 scope，三方互斥；`--apikey ark-*` 自动反查 SID |
| `--split-dim` | 否 | 账号维度切片：`apikey` / `endpoint`；显式 scope 已隐含维度，必须一致或不传 |
| `--product` | 否 | 产品编码（可重复）；ARK 推理 = `ark_bd`，订阅类 = `ark_subscription` |
| `--project` | 否 | 项目 ID（可重复）；不传时自动用 profile 的 ProjectName 当默认值，`--project=` 清空 |
| `--instance-no` | 否 | 计费实例 ID |
| `--bill-category` | 否 | 账单类型（可重复） |
| `--billing-mode` | 否 | `1` 包年包月 / `2` 按量 / `3` 合同 / `4` 履约 |
| `--ignore-zero` | 否 | 跳过折后价 = 0 的行 |
| `--mine` | 否 | 仅看当前 SSO 子用户名下资源的账单；与 `--endpoint`/`--apikey`/`--apikey-sid`/`--split-dim` 互斥 |
| `--mine-by` | 否 | `endpoint`（默认，infra ownership）/ `apikey`（Key 归属）；两视图不能相加 |
| `--max-rows` | 否 | 可选硬性扫描行数预算，默认不设全局上限（流式扫完）；显式传入后超过预算即失败。单 fan-out 默认 10,000 页安全上限，显式更大的 `--max-rows` 会同步放宽页上限 |

**不提供 `--limit` / `--offset` / `--output`**：summary 不允许显式采样，也不需要明细落盘。

## 输出契约（`billing.summary.v1`）

```json
{
  "schema": "billing.summary.v1",
  "start": "2026-11",
  "end": "2026-11",
  "complete": true,
  "totals": [
    {
      "currency": "CNY",
      "payable_amount": "123.45000001",
      "original_amount": "130.00000000",
      "preferential_amount": "6.54999999"
    }
  ],
  "groups": [
    {
      "bill_period": "2026-11",
      "product": "ark_bd",
      "currency": "CNY",
      "payable_amount": "123.45000001"
    }
  ],
  "stats": {
    "total_records": 102592,
    "rows_scanned": 102592,
    "pages": 342,
    "fanouts": 1,
    "retries": 0
  }
}
```

| 字段 | 含义 |
|---|---|
| `schema` | 固定 `billing.summary.v1` |
| `start` / `end` | 实际查询账期闭区间（单月时两者相同） |
| `complete` | 只有全部分页、金额解析、计数校验与预算都通过才为 `true` |
| `totals[]` | 按币种分列的应付总额 / 优惠前金额 / 优惠金额；多币种**禁止换算或相加**；缺失币种归入 `UNKNOWN` |
| `groups[]` | 仅按 `bill_period × product × currency` 分组的应付金额，顺序稳定（账期、产品、币种排序）；不包含 `SplitItemID`，不能回答“每个 EP / 每个 Key 各花了多少”。需要 per-EP / per-key 归属时用 [`billing list`](arkcli-billing-list.md) `--split-dim endpoint\|apikey` 保留明细后客户端按资源汇总 |
| `stats.total_records` | 服务端 Total 之和；任一分片未返回 Total 时为字符串 `"unknown"`，不是业务数值 |
| `stats.rows_scanned` | 实际处理行数 |
| `stats.pages` | 成功业务页数（重试不重复计数） |
| `stats.fanouts` | 查询计划展开的 fan-out 数 |
| `stats.retries` | flow-control 重试次数 |

输出**不包含** `items`、API Key secret、完整凭据或原始大字段。

## 金额与完整性规则

- 主指标为 `PayableAmount`（应付总额）；`OriginalBillAmount`、`PreferentialAmount` 独立累加，不用减法反推优惠。
- 金额使用任意精度十进制累加，禁止 float64；支持高精度、指数形式、退款负值与多币种。
- `PayableAmount` 缺失或非法时 fail closed，不默认当零；`OriginalBillAmount` / `PreferentialAmount` 缺失时不臆造，非空但非法同样失败。
- 退款负值直接参与累加；完整空账期输出显式 0（`totals` 为 `UNKNOWN` 币种的 `"0"`），与查询失败分开。
- 缺失币种进入 `UNKNOWN` 分组，不并入 CNY。

## 失败语义（`complete=false`）

任一页失败、fan-out 失败、金额非法、`Total` 与实际扫描行数不一致、取消、超预算或触达页上限时，命令非零退出，结构化错误带 `complete=false`、失败原因与已扫描统计，**不输出 `payable_amount` 字段**。此时：

1. 报告失败范围与原因（哪个账期 / 资源 / 分片、失败阶段、已扫描统计）。
2. **不要**用其他截断 `billing list` 的 items 拼一个总额，也不要把 stderr 进度里的累计值当作总额。
3. 按失败原因缩窄账期或查询范围；若显式设置了 `--max-rows`，确认后可传更大的值继续完整汇总。
4. 不要修改账期、Project、身份或归属去补数。

## 进度与超时

- stderr 每 5 秒或每 10 页（先到）输出账期、已扫描 / Total、页数、fan-out 进度与重试次数；stdout 始终只保留最终结构化结果。
- 大账单（如 102,592 行 / 342 页）在稳态 5 QPS 下限约 69 秒，371,345 行 / 1,238 页下限约 248 秒，重试和调度会更长；确认宿主超时足够，不要因为正常扫描耗时中途重跑。
- 默认不设全局行预算，直接流式扫完（内存只保留聚合状态）；单 fan-out 默认 10,000 页安全上限。`--max-rows` 是可选硬预算，不是财务口径；显式超限时先确认是否扩大预算继续完整汇总，不再展示 `billing list` 的四个技术选项。

## 常见错误

| 错误 | 处理 |
|------|------|
| `--start is required` / `must be YYYY-MM` | 加或修正 `--start 2026-11`（距今 24 个月内） |
| `--end ... must be >= --start` / `range exceeds 24 months` | 调整范围 |
| `--day ... incompatible with --start/--end range` / `requires --interval=day or detail` | 单月 + 同月 day，或去掉 `--day` |
| `--endpoint, --apikey, --apikey-sid are mutually exclusive` | 三选一 |
| `--split-dim ... incompatible with --endpoint/--apikey` | 让 split-dim 与显式 scope 一致或不传 |
| `billing summary incomplete: ...` | 按错误里的失败原因处理；不报告部分总额；如显式设置了 `--max-rows`，必要时调大 |
| `not logged in` / SSO 失效 | `arkcli auth login` |

## 参考

- [arkcli-billing](../SKILL.md) — billing skill 概览
- [billing list](arkcli-billing-list.md) — 原始明细查询、分页与软截断四选一
- [arkcli-shared](../../arkcli-shared/SKILL.md) — 认证和全局参数
