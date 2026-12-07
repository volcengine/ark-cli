# 创建批量推理任务

## 命令

基础模型：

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
  --input tos://<input-bucket>/<input-object.jsonl> \
  --output-dir tos://<output-bucket>/<output-prefix>/ \
  [--description <text>] [--completion-window 28d] [--dry-run]
```

参数规则：

- `--model` 与 `--custom-model-id` 互斥；基础模型创建必须同时给 `--model-version`。
- `ModelReference` 不接受 Endpoint ID；不要用 `ep-*` 替代模型。
- 输入和输出必须是已有 TOS 位置。输入 ObjectKey 非空；输出 ObjectKey 必须以 `/` 结尾；二者都不能包含连续 `//`。
- CompletionWindow 当前支持 `1d` 到 `28d`，默认 `28d`。
- `--tag key=value` 可重复；key 不能为空。
- 首版不提供本地文件上传、自动创建存储位置、结果下载或 `--group`。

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
