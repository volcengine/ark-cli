# experience 命令参考（阶段一）

执行前确认本机存在 `arkcli experience --help`。旧版本没有该入口时说明版本限制，不要拼 Raw API 替代。

## `experience models list`

```bash
arkcli experience models list --format json
arkcli experience models list --modality image --format json
arkcli experience models list --scene GenChat --keyword seed --format json
```

参数：

- `--modality`：可选，`text | image | video | audio | 3d`。优先按模型输出模态过滤；没有 hydration 数据时先按任务标签精确推断输出模态，无任务信号时再回退到领域标签精确匹配。
- `--scene`：可选，`GenChat | GenImage | GenVideo | Gen3D | Voice`，透传给公共控制台 `ListExpModels`。
- `--keyword`：可选，本地按模型名、版本、展示名、描述、vendor、领域、任务类型模糊过滤。
- 全局 `--format json|table|wide`。

命令只读：仅按需领取并缓存 `web_id`，不写入其他本机状态或作品文件；查目录不调用 `GetDeviceInfo`，不发起推理。

JSON 业务数据（位于统一输出信封 `data` 中）：

```json
{
  "items": [
    {
      "model": "doubao-seedream-5-0",
      "version": "260128",
      "model_id": "doubao-seedream-5-0-260128",
      "display_name": "Seedream 5.0",
      "description": "…",
      "vendor_name": "ByteDance",
      "domains": ["image"],
      "task_types": ["image-generation"],
      "modalities": { "input": ["text", "image"], "output": ["image"] }
    }
  ]
}
```

`modalities` 来自 `Hydrate.Fields=[ModelSignals]` 的 `input_modalities` / `output_modalities`，后端未返回时省略该字段。列表可见不保证真实发送成功；阶段一不提供发送命令。

## 匿名模型广场

以下命令在没有可用控制面凭证时自动走 Volc 公共模型广场免登目录：

```bash
arkcli models list --format json
arkcli models search <keyword> --format json
arkcli models get <model-id> --format json
arkcli models performance rank --format json
arkcli models performance trend --model <model@version:deployment> --format json
```

匿名模式返回公共 `CardView` / 详情投影与公共性能榜单；`models search` 使用公共 CardView 目录，不做账号级 `ArkModels` 富化；`models get` 不调用账号级价格、权益、限流接口，因此 `pricing` / `rate_limit` 为空。需要这些账号字段时先恢复登录。

## 尚未提供的命令

阶段一没有 `experience +run`、`experience products list/get/favorite/delete`。用户要求实际体验或作品管理时说明当前版本只支持目录发现，不要创建占位调用。
