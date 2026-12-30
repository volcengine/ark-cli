---
name: arkcli-experience
version: 1.0.0
description: "Volc 免登录体验中心与模型广场匿名目录：用户未登录、未实名、未开通模型或明确要求“免登试用”“游客目录”“体验中心有哪些模型能试”时使用。阶段一提供 `arkcli experience models list`（体验中心匿名目录）、匿名 `arkcli models list/search/get`（模型广场公共目录）与匿名 `arkcli models performance rank/trend/input-length`（公共性能榜单）；不创建 API Key、不部署 Endpoint、不发送付费推理。当前不提供 `+run` 或 guest 作品库，不要调用未实现命令。"
metadata:
  requires:
    bins: ["arkcli"]
  cliHelp: "arkcli experience --help"
---

# arkcli-experience

**CRITICAL — 开始前 MUST 先用 Read 工具读取 [`../arkcli-shared/SKILL.md`](../arkcli-shared/SKILL.md)。**

本 Skill 只负责 **Volc 免登录（游客）目录发现**。它复用方舟控制台前端的匿名设备身份机制：首次需要设备身份时从匿名身份服务领取一个 `web_id` 并持久化，再以加密后的 `x-web-id` 访问公共控制台免登目录。阶段一不发送推理、不创建配额记录，仅写入本机设备状态文件 `device/web-id.json`，不写用户作品文件。

## 何时使用

- 用户明确说“没登录 / 免登 / 游客 / 不消耗账号”想看体验中心能试哪些模型。
- 用户未登录或尚未开通模型，想先浏览模型广场公共目录。
- 用户问“有哪些图片/视频/文本模型可以免登体验”。

## 反唤起信号

- 用户要正式调用模型 / 生成图片视频 / 语音合成：按 `arkcli-shared` 路由到 `arkcli-gen`、`arkcli-chat`、`arkcli-understand`；本 Skill 不能替代。
- 用户给的是 Endpoint `ep-...` 或要求部署 / 创建 Endpoint：路由到 `arkcli-infer-endpoint` / `arkcli-deploy`。
- 用户要模型广场完整账号可见目录、价格、限流或权益：属于登录后的 `arkcli-models` 能力；匿名模式拿不到账号级计费/限流字段。
- 当前阶段没有 `experience +run`、`experience products ...` 命令；用户要求实际发送体验请求时，明确说明二期免费池能力尚未提供，不要伪造命令或改用付费接口。

## 命令选择

| 用户目标 | 命令 | 说明 |
|---|---|---|
| 浏览体验中心游客可试模型 | `arkcli experience models list --format json` | 运营 `ToDNonLoginListData` 白名单内的模型；支持 `--modality`、`--scene`、`--keyword` |
| 浏览模型广场公共目录（免登录） | `arkcli models list --format json` / `arkcli models search [keyword] --format json` | Volc 无有效控制面凭证时自动走公共模型广场免登目录 |
| 查看公共模型详情 | `arkcli models get <id> --format json` | 匿名模式只返回目录详情；账号级 `pricing` / `rate_limit` 不返回 |
| 查看公共模型性能榜单 | `arkcli models performance rank/trend/input-length ...` | Volc 未登录时自动走公共性能榜单；不含账号级价格/限流 |

执行前先读 [`references/commands.md`](references/commands.md)。身份、凭据与失败语义读 [`references/identity-and-quota.md`](references/identity-and-quota.md)。作品管理边界读 [`references/products.md`](references/products.md)。

## 执行守卫

1. 先判断是否需要设备身份：`experience models list` 会按需领取/读取 web_id；`models list/search/get` 与 `models performance` 的模型广场匿名读取不领取 web_id。
2. 不要读取浏览器 Cookie、不要生成/伪造 `x-web-id`、不要把 web_id 或加密值输出到 stdout/stderr、不要写入日志或 Skill 回复。
3. 已有登录凭证但过期时，保持账号身份并提示恢复登录；不要静默降级成游客。
4. 未登录且用户只要求“看看有哪些模型”时，直接查目录；不要先弹 `auth login`，不要创建 API Key、Endpoint、额度记录。
5. 目录可见只代表可发现，不代表一定允许发送；实际发送属于阶段二，当前停止在目录结果。
