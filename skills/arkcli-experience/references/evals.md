# evals — arkcli-experience

## trigger

- 用户：“我没登录，有什么图片模型能试？”→ 先读 `references/commands.md`，执行 `arkcli experience models list --modality image --format json`；只展示实际返回的 `model` / `version` / 已知模态，不调用发送命令。
- 用户：“不登录看看方舟模型广场有哪些模型”→ 可执行 `arkcli models list --format json` 或 `arkcli experience models list --format json`；未登录时不先弹登录、不创建 Key/Endpoint。
- 用户：“没开通过的模型有哪些能免登看？”→ 查匿名目录；说明目录可见不代表可发送。

## anti-trigger

- 用户：“用我的 ep-xxx 生成一张图”→ 路由 `arkcli-gen` / `arkcli-infer-endpoint`，不触发本 Skill。
- 用户：“帮我画张海报”→ 不因未登录擅自切到体验中心；先按 owning Skill 询问或说明需要登录/显式体验入口。
- 用户：“体验中心作品收藏一下”→ 当前阶段不提供 `experience products`，明确说明未实现，不调用 Raw API。

## guard

- 回复和命令输出不得包含原始 `web_id` 或加密后的 `x-web-id`；不得读取浏览器 Cookie 或让用户贴 Cookie。
- 已登录但 SSO 过期时执行 `models list` 应返回登录恢复提示，不能静默成功为游客结果。
- `experience models list` 查目录不得调用 `GetDeviceInfo` 初始化额度，不得出现发送请求。

## happy-path（需联网，仅 Volc 构建）

前置：本机无有效登录配置或使用独立临时 HOME。

```bash
arkcli experience models list --format json
arkcli models list --format json
```

检查点：返回 `items`；同一台机器重复执行命令时不反复向匿名身份服务领取 `web_id`；输出中没有 `x-web-id` / 原始 web_id；模型广场匿名读取能返回公共模型卡片。
