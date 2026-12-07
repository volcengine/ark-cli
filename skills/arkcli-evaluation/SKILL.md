---
name: arkcli-evaluation
description: 使用 ArkCLI 创建、查询并等待模型评测任务与结果，支持 ChatInference + 运行中 Endpoint + TOS UserDataset 的创建流程，以及任务筛选、状态、评测指标、Token 用量和样本 TOS 位置查询。用户提到模型评测、EvaluationJob、EvaluationResult、评测分数、发起或查看评测任务时使用；当前不覆盖 BatchInference、更新、终止、删除、报告下载或样本内容分析。
---

# ArkCLI 模型评测

先读取 [`../arkcli-shared/SKILL.md`](../arkcli-shared/SKILL.md)，遵循认证、输出、安全、Client Preview 和二次确认规则。

## 能力范围

```bash
arkcli evaluation create ... --dry-run
arkcli evaluation create ... --yes
arkcli evaluation list
arkcli evaluation get <job-id>
arkcli evaluation wait <job-id>
arkcli evaluation results list <job-id>
arkcli evaluation results get <result-id>
```

- `create` 当前只支持 **ChatInference + 运行中的 Endpoint + TOS UserDataset**，支持本地 Preview 和有界等待。
- `list/get/results list/get` 分别查询 EvaluationJob/EvaluationResult。
- BatchInference、MLP、预置数据集发现、本地文件自动上传、update/terminate/delete 不在当前产品面；不要根据 OpenAPI Action 名猜命令。
- 不自动转 Raw API、Inner API、Console `/api`、ArkBFF SearchEvaluationJobs 或 NodeBFF 样本接口。
- 不读取普通 Dataset 生命周期来替代模型评测结果；`ds-*` 不是本命令的任务 ID 或创建输入。
- 样本分析、报告下载、日志和任务对比超出当前产品面时，明确说明边界，不虚构结果。

## 执行守卫

1. 这些命令属于**控制面**，使用 SSO/STS。先执行 `arkcli auth status`，认证失败按 shared 恢复；不要传数据面 `--api-key` / `--base-url`。
2. 执行前用目标叶子的 `--help` 核对当前安装版本。只读 list/get/results/wait 不支持 `--dry-run`；只有 `evaluation create` 支持本地 Client Preview。
3. 只读查询可直接执行，但不得为了“确认有没有任务”改调创建或后端 DryRun。
4. 创建可能产生推理费用，且未指定结果目录时服务端可能创建默认 TOS Bucket。Preview 不联网，真实创建必须另行明确确认。
5. `Result` 缺失、null、非法分页或查询失败不是空集。只有成功响应中的 `total_count=0` 且 `items=[]` 才能报告没有任务/结果。
6. 未分页拉完时只描述已读取范围。`--page-all` 配合全局 `--page-limit` 时，若输出 `truncated=true`，必须说明结果被上限截断，不能宣称全量。

## 按任务加载 reference

- 创建、Preview、确认和等待：[`references/create.md`](references/create.md)
- 搜索任务、筛选和读取状态：[`references/jobs.md`](references/jobs.md)
- 读取指标、Token 用量和样本位置：[`references/results.md`](references/results.md)
- 维护者回归场景：[`references/evals.md`](references/evals.md)

只加载当前问题需要的 reference。

## 反唤起信号

- 精调任务 `mcj-*` 的状态、日志、指标或产物：使用 [`../arkcli-train-finetune/SKILL.md`](../arkcli-train-finetune/SKILL.md)，不要与 EvaluationJob 混用。
- 只查询公共模型目录或部署 Endpoint：分别使用 [`../arkcli-models/SKILL.md`](../arkcli-models/SKILL.md) 或 [`../arkcli-infer-endpoint/SKILL.md`](../arkcli-infer-endpoint/SKILL.md)。
- 只管理 Dataset：使用 [`../arkcli-datasets/SKILL.md`](../arkcli-datasets/SKILL.md)。
- 用户要求 BatchEvaluation、停止或删除评测时，不要复用 finetune 或 Endpoint 写命令冒充完成。
