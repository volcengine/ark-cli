---
name: arkcli-infer-batch
description: 使用 ArkCLI 创建、查询、等待和管理批量推理任务（BatchInferenceJob）。用户提到批量推理任务、离线批处理、批量 JSONL、任务进度、失败请求、停止/恢复/重试/删除批任务或 bij-* 时使用。不负责批量推理 Endpoint 的创建或生命周期。
---

# ArkCLI 批量推理任务

先读取 [`../arkcli-shared/SKILL.md`](../arkcli-shared/SKILL.md)，遵循认证、输出、安全、Client Preview 和二次确认规则。

## 适用场景

- 使用基础模型或自定义模型创建批量推理任务。
- 列出、筛选、读取和有界等待 BatchInferenceJob。
- 更新名称/描述，停止、恢复、重试或删除任务。
- 读取 Total/Completed/Failed 请求计数，定位输入对象与输出目录。

## 反唤起信号与领域边界

- 用户要创建、启动、停止或删除的是 **批量推理 Endpoint / 接入点**，转 [`../arkcli-infer-endpoint/SKILL.md`](../arkcli-infer-endpoint/SKILL.md)；Endpoint 的 `BatchOnly=true` 与 BatchInferenceJob 是两种不同业务资源。
- 只查询模型是否支持批量推理，转 [`../arkcli-models/SKILL.md`](../arkcli-models/SKILL.md) 或 Endpoint capability 查询，不创建任务。
- 只查询批量价格，转 [`../arkcli-pricing/SKILL.md`](../arkcli-pricing/SKILL.md)。
- 不要把 Raw API、Console 私有 Search 或 Inner API 当成本域默认入口。

## 执行顺序与守卫

1. 执行 `arkcli auth status`，认证失败时转 [`../arkcli-auth/SKILL.md`](../arkcli-auth/SKILL.md) 按 shared 规则恢复。BatchJob 是控制面资源，不消费数据面 `--api-key/--base-url` 覆盖。
2. 读取目标叶子的 `--help`。基础模型创建使用 `--model + --model-version`；自定义模型使用 `--custom-model-id`，两者互斥。**不要把 `ep-*` 当本域模型输入。**
3. 创建支持两种输入：`--input-local <file.jsonl>` 会自动上传到当前 profile 的项目 TOS 桶；`--input tos://bucket/object-key` 使用已有 TOS 对象，此时必须同时提供末尾带 `/` 的 `--output-dir tos://bucket/prefix/`。二者互斥。使用 `--input-local` 且未给 `--output-dir` 时，CLI 会生成同级输出目录并准备好 TOS 目录标记；不要把本地路径原样发送给后端。
4. 创建前先执行 `infer batch create ... --dry-run`，读取本地 `preview.v1`。Preview 零网络、零写入，不证明模型已开通、TOS 存在、账号有权限或服务端接受请求。
5. 用户要求真实创建时，复述模型、输入、输出、CompletionWindow 与费用风险，取得本轮明确确认后再执行。`--yes` 只授权当前创建，不自动授权模型开通；模型开通仍走共享独立闸门。
6. 创建成功只证明 API 返回了任务 ID。继续用 `get` 或 `wait` 观察，不能仅凭 ID 宣称完成。
7. 停止、恢复、重试和删除分别需要当前操作的明确确认；Preview 不授权写入，Agent 不得自行添加 `--yes`。
8. 当前源码与 Preview 通过不代表当前产品的线上 Action 已开放；实际可用性以当前 Region、账号的 API 结果为准。

## 状态、结果与恢复

- 已知终态为 `Completed`、`Failed`、`Terminated`；`Terminating` 不是终态，未知新状态不能被当作成功。
- `wait` 默认每 5s 轮询、总时限 1h。超时或轮询失败会保留最后快照；使用原 ID 继续 `get/wait`，不要重新创建。
- Create 请求超时或响应缺 ID 时，结果未知。先用 `list` 按名称、模型和输入位置核查，不直接重放创建。
- Resume/Retry 的结果未知时先 `get` 原任务，不盲放写请求。
- `Completed` 仍可能有 `RequestCounts.Failed > 0`。必须报告 Total/Completed/Failed；只有数据支持时才说全部成功。
- 结果约定位于 `{OutputDirTosLocation}/{job-id}/output/results.jsonl`，错误位于 `{OutputDirTosLocation}/{job-id}/error/errors.jsonl`。输出目录位置只证明定位信息，不证明文件已下载、完整或内容正确；下载后仍需实际校验。
- `infer batch` 没有内置结果下载或主动通知。下载使用 TOS 工具（如 `bytedcli tos list-objects` / `download-object`）；通知需在 `wait` 成功后由脚本、飞书 webhook 或平台通知订阅完成。

## 参考

- 创建与 Preview：[`references/create.md`](references/create.md)
- 查询、等待与生命周期：[`references/manage.md`](references/manage.md)
- 维护者评测：[`references/evals.md`](references/evals.md)

只加载当前任务需要的 reference。
