# 3D 模型生成（Seed3D 3.0）

`arkcli +gen` 提交 Seed3D 3.0 异步任务：输入视角图（可选再加一个 GLB 白模），输出 3D 模型 zip 压缩包。
纯后付费：使用用户**显式提供**的模型 ID 或 Endpoint 与 API Key，不替用户挑 Endpoint，不按 EP 名推断版本。

先读取 `../SKILL.md` 和 `../../arkcli-shared/SKILL.md`。用户显式给出 API Key / Base URL / Endpoint 时，再读
`../../arkcli-shared/references/execution-context.md`。

> 字段、枚举、范围与任务规则来自 `gencontract`。官方文档发布前它是内置固定快照（`gen describe --modality 3d`
> 可查看），模型正式发布后以官网文档为准；服务端报错以服务端为准。用户明确要求跳过本地校验时才加 `--force`。

## 路由

- 接入点（后付费 Platform / 临时 API Key 必须用这种）：`--model ep-... --modality 3d`；`--modality 3d` 只做一致性声明，本地直接走 3D。不传时 CLI 查询控制面 EP 绑定的模型来判定。
- 公开模型 ID：`--model doubao-seed3d-3-0-261128` 由合约识别为 3D，无需 `--modality`；仅适用于可直接按模型 ID 调用的数据面，Platform 数据面会要求改用 `ep-...`。
- `--model` 必填：profile 不保存 3D 默认资源。用户没给模型 ID 或 Endpoint 时**直接追问**，不要自行填入公开模型 ID（或任何 EP）去跑 `--dry-run` 或真实生成。
- 临时 API Key + `ep-...` 时同时传 `--base-url`，否则 CLI 需要查询控制面拿 EP 区域。

## 三类任务（由输入自动判定）

| 任务 | 输入 | 关键参数 | 产物 |
|---|---|---|---|
| 图生白模 | 1–6 张视角图 | `--texture=false`；`--geometry-quality`（缺省时 CLI 补 medium） | 无纹理模型 |
| 图生带纹理模型（默认） | 1–6 张视角图 | `--geometry-quality`（缺省 medium）；`--resolution 4k\|8k`（默认 4k） | 带纹理模型 |
| 白模贴纹理 | 1–6 张视角图 + 1 个 GLB 白模 | `--resolution 4k\|8k`；`--preserve-uv` | 带纹理模型 |

有 `mesh:`（或 `.glb`）输入即为白模贴纹理；否则 `--texture=false` 为图生白模，其余为图生带纹理。3D 不接受文本 prompt。

## --input 角色

| 前缀 | 线上 role | 说明 |
|---|---|---|
| 无前缀图片 / `front:` | `front_view` | 主参考视图，**必传**；不必是物体正面，选最希望准确还原的视角 |
| `back:` `left:` `right:` `top:` `bottom:` | `back_view` 等 | 以主参考视图为基准的其他视角，可选，每个视角最多 1 张 |
| `mesh:`（或无前缀 `.glb`） | `mesh_to_texture` | 待贴图白模，最多 1 个，只支持 GLB URL |

- 多张图都不带前缀会全部按 `front_view` 处理并因视角重复报错，补充视角必须带前缀。
- 图片：URL、本地 `@path`（自动上传 TOS）、`tos://` 或 `data:image/<格式>;base64,...`；jpeg/png/webp/bmp/tiff/gif，单张 < 30 MB，宽高比 [0.4, 2.5]，边长 [300, 6000] px，请求体 ≤ 64 MB。
- 白模：GLB，< 200 MB，推荐面数 300～200 万、上限 350 万，文件内 mesh 不超过 30 个；本地文件会上传 TOS，**不能** `--inline-local`。
- 本地文件上传需要已登录且开通 TOS 的 profile；只有 API Key 时请改传 https URL。
- 视频的 `first:` / `last:` / `ref:` 前缀在 3D 下会被拒绝。

## 参数

| flag | 线上字段 | 适用 | 取值 |
|---|---|---|---|
| `--texture` | `texture` | 图生白模/带纹理 | 默认 true；`--texture=false` 为图生白模 |
| `--geometry-quality` | `geometry_quality` | 图生白模/带纹理（必填，CLI 缺省补 medium） | low / medium / high / xhigh / ultra |
| `--geometry-detail` | `geometry_detail` | 档位 high/xhigh/ultra | smooth / micro（默认 micro） |
| `--face` | `face` | 图生白模/带纹理 | low [1万,50万]、medium [3万,100万]、high [3万,200万]、xhigh [150万,250万]、ultra [200万,350万] |
| `--resolution` | `texture_resolution` | 带纹理 / 白模贴纹理 | 4k（默认）/ 8k |
| `--preserve-uv` | `preserve_uv` | 白模贴纹理 | 沿用白模 UV；白模无有效 UV 时服务端会重新生成 |
| `--output-format` | `file_format` | 全部 | glb（默认）/ obj / usd / usdz / fbx / 3mf；`stl` 仅图生白模 |

通用参数沿用：`--service-tier`（仅 default）、`--safety-id`、`--execution-expires-after`（3600–259200 秒）、`--priority`（0–9）、
`--callback-url`、`--param <字段>=<json>`（合约内字段，同样校验）、`--extra-body`（绕过校验）、`--wait`、`--timeout`、`--save-to`。
图片/视频专用参数（`--duration`、`--ratio`、`--size`、`--seed` 等）在 3D 下直接报错。

## 执行

```bash
# 仅预览：零网络，核对 payload、task_type、warnings、unresolved
arkcli +gen --model ep-xxx --modality 3d --input @front.png --dry-run --format json

# 图生带纹理（默认）
arkcli +gen --model ep-xxx --modality 3d --input @front.png --input back:@back.png --resolution 8k

# 图生白模，输出 STL
arkcli +gen --model ep-xxx --modality 3d --input @front.png --texture=false \
  --geometry-quality high --geometry-detail micro --face 1500000 --output-format stl

# 白模贴纹理（接入点），保留 UV
arkcli +gen --model ep-xxx --modality 3d --input @front.png --input mesh:https://.../model.glb --preserve-uv
```

- 默认提交即返回 `task_id`；`queued` 不是失败。用 `arkcli gen get <task_id>` 轮询，成功那次自动下载。
- `--wait` 阻塞到完成，超过 `--timeout`（默认 10m）返回「仍在运行 + task id」，继续 `gen get`，**不要重跑 +gen**。
- 终态：`succeeded` / `failed` / `cancelled`（仅 queued 可取消）/ `expired`（超过 `execution_expires_after`）。
- 任务 ID 有效 7 天；Get / List 只能查最近 7 天。

## 结果

- 产物是 **zip 压缩包**，包内模型格式即 `file_format`；下载为 `<task-id>.zip`，不自动解压、不自动打开、不进图库。
- 产物 URL 24 小时有效、最多下载 100 次，优先使用 `local_path`。
- `file_format` / `geometry_quality` / `texture_resolution` 是服务端实际生效值，`usage.geometry_tokens` / `texture_tokens`
  是几何、纹理分项计量（分别计费），`raw` 原样保留服务端返回体。读取位置随命令不同：
  - `+gen --format json`：在 `task` 字段下（`task.file_format`、`task.usage.*`、`task.raw`），顶层另有 `kind` / `task_id` / `local_path`。
  - `gen get --format json`：扁平任务对象，直接读顶层（`kind`、`file_format`、`usage.*`、`raw`、`local_path`），没有 `task.` 前缀。
- 旧版 Seed3D 1.x/2.x 任务同样可用 `gen get` 查询并下载 `file_url` 产物；旧 `subdivisionlevel` 不能换算成
  3.0 的 `geometry_quality + face`，不要替用户换算。

## 任务列表（gen list）

Seed3D 3.0 只支持新版游标分页 List：

```bash
arkcli gen list --modality 3d --model ep-xxx --limit 20 --status queued,running
arkcli gen list --modality 3d --model ep-xxx --after <上一页 last_id>
```

- `--model` 必须是接入点 ID；`--status` 可逗号分隔多个；`--order desc|asc`。
- 返回 `items`（即 `data`）、`first_id` / `last_id` / `has_more`；`has_more=true` 时把 `last_id` 作为下一次 `--after`。
- 不支持 `--page-num` / `--page-size` / `--task-id`，也不返回 `total`。

## 不在本次范围

- 白模拆件（拆分/补全/精修）为二期能力，CLI 尚未提供。
