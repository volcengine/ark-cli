# 创建并等待 ChatEvaluation

当前创建面仅支持 **ChatInference + 运行中的 Ark Endpoint + UserDataset TOS Object**。BatchInference、MLP、预置数据集和本地文件自动上传不在本切片内。

## 1. 基本创建流程

以下 `ep-123` 与 TOS URI 仅是离线 Preview 示例；真实执行必须替换为本轮已查证的资源：

```bash
arkcli evaluation create \
  --name demo-evaluation \
  --endpoint-id ep-123 \
  --dataset tos://example-bucket/eval/input.jsonl \
  --method Include \
  --dataset-format SingleTurn \
  --result-output tos://example-bucket/eval/results/ \
  --dry-run
```

随后核对 Preview 中的 `preview.v1`、unresolved 和计费提示，再取得本轮明确确认：

```bash
arkcli evaluation create \
  --name demo-evaluation \
  --endpoint-id ep-123 \
  --dataset tos://example-bucket/eval/input.jsonl \
  --method Include \
  --dataset-format SingleTurn \
  --result-output tos://example-bucket/eval/results/ \
  --yes
```

`create_accepted=true` 只表示创建请求被接受并返回 Job ID，不表示评测已完成。

## 2. 参数契约

- `--endpoint-id` 必填。真实执行先调用 GetEndpoint，要求 `Status=Running`，再按 `EndpointModelType` 解析真实 ModelReference；CustomModel 同时保留真实 custom_model_id 与基础模型 lineage。
- `--dataset` 可重复 1–10 次，每项必须是完整 `tos://bucket/object`，不是 `ds-*` Dataset ID、目录 URL 或本地路径。所有项使用同一 UserDataset/Method。
- `--method` 默认 Include，可选 Match、PrefixMatch、LLMJudge、InferenceOnly。
- `--dataset-format` 默认 SingleTurn，也可为 MultiTurn。
- `--inference-type` 当前只接受 ChatInference，BatchInference 会 fail fast。
- `--result-output` 若提供，必须是已存在 TOS 目录且 ObjectKey 以 `/` 结尾。若省略，服务端选择默认位置，并可能创建默认 Bucket。
- `--inference-params` 是单个 JSON object，例如：

  ```json
  {"logprobs":false,"top_logprobs":0,"temperature":0.2,"top_p":0.7,"max_tokens":4096,"stop":["STOP"]}
  ```

  数值和布尔值的缺省与显式 0/false 不同；不要把服务端默认值提前写入。TopLogprobs [0,20]、FrequencyPenalty [-2,2]、Temperature/TopP [0,1]、MaxTokens [0,4096]、Stop 最多 4 个。
- `--llm-judge-prompt` 只能与 `--method LLMJudge` 组合。

## 3. Client Preview 与真实确认是两条闸门

`evaluation create --dry-run` 是叶子级本地 Preview：

- 不调用 GetEndpoint、CreateEvaluationJob 或 TOS；
- 不读取/刷新凭证、不运行 authorizer、不写文件、不启动子进程；
- 输出 GetEndpoint → CreateEvaluationJob 的稳定计划，但 Endpoint 状态、真实 ModelReference、TOS 权限、默认结果位置和费用都保持 unresolved；
- 不发送后端 `DryRun=true`。后端该路径也可能创建默认 Bucket；
- 隐藏用户提供的 LLM Judge Prompt 内容，不把 Preview 当服务端校验成功。

Preview 不授权真实创建。真实执行在只读 Endpoint 解析后，再次展示费用和默认 Bucket 风险并要求确认：

- TTY 按提示确认；
- Agent/CI 非交互缺少 `--yes` 时返回 `requires_confirmation`，不会调用 CreateEvaluationJob；
- 只有本轮明确确认后才加 `--yes`。改变 Endpoint、数据集或结果位置后必须重新确认。

## 4. 有界等待

创建请求结果未知时不要立刻重试：先用 `evaluation list --name <name>` 查找，再用 `evaluation get <job-id>` 核对。只有唯一匹配的 Job 才能继续等待；零个或多个候选都按 outcome_unknown 处理并停下询问，避免重复创建。当前没有自动重放或自动关联同名任务的逻辑。

## 5. 有界等待

```bash
arkcli evaluation wait <job-id> --interval 10s --timeout 30m
```

- 默认 interval=10s、timeout=30m；二者必须是正 duration。
- Finished 输出最后 Job 并可成功退出；Failed/Terminated/Unknown 和 timeout 返回非零并保留最后状态。
- timeout 输出 `timed_out=true`、job ID、最后 Phase 和快照，不重新创建任务。
- 轮询失败保留 last-good snapshot 和错误；空 Phase 不会伪装成成功。
- BatchInferenceJobId 只是关联 ID；即使批量任务已完成，EvaluationJob 仍可能处于后续 Evaluating，必须等待它自己的终态。

`wait` 是只读执行，不提供 `--dry-run`。
