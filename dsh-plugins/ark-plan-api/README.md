# @volcengine/ark-plan-api

A [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) cordis plugin that registers Volcengine Ark model provider routes on the native `llm-pi-ai` adapter. After install and an API key, Ark Agent Plan, Coding Plan and postpaid models appear directly in DSH's model picker — no extra configuration beyond pasting the key.

The plugin also survives a profile that already declares providers of its own (including one written by `arkcli helper configure deepseek-harness`): DSH replaces a row's whole `config` when a later layer patches it, so the routes are re-added through the settings layer when the bundled defaults get replaced. See [Interactions with your own provider config](#interactions-with-your-own-provider-config).

火山方舟模型路由插件。在 DSH 原生模型选择器中注册方舟 Agent Plan、Coding Plan 与后付费模型路由；安装后填入 API Key 即可使用。

插件也兼容「profile 里已有你自己的 provider」的场景（包括 `arkcli helper configure deepseek-harness` 写入的配置）：DSH 在后续层 patch 同一行时会整段替换 `config`，因此当内置默认值被替换时，插件会通过 settings 层把缺失的路由补回来。见 [与你自己的 provider 配置共存](#interactions-with-your-own-provider-config--与你自己的-provider-配置共存)。

## Features / 功能

- **Agent Plan** — `doubao-seed-evolving`, `doubao-seed-2.1-pro`, `deepseek-v4-pro` and more via the Agent Plan endpoint.
- **Coding Plan** — Coding-optimized models for both cn-beijing and BytePlus regions.
- **Postpaid (后付费)** — Direct pay-as-you-go access to Ark foundation models.
- **Native picker integration** — All providers show up alongside built-in ones in **Settings → Models**, no model IDs to memorize.
- **OpenAI-compatible wire protocol** — The same data-plane endpoints ArkCLI's own `helper configure deepseek-harness` writes, so tool use, vision and streaming work out of the box.
- **Works next to your own providers** — A profile-level `llm-pi-ai` patch no longer hides the Ark routes; the plugin re-adds what is missing without touching your entries.

## Install / 安装

### From npm (recommended / 推荐)

```sh
npx -y @deepseek-ai/dsh plugin --profile web add @volcengine/ark-plan-api
```

### From GitHub Release

```sh
npx -y @deepseek-ai/dsh plugin --profile web add https://github.com/volcengine/ark-cli/releases/download/dsh-plugins%2Fv0.1.1/ark-plan-api.tgz
```

### Via awesome-dsh-plugin registry

```sh
npx -y @deepseek-ai/dsh plugin --profile web add volcengine/ark-cli#ark-plan-api
```

### From a local clone (development / 开发用)

```sh
npx -y @deepseek-ai/dsh plugin --profile web add ./dsh-plugins/ark-plan-api
```

Restart DSH after install, then open **Settings → Models**, pick an Ark provider and paste your API key. Each route reads its key from a separate env var (see table below); the Models UI writes the key to the correct name automatically.

安装后重启 DSH，打开 **Settings → Models**，选择 Ark provider 并粘贴 API Key。每条路由从独立的环境变量读取密钥（见下表），Models 设置页会自动写入对应变量。

## Providers / 提供的模型路由

| Route ID | Purpose / 用途 | Base URL | API Key Env | Fetch models |
|---|---|---|---|---|
| `ark-agent-plan-cn` | Agent Plan (cn-beijing) | `https://ark.cn-beijing.volces.com/api/plan/v3` | `ARK_AGENT_PLAN_CN_API_KEY` | ✗ (no `/models` route) |
| `ark-coding-plan-cn` | Coding Plan (cn-beijing) | `https://ark.cn-beijing.volces.com/api/coding/v3` | `ARK_CODING_PLAN_CN_API_KEY` | ✓ |
| `ark-coding-plan-byteplus` | Coding Plan (BytePlus/海外) | `https://ark.ap-southeast.bytepluses.com/api/coding/v3` | `ARK_CODING_PLAN_BYTEPLUS_API_KEY` | ✓ |
| `ark-cn` | Postpaid API 后付费 (cn-beijing) | `https://ark.cn-beijing.volces.com/api/v3` | `ARK_CN_API_KEY` | ✓ |
| `ark-byteplus` | Postpaid API 后付费 (BytePlus/海外) | `https://ark.ap-southeast.bytepluses.com/api/v3` | `ARK_BYTEPLUS_API_KEY` | ✓ |

Wire protocol is `openai-completions` on Ark's OpenAI-compatible data plane — the endpoints ArkCLI's `helper configure deepseek-harness` writes for the same plans. The protocol choice is also what makes **Fetch available models** work: DSH's discovery sends `x-api-key` for `anthropic-messages` routes and `Authorization: Bearer` for the OpenAI protocols, and Ark's `/models` listing only accepts the bearer form. Discovery then calls `{baseURL}/models`.

协议为 `openai-completions`，即 ArkCLI `helper configure deepseek-harness` 为同类套餐写入的 OpenAI 兼容数据面地址。选择该协议同时修好了「获取可用模型」：DSH 对 `anthropic-messages` 路由只用 `x-api-key` 发现模型，而 Ark 的 `/models` 只接受 `Authorization: Bearer`；改用 OpenAI 协议后，模型发现请求 `{baseURL}/models` 并携带 Bearer。

Agent Plan 没有 `/models` 列表端点，因此该路由的「获取可用模型」会返回 404；这不影响使用——插件已内置 Agent Plan 的模型清单，直接在模型选择器里选即可。

## Interactions with your own provider config / 与你自己的 provider 配置共存

DSH composes a profile from patch layers (bundle layers → your profile's `cordis.patch.yml` → launcher) and a patch **replaces the whole `config`** of the row it targets instead of deep-merging it. So if your profile already contains

DSH 会按层合并 patch（bundle 层 → 你的 profile `cordis.patch.yml` → launcher 层），而对同一行的 patch 会**整段替换**该行的 `config`，不做深合并。因此如果 profile 里已有

```yaml
- id: llm-pi-ai
  config:
    providers:
      my-gateway: { ... }
```

then a bundle-level patch on that row loses, and every bundled route disappears silently. `arkcli helper configure deepseek-harness` writes exactly such a row, so this is the normal case, not an edge case.

则 bundle 层对同一行的 patch 会被覆盖，插件内置的路由会静默消失。注意 `arkcli helper configure deepseek-harness` 写的正是这一行，所以这是常见情况。

This plugin handles it: at boot, and after every config reload, it checks the composed `llm-pi-ai` config and merges any missing Ark route into your profile layer through the settings service — the layer that wins. Your own providers are never modified, and nothing is written at all when the routes are already composed.

插件会处理这种情况：启动时以及每次配置重载后，检查合成后的 `llm-pi-ai` 配置，把缺失的方舟路由通过 settings 服务合并进你 profile 的那一层（也就是最终生效的层）。你自己的 provider 不会被修改；如果路由已经生效，则完全不写任何文件。

A route is only added when no existing provider already points at the same base URL, so an `arkcli-coding-plan` provider you configured yourself is not duplicated by `ark-coding-plan-cn`.

只有当现有 provider 都没有使用同一 base URL 时才会补写，因此你已配置的 `arkcli-coding-plan` 不会被 `ark-coding-plan-cn` 重复添加。

Because the bundled routes are plugin-managed once merged, they are not removable from the Models page; to drop them, remove the plugin.

合并后的内置路由由插件管理，无法在模型页单独删除；如需移除请卸载插件。

## Requirements / 前置条件

- DSH ≥ 0.1.0
- Node.js ≥ 22.19.0 (ships with DSH)
- A Volcengine Ark API key with access to the corresponding endpoint

## License

Apache-2.0 © 2025-2026 Beijing Volcano Engine Technology Co., Ltd.
