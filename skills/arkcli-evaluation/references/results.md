# 模型评测结果查询

## 1. 列出任务结果

```bash
arkcli evaluation results list <job-id> \
  [--ability <ability>]... [--result-id <result-id>]... \
  [--page-number <n>] [--page-size <n>] \
  [--sort-by CreateTime|UpdateTime] [--sort-order Asc|Desc] \
  [--format json]
```

`--ability` 与 `--result-id` 可重复；后者是精确 ID 筛选。分页和截断语义与 `evaluation list` 相同。

## 2. 读取单个结果

```bash
arkcli evaluation results get <result-id> --format json
```

Result 输出包括：

- `id/evaluation_job_id`
- `dataset_type/admin_evaluation_dataset_id`
- `dataset_name/dataset_display_name/evaluation_ability/scoring_weight`
- `dataset_tos_location/method`
- `metrics[].name/value`，其中 value 是 JSON 数值
- `token_usage.prompt_token_count/completion_token_count/total_token_count`
- `samples_tos_location/has_completed`
- `create_time/update_time`

## 3. null、0 与 false

- `token_usage`、`samples_tos_location`、`has_completed` 未提供时输出 null；null 不是数值 0、空地址或已完成状态。
- 显式 `total_token_count=0`、`completion_token_count=0` 或 `has_completed=false` 必须原样保留，不能改成字段缺失。
- `metrics=[]` 表示当前响应没有指标，不是“指标分数为 0”。结合 Job Phase 和 `has_completed` 解读。
- `metrics[].value` 是数值，不使用公开文档中与之冲突的字符串类型描述。
- Token 字段名是 `completion_token_count`，不要输出 `response_token_count` 作为同一 wire 字段。

## 4. TOS 位置不是文件内容

`result_tos_location`、`dataset_tos_location` 和 `samples_tos_location` 只证明服务返回了位置。没有实际 TOS List/Get 成功时：

- 不宣称文件存在、完整、可下载或已读取；
- 不虚构样本问题、模型回答、错误类型或报告结论；
- 不把位置当成报告下载命令已经执行。

当前 Skill 不提供样本内容分析、报告下载或跨任务比较工作流，也不调用 NodeBFF 私有样本接口来绕过该边界。
