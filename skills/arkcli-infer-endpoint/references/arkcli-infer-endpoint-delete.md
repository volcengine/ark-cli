# arkcli infer endpoint delete

Delete an infer endpoint (irreversible)

## 单个与批量删除的必经步骤

1. 按用户指定的范围确定完整 ID。对**每个 ID** 执行 `arkcli infer endpoint get <endpoint-id> --format json`，核对身份、当前状态，以及筛选条件涉及的实际绑定模型。单列读取失败项。
   核对订单时沿用同一 profile 和地域。带 ModelUnitId 的 EP 用 `arkcli api infer_endpoint.get_model_unit --params '{"EndpointId":"<id>"}'`；PTU 用 `arkcli api infer_endpoint.get_model_ptu` 和相同参数。订单须为 CreateFailed 或 Reclaimed。Status=Reclaimed 表示订单已回收；判断休眠还须检查下面两个字段。PTU 的 PostStatus 为这两种状态之一且 PostNoInferReactiveMaxWaitSec 非零时处于休眠，跳过。没有 ModelUnitId 的 EP 用 `arkcli api infer_endpoint.get_model_tpm --params '{"EndpointId":"<id>"}'` 核对 TPM；成功回包中 Result 为 null 表示无订单，有订单时须为 CreateFailed 或 Reclaimed 且 EnableCron 未开启。查询失败或无法判定时跳过。运行中的 DynamicPTU 跳过普通停删流程。
2. 在任何写操作前展示一份确认清单。例如：「A 正在运行。你确认后，我会先停止 A，回读为 Stopped 后再永久删除；B 已停止且订单核查已通过，将直接永久删除。确认执行吗？」一次确认覆盖清单中列明的 ID 和动作。订单核查通过时，Running 项仅具备下一步停服的条件。若用户询问影响，说明停服后该 ID 无法接受新的推理请求，删除后该 ID 永久失效。在途视频任务是否中断、何时停止计费及费用或退款金额，各自需要对应的任务记录、账单或适用规则作为依据。用户限定只查 EP 和订单时，只执行该范围内的读取，在途任务与计费影响均写「未核实」。
3. 对已确认的每个 `Running` 项，先执行 `arkcli infer endpoint stop <endpoint-id>`，再用同一条 `get` 读取该 ID。若仍在转换，只做有界的只读轮询；回读确认进入可删除状态（如 `Stopped`）后，才执行 `arkcli infer endpoint delete <endpoint-id>`。已停止的项跳过停止步骤。
4. 停止失败、回读失败、等待超时或状态含义不明确时，跳过该 ID 的删除，逐项报告原因。若已核实状态后仍收到 `OperationDenied.EndpointStatus`，重新读取并核对原计划，再决定后续动作。

## Usage

```bash
arkcli infer endpoint delete <endpoint-id> [flags]
```

## Arguments

| Argument | Description | Required |
|----------|-------------|----------|
| `<endpoint-id>` | The ID of the endpoint to delete | Yes |

## Flags

| Flag | Type | Description | Required |
|------|------|-------------|----------|
| `--dry-run` | bool | Emit the local `DeleteEndpoint` Client Preview without reading or deleting the endpoint | No |
| `--yes` | bool | Skip the interactive Y/N prompt (TTY only). **Non-interactive mode: this flag does NOT authorize deletion** — set `ARKCLI_ALLOW_HEADLESS_DELETE=1` instead. | No |
| `-h`, `--help` | | help for delete | No |

## 确认机制（高危，必读）

删除是不可逆操作。`infer endpoint delete` 用**三分支确认门**：

| 环境 | 行为 |
|------|------|
| 交互终端（TTY） | 弹强警告 + `[y/N]`，输入 `y` 才执行；`--yes` 跳过提问当确认 |
| 非交互（agent / CI / 管道）+ `ARKCLI_ALLOW_HEADLESS_DELETE=1` | 打审计行后放行（给真·无人值守自动化） |
| 非交互 + 未设 env | **hard-refuse**（`requires_headless_gate`）；`--yes` 在此被无视 |

设计意图：任何 agent 都能反射地加 `--yes`，但 agent 的 stdin 不是真 TTY。所以「真 TTY 或显式 env」是 agent 造不出来的硬门槛，防止 agent 自批 `--yes` 替用户静默删除。对齐 `infer endpoint create` 开通的 `ARKCLI_ALLOW_HEADLESS_ACTIVATION` 模式。

### Agent 调用须知

agent（Claude Code / OpenCode 等）通过 skill 调用 `infer endpoint delete` 时是非交互环境：

- **默认 hard-refuse**，即使带 `--yes` 也删不了。
- 要在 agent / CI 中删除，必须显式设 env：

  ```bash
  ARKCLI_ALLOW_HEADLESS_DELETE=1 arkcli infer endpoint delete <id> --yes
  ```

- 交互式真人终端直接 `arkcli infer endpoint delete <id>`，按提示确认即可。

`--dry-run` 只在客户端输出 `DeleteEndpoint` 请求计划，不调用 `GetEndpoint` 或
`DeleteEndpoint`，也不进入确认门。预览只证明本地参数可构造，不证明 Endpoint
存在、状态允许删除或服务端会受理。

## Global Flags

| Flag | Type | Description |
|------|------|-------------|
| `--debug` | | Print request and response debug details to stderr |
| `--format` | string | Output format: json (default "json") |
| `--page-all` | | Automatically fetch all pages when supported |
| `--page-delay` | int | Delay in milliseconds between pages (default 200) |
| `--page-limit` | int | Maximum pages to fetch with --page-all (default 10) |
| `--profile` | string | Active config profile |
| `--transform` | string | Transform output with a GJSON-style path expression |
