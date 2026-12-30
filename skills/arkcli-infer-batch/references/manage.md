# 查询、等待与管理批量推理任务

## 命令

```bash
# 列表与筛选
arkcli infer batch list --page-number 1 --page-size 100 --format json
arkcli infer batch list --phase Running --phase Queued --name <fuzzy-name> --format json
arkcli infer batch list --model <name> --model-version <version> --format json
arkcli infer batch list --custom-model-id <cm-id> --format json
arkcli --page-all --page-limit 10 infer batch list --format json

# 指定任务
arkcli infer batch get <job-id> --format json
arkcli infer batch wait <job-id> --interval 5s --timeout 1h

# 名称与描述；至少提供一个字段，显式空 description 表示清空
arkcli infer batch update <job-id> --name <new-name>
arkcli infer batch update <job-id> --description ""

# 生命周期
arkcli infer batch stop <job-id>
arkcli infer batch resume <job-id>
arkcli infer batch retry <job-id>
arkcli infer batch delete <job-id>
```

## 输出解释

- 以 `Id` 作为后续操作目标，不使用名称猜测唯一任务。
- `Status.Phase` 是当前状态，`Status.Message` 可能包含失败原因。
- `RequestCounts.Total/Completed/Failed` 必须一起解释。`Failed > 0` 表示需要进一步检查输出；不得把 `Completed` 直接翻译成全部成功。
- `InputFileTosLocation` 和 `OutputDirTosLocation` 仅提供位置。没有下载和校验内容时，不宣称结果完整。
- 可选的 CompletionWindow、ExpireTime、LaunchTime 未返回时保持未知，不补 0 或当前时间。
- `--page-all` 聚合输出中 `PageNumber` 固定为 1，`Items` 是跨页聚合结果；不要把它误读为单页响应或实际抓取页数。

## 结果下载与通知

结果约定路径：

```text
{OutputDirTosLocation}/{job-id}/output/results.jsonl
{OutputDirTosLocation}/{job-id}/error/errors.jsonl
```

`infer batch` 本身不下载文件。使用 TOS CLI 时，`get` 返回 bucket 名称，而 `bytedcli tos` 需要数字 bucket-id：

```bash
bytedcli tos list-objects --bucket-id <id> --prefix '<output-prefix>/<job-id>/'
bytedcli tos download-object \
  --bucket-id <id> \
  --key '<output-prefix>/<job-id>/output/results.jsonl' \
  --output results.jsonl
```

`infer batch` 也没有内置 webhook、飞书或邮件通知。主动通知可由 `wait` 包装：

```bash
arkcli infer batch wait <job-id> --interval 10s --timeout 6h && <notify-command>
```

等待超时只表示本地等待结束，不会停止服务端任务；继续用同一 ID 执行 `get/wait`。

## 等待与失败恢复

- `wait` 是只读轮询，不会停止或重试任务。默认 interval=5s、timeout=1h，二者必须大于 0。
- Completed 返回成功；Failed、Terminated、超时返回非零并保留最后任务快照。自动化脚本必须同时读取 stdout 的 `outcome/final_phase/job`，不能只看进程退出码。
- 轮询错误、上下文取消和超时不会取消服务端任务。使用同一 ID 继续 `get/wait`。
- Stop/Resume/Retry/Delete 都是独立写操作，各自需要当前操作的明确确认；非交互执行时 `--yes` 只授权该次操作。
- Stop/Resume/Retry/Delete 的响应异常时先 `get` 回读，不自动重放。生命周期资格和状态限制以公开 API 为准。
- Delete 只针对用户明确指定的终态任务；先复述 ID、状态和删除影响，再取得确认。Preview 和之前的创建确认都不能复用为删除授权。

## Preview 边界

Update/Stop/Resume/Retry/Delete 支持叶子级 `--dry-run`，用于查看本地请求计划。List/Get/Wait 本身是只读执行，不注册 `--dry-run`；不要伪造该 flag。
