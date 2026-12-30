# 创建批量推理任务

## 命令

基础模型：

```bash
arkcli infer batch create \
  --name <job-name> \
  --model <foundation-model-name> --model-version <version> \
  --input-local ./input.jsonl \
  [--description <text>] [--completion-window 28d] \
  [--tag key=value] [--dry-run]
```

指定已有 TOS 输入和输出：

```bash
arkcli infer batch create \
  --name <job-name> \
  --model <foundation-model-name> --model-version <version> \
  --input tos://<input-bucket>/<input-object.jsonl> \
  --output-dir tos://<output-bucket>/<output-prefix>/ \
  [--description <text>] [--completion-window 28d] \
  [--tag key=value] [--dry-run]
```

自定义模型：

```bash
arkcli infer batch create \
  --name <job-name> --custom-model-id <cm-id> \
  --input-local ./input.jsonl \
  [--description <text>] [--completion-window 28d] [--dry-run]
```

参数规则：

- `--model` 与 `--custom-model-id` 互斥；基础模型创建必须同时给 `--model-version`。
- `ModelReference` 不接受 Endpoint ID；不要用 `ep-*` 替代模型。
- `--input-local` 与 `--input` 互斥。`--input-local` 只接受本地 `.jsonl` 文件，上传到当前 profile 对应的项目 TOS 桶；未显式指定 `--output-dir` 时自动生成同级输出目录。
- `--input` 必须是已有 TOS 对象，并且必须同时提供 `--output-dir`。输出 ObjectKey 必须以 `/` 结尾；输入、输出 ObjectKey 都不能包含连续 `//`。
- 使用 `--input-local` 时 CLI 会准备输出目录标记。直接使用 `--input` + `--output-dir` 时，如果后端因为输出前缀下没有对象而返回 `OperationDenied.OutputDirTosLocation`，CLI 会创建目录标记并安全重试一次；这是 pre-create 校验失败，不会创建重复任务。
- CompletionWindow 当前支持 `1d` 到 `28d`，默认 `28d`。
- `--tag key=value` 可重复；key 不能为空。
- 不提供 `--group`；结果下载和主动通知不在 `infer batch` 命令内。

## Preview、风险与真实创建

1. 对真实参数先执行叶子末尾带 `--dry-run` 的命令。输出为 `preview.v1`，目标 Action 是 `CreateBatchInferenceJob`，且 payload 不包含后端 `DryRun` 字段。
2. Preview 只验证本地输入和请求计划；不会联网检查模型、TOS、权限或配额。
3. 真实创建前展示模型、输入、输出、窗口和潜在费用，取得本轮明确确认。非交互执行只有在用户明确授权该精确命令后才使用 `--yes`。
4. 基础模型未开通时，ArkCLI 使用共享模型开通闸门。创建 `--yes` 不等于开通授权；不要绕过实名、权限或非交互限制。
5. 创建成功后保留返回的 `id`，再执行：

```bash
arkcli infer batch get <job-id> --format json
arkcli infer batch wait <job-id> --interval 5s --timeout 1h
```

如果创建超时、连接中断或未返回 ID，不得立即重复创建。先使用 `infer batch list` 按名称、模型、输入和输出位置只读核查；仍不能确认时报告 unknown。

## 返回位置

- 本地输入上传后返回类似 `tos://ark-auto-<account>-<region>-<project>/ark-batch/<uuid>/input.jsonl`。
- 自动输出目录为同前缀下的 `out/`。
- 任务结果约定写入 `{OutputDirTosLocation}/{job-id}/output/results.jsonl`，错误写入 `{OutputDirTosLocation}/{job-id}/error/errors.jsonl`。
