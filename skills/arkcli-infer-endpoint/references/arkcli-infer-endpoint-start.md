# arkcli infer endpoint start

启动已有接入点。

## 火山启动条件

1. CLI 先读取目标 EP。只有 `Stopped` 可启动。`DynamicPTU` 的状态由订单控制。
2. PTU 优先查 `arkcli api infer_endpoint.get_model_ptu --params '{"EndpointId":"<endpoint-id>"}'`，必须查到关联订单。其他带 `ModelUnitId` 的 EP 查 `GetModelUnit`。订单状态为 `Expired`、`Reclaimed`、`CreateFailed`、`PreCreating`、`Stopped`、`ExpiredScaling`、`Overdue` 或 `OverdueScaling` 时阻止启动。`OverdueRunning`、`ExpiredRunning` 可继续预检。
3. 基础模型引用包含名称和版本时，检查该版本；`Shutdown` 阻止启动。仅 `Domain=Mlp` 需要在关联服务的地域核实服务存在，缺少 ID、地域、服务或查询失败时停止。
4. 引用基础模型且没有 `ModelUnitId` 时检查开通状态。`Unavailable` 时告知用户需先开通模型。不会自动开通。版本或开通信息查询失败时沿用网页行为，由服务端预检裁决。
5. 真正启动前，服务端须对 `StartEndpoint(DryRun=true)` 返回 `DryRunOperation`。配额、权限等拒绝均保留原因。命令行 `--dry-run` 是离线预览，不验证在线资格。

## Usage

```bash
arkcli infer endpoint start <endpoint-id> [flags]
```

## Arguments

| Argument | Description | Required |
|----------|-------------|----------|
| `<endpoint-id>` | The ID of the endpoint to start | Yes |

## Flags

| Flag | Type | Description | Required |
|------|------|-------------|----------|
| `--dry-run` | bool | Emit a local `StartEndpoint` Client Preview without calling the API | No |
| `-h`, `--help` | | help for start | No |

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
