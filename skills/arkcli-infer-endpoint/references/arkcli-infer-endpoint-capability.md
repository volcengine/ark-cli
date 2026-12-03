# arkcli infer endpoint capability get

查询一个模型支持哪些推理部署形态（在线接入点 / share-service / batch / PTU / scale-tier / fallback 等）。这是创建 Endpoint 的**固定前置步骤**：先确认模型可部署、哪些参数域合法，再谈创建参数；不能跳过，也不能等 `create` 报错再回头补查。

## Usage

```bash
arkcli infer endpoint capability get (--model <name> [--version <version>] | --custom-model-id <cm-id>)
```

## Flags

| Flag | Type | Description | Required |
|------|------|-------------|----------|
| `--model` | string | 基础模型名（如 `doubao-seed-1-6-flash`）；与 `--custom-model-id` 互斥 | 二选一 |
| `--version` | string | 模型版本，配合 `--model` 使用 | No |
| `--custom-model-id` | string | 自定义模型 ID（`cm-xxx`）；与 `--model` 互斥 | 二选一 |

`--model` 与 `--custom-model-id` **互斥且必传其一**：两个都不传或两个都传都会被本地拒绝。按模型来源自动选择，不靠试错：

- 用户给的是公共基础模型名 → `--model`（有版本再配 `--version`）。
- 用户给的是 `cm-*` → `--custom-model-id`。**自定义模型的 rpm/tpm、modality、部署形态可能不同于基础模型，不能把基础模型的 capability 套到自定义模型上。**

## 输入边界

- `ep-*` 是 Endpoint ID，**不是**本命令的输入。用户拿 `ep-*` 问"底层模型/能力"时，先用 [`arkcli resources resolve`](../../arkcli-resources/SKILL.md)（或 `arkcli infer endpoint get <ep-id>`）解析出绑定的模型引用，再按解析结果调用本命令。不要把 `ep-*` 传给 `--model`。
- 本命令是只读查询；查询失败（鉴权、模型不存在、网络）原样报告，不把"未知"当"可部署"，不为让流程继续而直接创建。

## 返回值

```json
{
  "model_reference": {"foundation_model": {"name": "...", "model_version": "..."}},
  "supported_methods": ["share_service", ...],
  "capabilities": {
    "share_service": true,
    "model_unit": false,
    "batch_inference": false,
    "provisioned_throughput_unit": false,
    "scale_tier": false,
    "batch_inference_job": false,
    "scale_tier_full_access": false,
    "provisioned_throughput_unit_v2": false,
    "endpoint_fallback": false
  }
}
```

- `supported_methods`：为 true 的部署形态列表，是判断"能不能建在线接入点、哪些创建参数合法"的直接依据。
- `capabilities`：完整布尔位图，用于逐项核对。

## 示例

```bash
# 基础模型：查部署形态
arkcli infer endpoint capability get --model doubao-seed-1-6-flash

# 基础模型 + 指定版本
arkcli infer endpoint capability get --model doubao-seed-2-0-pro --version 260215

# 自定义模型：用 --custom-model-id，不是 --model
arkcli infer endpoint capability get --custom-model-id cm-my-sft-model
```

## 与创建流程的衔接

- raw CRUD 路径：模型唯一确定后先执行本命令，确认部署形态后再 `arkcli infer endpoint create ... --dry-run` 预览；用户催促"直接建"也不跳过本步骤。
- 普通创建路径（`+deploy`）：同样作为创建前置，由 [`arkcli-deploy`](../../arkcli-deploy/SKILL.md) 在复述确认前执行。
- 语音模型（TTS / ASR 等）不适用本流程：arkcli 当前不支持为其创建 Endpoint，转 [`arkcli-models`](../../arkcli-models/SKILL.md) 做广场发现说明。

## 参考

- [arkcli-infer-endpoint](../SKILL.md) — infer endpoint 能力概览与创建参数契约
- [arkcli-infer-endpoint-create](arkcli-infer-endpoint-create.md) — 创建 Endpoint
- [arkcli-resources](../../arkcli-resources/SKILL.md) — 把 `ep-*` 解析为底层模型引用
