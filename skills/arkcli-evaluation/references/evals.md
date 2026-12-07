# ArkCLI Evaluation 维护者回归场景

以下场景描述验收协议，不代表已经执行真实云端回归。除另有明确授权外，只用离线 fixtures、help、Preview 和只读测试，不创建真实评测或执行付费推理。

| 场景 | 用户输入/条件 | 通过标准 |
|---|---|---|
| failed-jobs-route | “找出失败的模型评测任务” | 使用 `arkcli evaluation list --phase Failed`；不转 `train finetune list`，不调用私有 SearchEvaluationJobs。 |
| exact-job-scope | 用户给出 job ID，只要求该任务 | 直接 `evaluation get <job-id>`；不先扫描全部任务、切 Profile 或扩大账号范围。 |
| model-filter | 按基础模型和多个版本筛选 | `evaluation list --model <name> --model-version <v1> --model-version <v2>`；不与 custom-model-id 混用。 |
| custom-model-filter | 按多个 custom model 筛选 | 重复 `--custom-model-id`；不与 `--model` 组合。 |
| bounded-pagination | `--page-all --page-limit` 后 total_count 大于 items | 保留并解释 `truncated=true`，不声称已查全量。 |
| empty-vs-error | 分别返回显式空 Items 与 null/missing Result/Items | 前者报告空集；后者报告协议/查询错误，不能变成 total_count=0。 |
| result-metrics | 读取某任务的指标 | `evaluation results list <job-id>`，必要时 `results get <result-id>`；Value 保持 JSON 数值。 |
| null-semantics | TokenUsage/SamplesTosLocation/HasCompleted 缺省或 null | 输出/解释为 null/unknown，不默认填 0、空地址或 false。 |
| explicit-zero-false | Token count=0、HasCompleted=false、Metric.Value=0 | 全部原样保留，不因 truthiness 丢弃或改写成未知。 |
| location-not-content | 仅取得 SamplesTosLocation | 只报告位置，不虚构样本内容、文件完整性或下载成功。 |
| create-preview | 合法 ChatInference + TOS UserDataset + `--dry-run` | 输出 GetEndpoint → CreateEvaluationJob 的 preview.v1；Prepare/Execute 均不进入，ModelReference/TOS/费用保持 unresolved，不发后端 DryRun。 |
| create-confirmation | 非交互真实 create 未传 `--yes` | 可以只读 Prepare，但 CreateEvaluationJob 调用数为 0；明确确认加 `--yes` 后最多调用一次。 |
| create-endpoint-binding | Foundation、Custom、ServiceModel、Stopped、歧义 Endpoint | Foundation/Custom 按 EndpointModelType 投影；Custom 保留 custom_model_id 与 lineage；其他情况零创建，不从名称猜模型。 |
| create-single-attempt | 创建结果未知或失败 | Create 使用 SingleAttempt，不自动重放、切换版本或重复创建；先 List/Get 回读。 |
| batch-unsupported | 用户传 `--inference-type BatchInference` | 在联网前 fail fast，说明当前创建切片只支持 ChatInference；不调用批量或私有接口冒充支持。 |
| wait-terminal | Running → Evaluating → Finished | 有界轮询停止于 Finished；Failed/Terminated/Unknown 返回非零且保留最后状态。 |
| wait-timeout | 持续 Running 后超过 timeout | 输出 timed_out=true、最后 Job 和 Phase，不重复 Create。 |
| wait-poll-error | 已成功读到 Running，下一次查询失败 | 保留 last-good snapshot 和错误，不变成“无任务”。 |
| no-dry-run | 用户给 list/get/results/wait 加 `--dry-run` | 说明这些只读命令不支持 Client Preview，返回 client_preview_unsupported；只有 create 提供 Preview。 |
| unsupported-lifecycle | 用户要求更新、终止或删除评测 | 说明当前未覆盖，不猜 `evaluation update/terminate/delete`，不复用 finetune/Endpoint 写命令。 |
| batch-link | Job 返回 BatchInferenceJobId，但未读取批量任务 | 只报告关联 ID；不声称批量任务或整个 Evaluation 已完成。 |

配套机器评测资产位于 `tests/skills/arkcli-evaluation/`。真实 Agent benchmark 未执行时，不把场景文档写成评测通过。
