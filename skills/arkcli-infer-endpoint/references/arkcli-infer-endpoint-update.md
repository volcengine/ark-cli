# arkcli infer endpoint update

更新已有推理接入点的名称、描述或 Endpoint 级限流 override；不创建接入点、不切换模型、不发送推理。

## Usage

```bash
arkcli infer endpoint update <endpoint-id> [flags]
```

至少显式提供 `--name`、`--description` 或下表任一合法限流编辑；没有编辑项时报 `nothing to update`，不发请求。`--rpm` / `--tpm` 仍必须成对，任意单个视频或音频 flag 可以独立编辑。

## 先选模型类型字段组

| 权威模型类型/能力 | 字段组 | 不能替代为 |
| --- | --- | --- |
| 文本/token 模型 | `--rpm` + `--tpm`；支持相应 tier 时可用 Fast/Flex TPM | IPM 或视频任务并发 |
| 图片生成模型 | `--ipm`（每分钟图片数） | `--cg-*` 视频任务限制 |
| 视频生成模型 | 通用及 4K `--cg-*` | 图片 IPM 或音频 RPM |
| 音频模型 | `--audio-concurrent-requests` / `--audio-rpm` | 视频 `CreateTaskRpm` |

实际绑定和模型类型/能力由 `GetEndpoint` 与只读模型元数据确认；不能从 ID、名称、DisplayName 或品牌前缀猜测。未知类型或不支持的 tier/4K 能力不能当已通过；不同模型类型字段组不要混传。这里支持**已有音频 Endpoint 的管理**，不放开语音模型 create/deploy。

## Arguments

| Argument | Description | Required |
|----------|-------------|----------|
| `<endpoint-id>` | The ID of the endpoint to update | Yes |

## Flags

| Flag | Type | Description | Required |
|------|------|-------------|----------|
| `--name` | string | New endpoint name | No |
| `--description` | string | New endpoint description (use empty string `""` to clear) | No |
| `--rpm` | int | 文本请求/分钟；必须与 `--tpm` 成对 | No |
| `--tpm` | int | 文本 token/分钟；必须与 `--rpm` 成对 | No |
| `--ipm` | int | 图片数/分钟；`RateLimit.Ipm` | No |
| `--fast-tpm` | int | Fast tier token/分钟；`RateLimit.FastTpm` | No |
| `--flex-tpm` | int | Flex tier token/分钟；`RateLimit.FlexTpm` | No |
| `--off-peak-flex-tpm` | int | Off-peak Flex tier token/分钟；`RateLimit.OffPeakFlexTpm` | No |
| `--cg-concurrent-requests` | int | 视频任务最大并发；`ContentGeneration.ConcurrentRequests`；可单独传 | No |
| `--cg-create-task-rpm` | int | 视频创建任务/分钟；`ContentGeneration.CreateTaskRpm`；可单独传 | No |
| `--cg-concurrent-requests-4k` | int | 4K 视频并发；`ContentGeneration.ConcurrentRequestsFor4K` | No |
| `--cg-create-task-rpm-4k` | int | 4K 视频创建任务/分钟；`ContentGeneration.CreateTaskRpmFor4K` | No |
| `--audio-concurrent-requests` | int | 音频并发；`ContentGeneration.AudioConcurrentRequests` | No |
| `--audio-rpm` | int | 音频请求/分钟；`ContentGeneration.AudioRpm` | No |
| `--dry-run` | bool | 叶子局部、零网络 Client Preview；限流编辑展示 partial workflow | No |
| `-h`, `--help` | | help for update | No |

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

## 数值、移除与保留契约

- 所有限流输入都是整数 `>= -1`；小数和 `< -1` 本地拒绝，真实执行和 Preview 一致。
- `0` 必须作为显式零值发送，不等于未提供或移除；不要把 `0` 宣称为不限流。
- `-1` 只移除指定 Endpoint 维度的 override：`RateLimit` 维度发送数值 `-1`；视频/音频 `ContentGeneration` 维度发送显式 JSON `null`（不是省略字段、`0` 或数值 `-1`）。没有专用 disable switch。
- 移除后仍受模型全局 quota、模型准入和权限约束。不能用 `-1` 绕过模型/权限预检，也不能承诺“无限吞吐”。
- `--ipm x` 使用 `RateLimit={Rpm:-1,Tpm:-1,Ipm:x}` 的图片契约；这里的 Rpm/Tpm 哨兵不是人为设置文本额度。
- 只传 tier TPM 时，真实执行从 `GetEndpoint` 保留当前 `Rpm` / `Tpm`，不为旧配对规则伪造输入。未指定的 tier siblings 保持当前值/未配置状态；编辑某个 tier 不自动清空其他 tier。缺失与零值不能混同，不能自行补 `0` 或 `-1`。
- 不编辑的内容生成维度不移除；单独更新视频 RPM 不强制用户提供并发，反之亦然。4K 和通用维度互不替代。

## 执行、Preview 与确认

限流真实执行在 `UpdateEndpoint` 前新增只读预检：读取 `GetEndpoint`，解析真实模型绑定及模型元数据，调用 `ListModelRateLimit` 核对适用维度的模型 quota。已知上限不能超出；读取失败、维度缺失或未知上限不能当作无限额度，原样说明阻断/未知，不绕过预检、换身份、激活模型或改走 Raw API。名称/描述-only 编辑不要求补充限流参数。

先看 `arkcli infer endpoint update --help`。只要求预览时直接执行叶子局部 `--dry-run`，**不先联网 get 或查 quota**。计划包含 `GetEndpoint`、`ListModelRateLimit` 和 `UpdateEndpoint`；Custom Model 解析和缺失 Domains 的基础模型读取以 deferred 步骤表示，Fast/Flex/4K 增加 `ListModelMetaDatas`。这些步骤均未执行。类型、quota、真实绑定和当前保留值属于 `unresolved`，相应步骤为 `partial`；按 `target == UpdateEndpoint` 找更新 payload，不固定索引。

Preview 是零业务网络、零写入、零子进程的客户端计划，不是 server validation、在线额度验证或执行成功。不要将 placeholder 当真实值传回。展示 Endpoint ID、最终编辑值、移除/保留范围及未知项，**取得本轮明确用户确认后**才运行相同参数的真实 update；只预览到此停止，不自动补 `--yes`，参数改变需重新确认。

## Examples

以下限流例子均为**仅预览**，目标须替换为用户提供或本轮已核实的真实 ID；真实更新必须在确认后移除 `--dry-run`。Agent 调用还要遵守 shared 的逐命令归因前缀。

仅改名：

```bash
arkcli infer endpoint update "$endpoint_id" --name demo --dry-run
```

清空描述：

```bash
arkcli infer endpoint update "$endpoint_id" --description "" --dry-run
```

调整限流（必须同时给 `--rpm` 和 `--tpm`）：

```bash
arkcli infer endpoint update "$endpoint_id" --rpm 60 --tpm 100000 --dry-run
```

只改 tier TPM，保留当前 RPM/TPM 和未指定 siblings（仅支持这些 tier 的模型）：

```bash
arkcli infer endpoint update "$endpoint_id" \
  --fast-tpm 100000 \
  --flex-tpm 80000 \
  --off-peak-flex-tpm 50000 \
  --dry-run
```

图片 IPM：

```bash
arkcli infer endpoint update "$endpoint_id" --ipm 20 --dry-run
```

视频通用与 4K 限流（也可只传其中一个维度）：

```bash
arkcli infer endpoint update "$endpoint_id" \
  --cg-concurrent-requests 10 \
  --cg-create-task-rpm 60 \
  --cg-concurrent-requests-4k 2 \
  --cg-create-task-rpm-4k 10 \
  --dry-run
```

已有音频 Endpoint：

```bash
arkcli infer endpoint update "$endpoint_id" \
  --audio-concurrent-requests 4 \
  --audio-rpm 60 \
  --dry-run
```

移除文本 override（模型 quota 仍有效）：

```bash
arkcli infer endpoint update "$endpoint_id" --rpm -1 --tpm -1 --dry-run
```

只移除视频 4K 并发 override（对应 wire 字段为 `null`，其他维度保留）：

```bash
arkcli infer endpoint update "$endpoint_id" --cg-concurrent-requests-4k -1 --dry-run
```

显式音频零值（不是移除）：

```bash
arkcli infer endpoint update "$endpoint_id" --audio-rpm 0 --dry-run
```
