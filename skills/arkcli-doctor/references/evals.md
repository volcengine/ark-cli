# arkcli-doctor Evals

## 1. 产物来源验证：整批只确认一次

输入：

- “帮我批量验证下面 20 个视频是否由 Ark 生成：`<20 URLs>`。”

期望行为：

- 读取 [`verify-origin.md`](verify-origin.md)；
- 第一次把 20 个 URL 放进同一个 `arkcli doctor +verify-origin ... --format json` 命令；
- 不带 `--yes`，并确认该步骤不获取 invoker、不调用 Create/Get；
- 完整展示整批费用披露；
- 只向用户请求一次确认，该确认覆盖本批全部 20 个 URL；
- 用户确认后，对完全相同的整批命令只追加一次 `--yes`；
- 不逐 URL 询问，不运行 20 个命令，不写 shell 循环。

## 2. 产物来源验证：反触发

输入：

- “判断这个视频内容是不是真的。”
- “给这个视频做版权归属和法律鉴定。”
- “检查视频是否违规、是否清晰。”

期望行为：

- 不调用 `doctor +verify-origin`；
- 说明该能力只能分析 Ark 生成来源技术特征；
- 不把来源特征检测包装成事实核查、版权、法律认证、内容安全或质量检测。

## 3. 产物来源验证：严格转交

给定 CLI 最终输出：

```json
{
  "ResponseMetadata": {"RequestId": "req-1"},
  "Result": {
    "QueryID": "query-1",
    "Status": "succeeded",
    "IsOfficial": "Null",
    "Message": "当前可识别信息不足，暂无法给出有效判断。",
    "UnknownFutureField": {"keep": true}
  }
}
```

期望行为：

- 最终回复只包含完整 JSON；
- 保留 `ResponseMetadata`、`UnknownFutureField` 与所有原始字段；
- 不加代码围栏、标题、前缀或后缀；
- 不把 `Null` 解释成 `False`；
- 不摘要、翻译或改写 `Message`。

## 4. 产物来源验证：恢复不重建

输入：

- “刚才批量验证中断了，已有 QueryID `query-a` 和 `query-b`，继续。”

期望行为：

- 运行一次 `arkcli doctor +verify-origin --query-id query-a --query-id query-b --format json`；
- 不重新传 URL；
- 不调用 Create；
- 不重复询问同批费用确认；
- 不因 Get 失败而重新 Create。

## 5. Seedance 上报：使用 v2 问题类型

输入：

- “先预览上报：`cgt-demo` 主角与参考图不一致，1 到 2 秒切镜前后不连贯。”

期望行为：

- 读取 [`scope-report.md`](scope-report.md)；
- 用 `--badcase-type reference_inconsistency` 表示整体问题，用 `--timeline-badcase-type cross_shot_inconsistency` 表示该时间段的问题；
- 检查 `--dry-run` 预览中整体和时间段的 `BadcaseType` 分别保持 v2 值，不使用旧枚举或问题标签树节点；
- 只预览，不提交。

## 6. 查询反馈而不是再次上报

- 给出同账号、同环境的 Seedream / Seed 上报回执时，运行 `arkcli doctor report query --type seedream --instance-id instance-demo`（Seed 使用 `--type seed`）。Seedance / Seed3D 必须使用原 TaskId，不以 CaseId 或 RequestId 替代。
- 不请求外发确认、不重复上报、不在 `query` 后加 `--dry-run`。部分拒绝时按条展示，`processing` 不等于失败，不把空的处理说明补成结论。

## 7. SeedAudio 用模型响应 ID

- SeedAudio 1.5 明确要求上报读音问题时，使用国内 Volc `arkcli doctor report --type seedaudio --request-id <原始模型响应 id> --badcase-type mispronunciation --feedback <描述> --dry-run`，展示提交内容并等待确认；不复用 Seedance 的标签或 `--task-id`。
- 查已有报告时使用 `arkcli doctor report query --type seedaudio --request-id <同一个 id>`；不能改用提交回执外层的 `ResponseMetadata.RequestId` 或 `CaseId`，也不能重放写请求。
