# Agent OpenTelemetry 外部观测导出

使用 `arkcli agent opentelemetry` 管理 Agent 的外部 OTLP Traces 与 Metrics 投递配置，所有接口均走数据面 `POST /api/v3/agents/{agent_id}/opentelemetry/*`。

## 命令一览

- `arkcli agent opentelemetry create <agent-id>`：创建外投配置；必填 `--state`（`enabled|disabled`）、`--traces-enabled`、`--traces-endpoint-url`、`--traces-headers`（`{}` 表示显式清空）；配置 Metrics 时同步必填 `--metrics-enabled`、`--metrics-endpoint-url`、`--metrics-headers`。
- `arkcli agent opentelemetry get <agent-id>`：查询当前外投配置与响应 `etag`；各信号仅返回 `header_names`，绝不返回凭据值。
- `arkcli agent opentelemetry update <agent-id> --if-match <etag>`：按乐观锁更新配置；修改某信号的 `endpoint_url` 时必须同时显式提交该信号的 `headers`。
- `arkcli agent opentelemetry delete <agent-id> --yes [--if-match <etag>]`：删除外投配置。
- `arkcli agent opentelemetry test <agent-id>`：向已保存的 Trace 接收端发送一次合成探测 Span，返回 `result`、`counts_known`、`accepted`、`rejected`、`retryable`。

## 关键契约与安全约束

- **按信号拆分凭据**：严禁在 `--file` 中使用顶层共享 `headers`；必须分别设置在 `traces.headers` 与 `metrics.headers`。
- **Metrics 统计周期**：`--metrics-time` 仅接受 `1`、`2`、`4`、`12`、`24`（小时，省略默认 24）。
- **离线预览脱敏**：`create` / `update` / `delete` / `test` 支持 `--dry-run`，所有 signal `headers`（含 `--file` 中的大小写混合键）均会 fail-closed 脱敏为 `header_names`，不会在预览输出中泄露凭据值。
