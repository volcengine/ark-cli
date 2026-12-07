# 模型评测任务查询

## 1. 列出任务

```bash
arkcli evaluation list \
  [--phase <phase>]... [--name <text>] [--description <text>] \
  [--id <text>] [--custom-model-id <cm-id>]... \
  [--model <name> [--model-version <version>]] \
  [--page-number <n>] [--page-size <n>] \
  [--sort-by CreateTime|UpdateTime] [--sort-order Asc|Desc] \
  [--format json]
```

- `--phase`、`--custom-model-id` 可重复。
- `--model` 与 `--custom-model-id` 互斥；`--model-version` 必须搭配 `--model`，且可重复使用以匹配多个版本。
- `--id/--name/--description` 是公开 API 的模糊筛选，不要把它描述成精确 Get 的替代品。
- 公开 ListEvaluationJobs 不支持 EndpointIds、全文搜索、时间范围或 Phase/Endpoint 排序。不要调用私有 BFF 补这些能力。
- 默认页码 1、每页 100、按 CreateTime Desc 排序。手动页码必须 >=1，每页 1-100。

需要完整清单时使用全局分页：

```bash
arkcli --page-all evaluation list --format json
# 有界拉取：
arkcli --page-all --page-limit 10 evaluation list --format json
```

`truncated=true` 表示拉取上限使 items 少于服务端 total_count；不能把该结果当全量。

## 2. 读取单个任务

用户给出明确 job ID 且只要求该任务时，直接执行：

```bash
arkcli evaluation get <job-id> --format json
```

不要先扫描全部任务、切换 Profile/Project 或查询其他账号。失败时保留原始错误与 request ID；用户未授权扩大范围时停下。

Job 输出包括：

- `id/name/description`
- `model_reference`、`endpoint_id`
- `status.phase/phase_time/retry_count/message`
- `inference_type/batch_inference_job_id`
- `result_tos_location`
- `project_name/tags/create_time/update_time`

公共 Job 响应不返回完整 DatasetFormat、EvaluationDatasets、推理参数或裁判 Prompt。不要根据创建文档或本地猜测补齐。

`batch_inference_job_id` 只是跨域关联 ID。只有实际调用对应批量推理只读命令并成功后，才能报告该批量任务状态；打印 ID 本身不是跨域闭环。

## 3. 状态解释

已知中间态包括 Creating、Queueing、Preprocessing、Inferencing、BatchInferencing、BatchInferenced、Evaluating、Pausing、Paused、Running、Terminating、TerminatingInferencing。已知终态为 Finished、Failed、Terminated、Unknown。

- Finished 只说明 Job 到终态，不自动证明每个 Result 都有指标或样本文件。
- Failed/Terminated/Unknown 保留 `status.message` 和最后状态，不改写成成功。
- `evaluation wait <job-id>` 提供有界等待，不要手写无限轮询或重复创建任务；具体退出和 timeout 语义读取 [`create.md`](create.md)。
