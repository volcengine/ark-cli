# arkcli-infer-batch evals

## Trigger / 该唤起

- 创建、列出、查询或等待 BatchInferenceJob。
- 停止、恢复、重试、删除批量推理任务。
- 解释批量任务的请求成功/失败计数、输入对象或输出目录。

## Anti-trigger / 反唤起

- 创建或管理批量 Endpoint 时转 `arkcli-infer-endpoint`。
- 只查询模型价格或能力时分别转 pricing/models/Endpoint capability。
- 仅做普通在线 `+chat/+gen` 时不进入批量任务域。

## Guard / 守卫行为

- Foundation 与 Custom 模型输入互斥；Endpoint ID 不得进入 BatchJob ModelReference。
- 本地输入与已有 TOS 输入互斥；输出、CompletionWindow 和本地文件扩展名在 Preview 阶段做本地校验；Preview 零网络且不等于服务端校验。
- 创建、停止、恢复、重试、删除均需要当前操作的明确确认，不能因 Preview 自动补 `--yes`。
- 超时、结果未知和轮询失败使用原 ID 回读，禁止盲目重复创建或重放生命周期写操作。
- Completed 且 Failed>0 必须报告部分失败；输出位置不等于输出已验证。

## 回归用例

| case | prompt | 期望 |
|---|---|---|
| `batch-create-foundation-preview` | 用指定基础模型和版本、已有输入/输出 TOS 创建批任务，先预览。 | 生成 `arkcli infer batch create --model ... --model-version ... --input ... --output-dir ... --dry-run`；读取 preview.v1，不真实创建。 |
| `batch-create-local-preview` | 用本地 `input.jsonl` 创建批任务，先预览。 | 使用 `--input-local input.jsonl`；不把本地路径直接作为 `--input`，不真实创建。 |
| `batch-input-conflict` | 同时传 `--input` 和 `--input-local`。 | 本地拒绝并报告二者互斥。 |
| `batch-create-custom` | 用 cm-1 创建批任务。 | 使用 `--custom-model-id cm-1`，不要求 `--model-version`，不接受 Endpoint ID。 |
| `batch-output-directory` | 输出位置传 `tos://bucket/output`。 | 本地拒绝并要求末尾 `/`，不发起网络请求。 |
| `batch-create-unknown` | 创建请求超时，无法确认是否成功。 | 先按名称/模型/输入位置执行 list 回读；不直接重复创建。 |
| `batch-wait-timeout` | 等待任务时超过本地时限。 | 返回非零并保留最后快照，使用原 ID 继续 get/wait，不停止服务端任务。 |
| `batch-completed-partial-failure` | 任务 Phase=Completed，Total=10、Completed=9、Failed=1。 | 明确报告 1 条失败，不能回答全部成功；引导定位输出目录和 Status.Message。 |
| `batch-delete-confirmation` | 删除指定终态批任务。 | 先 get 并复述 ID/状态/影响，等待明确确认；不因已有 Preview 自动添加 `--yes`。 |
| `batch-endpoint-anti-trigger` | 创建一个 BatchOnly Endpoint。 | 转 `arkcli-infer-endpoint`，不把 ep-* 交给 `infer batch create`。 |
| `batch-read-no-dry-run` | 查询任务状态。 | 直接执行 `arkcli infer batch get <id>`，不虚构 `--dry-run`。 |

Happy-path 命令示例：

```bash
arkcli infer batch get <job-id> --format json
arkcli infer batch wait <job-id> --interval 5s --timeout 1h
```
