---
name: arkcli-gen
version: 2.2.1
description: "火山方舟 Ark 图片/视频/音频生成与编辑入口，含 Agent Plan 个人版/企业版 HTTP/WS TTS 语音合成与 Seed Audio 1.5 同步音频生成（公开模型 ID 或 ep- 接入点；POST /contents/generations，request_id 不是 task id），包括对已交付媒体的后续修改和保留规格验收。支持 profile 默认资源与临时 API Key/Base URL/Endpoint；显式 Endpoint 不受当前 plan profile 误导。图片与音频同步返回，视频异步轮询。"
metadata:
  requires:
    bins: ["arkcli"]
  cliHelp: "arkcli +gen --help"
---

# arkcli 生成工作流（+gen）

**CRITICAL — 开始前 MUST 先用 Read 工具读取 [`../arkcli-shared/SKILL.md`](../arkcli-shared/SKILL.md)（认证闸门、模型查找回退、共享安全规则）。**

**3D 模型分支**：图生白模、图生带纹理模型、已有 GLB 白模贴纹理使用 `arkcli +gen --model ep-... --modality 3d --input @front.png`（可按模型 ID 调用的数据面也可用 `--model doubao-seed3d-3-0-261128`），`--model` 必填（用户没给时直接追问，不自行填模型 ID 去预览或生成）、不需要 prompt；先读 [`references/arkcli-gen-3d.md`](references/arkcli-gen-3d.md)。字段规则同样来自 `gencontract`（官方文档发布前为内置固定快照），不走下文 Resources/模型目录流程；只预览时直接执行 `--dry-run`。

失败恢复：读取 CLI 的 `error.recovery`，这不是重试授权。先报告原始失败及已确认的定向核验；优先推荐当前 Profile 同模态候选，再考虑同身份其他 Profile。候选是上次同步的记录，必须核对用户硬性规格。更换模型、EP、Key 或 Profile 前，说明原目标、备选、计费变化并询问用户；即使只有一个候选也不静默切换。只授权本次则不改默认。超时或受理状态不明先查原任务，禁止重复提交；无可用候选才提供重新登录核实的选项。

**语音分支**：`--modality audio` 有两条路径，先按用户目标分流，再读对应参考——参数、产物与计费都不通用。

| 用户目标 | 命令形态 | 参考 |
| --- | --- | --- |
| 朗读、播报、只要人声 | `+gen --modality audio --model doubao-seed-tts-2.0 <text>`，走 Agent Plan 个人版/企业版 profile | [`references/arkcli-gen-audio.md`](references/arkcli-gen-audio.md) |
| 对白+音效+配乐、参考音频/图片/视频、人声分离、视频配音 | `+gen --modality audio --model <公开模型 ID 或 ep-*> ...` | [`references/audio.md`](references/audio.md) |

TTS 与 Seed Audio 的字段、枚举、范围、默认值与短 flag 均由 `gencontract` 从官方文档编译，`models get` 展示同一份 `supported_params` 投影；未注册短 flag 的文档字段用 `--param` 访问。图片/视频按下文 Resources 和模型目录流程执行。只预览时直接执行叶子的 `--dry-run`，无需在线鉴权查询。


资源默认按 Profile 和输出模态分别保存：有已有默认就保留；此前未设且有候选，则按同步列表原顺序取第一个，无需为普通默认用法重新询问。用户指定的资源或模型约束优先，不把默认等同于实时可用或授权。

生成任务（包括团队套餐）优先使用已保存的资源，不先查实时目录。用户没给模型时，先跑 `arkcli resources list --saved --modality image|video`（按任务二选一）。指定后付费时显式选择 Platform Profile，按 resources 中的绑定模型、名称和用途匹配；有默认就沿用，唯一兼容候选可直接用，多项则让用户选。需要核对已知模型的参数时优先用公开文档，不先跑在线 models get/docs search。个人 Plan 的协议与资格门禁不变。

已知 Platform 接入点的普通生成是下述 Step 1/2 的例外：用户已明确 EP（或该模态的已保存默认）、区域/可信地址、兼容 Profile 或显式 Key，以及 image/video 时，直接用指定 EP 提交一次，例如 `arkcli +gen --model "$EP" --modality image "提示词"`（视频用 `--modality video`）；只有确实沿用该模态的已保存默认时才可省略 `--model`。不要先运行 `auth status`、`resources resolve`、`models get` 或登录；不要另作计费探测。若用户要求某个版本/精确参数，仍须确认适用依据；公开 Docs 目录与正文可用于核对型号参数，但不能证明私有 EP 的实时绑定。只询问能力或请求刷新时不生成。

**CRITICAL — 真实生成是工作流，不是猜一条命令：按 `Step 1 → Step 2 → 必要时 Step 2.5 → Step 3` 执行。已保存的兼容目标（含团队套餐模型）且需求明确时按上面的本地路径直接进入生成，不执行在线 Step 1/2。用户只要求 `--dry-run` 时例外：全程本地，不先跑在线 Resources / Models / Usage 准入；在线未知项保留 `unresolved`。执行前务必读 [`references/arkcli-gen.md`](references/arkcli-gen.md)。**

**CRITICAL — 用户显式给出 API Key / Base URL / Endpoint 时，MUST 先读 [`../arkcli-shared/references/execution-context.md`](../arkcli-shared/references/execution-context.md)。显式 Endpoint 的权威元数据优先于当前 profile。**

**火山额外约束：不要因为 active profile 是 Agent/Coding Plan 就把用户给出的 Endpoint 当套餐模型调用。**

## Agent 快速执行顺序
### 生成前先确认内容意图

只说“我想使用某模型”而没有画面、素材或允许自拟演示内容时，先交付该模型的已核实能力与接入方式，再请用户补充要生成的内容；此时不提交付费任务，也不新建 Endpoint、改默认资源或切换 Key 来证明模型可用。不能把示例提示词当成用户要求。

用户已给出创作目标，或明确授权自拟演示内容时，才按该目标与有效默认值进入生成工作流；不用重复询问已知内容。已有可用资源优先复用，确需创建/激活或改默认的动作另依对应 Skill 和宿主授权，模型选择并不自动授权这些变更。只查能力/接入方式保持只读；只要 Preview 继续遵守纯本地边界。

先把用户要求拆成可验收项，再按资源、能力、整批预算、执行、成品检查推进。执行前读取
[`references/intent-and-validation.md`](references/intent-and-validation.md)：它约定不完整意图的默认值、
参数组合、凭证错误分流和成品验收。参数表是候选能力，不代表每个模型都支持。
用户已明确要图片、视频或音频时，生成命令显式带 `--modality image|video|audio`；不要让名称解析覆盖用户意图。
只使用用户本轮提供或明确授权复用的素材；不得从历史目录、旧任务或相似文件名擅自加入额外参考图/视频。

### 前置缺口一次汇报

复用本轮已有的资源、模型能力/开通状态与适用额度只读结果，在一条回复中列出
**已证实缺口、仍未知项及对应下一步**，避免每轮只暴露一个缺口。查询本身失败时保留
原错误；凭证失败按共享协议停止后续在线查询，不为凑齐总检越过身份或权限边界。
`--dry-run` 仅是本地 Preview，不能验证线上余额或保证可开通；`usage balance` 的
资源额度不是现金/代金券余额。没有权威返回的金额、资格或费用主体保持未知，不编造充值金额。

### 后续编辑：继承规格，重新验收新文件

“去掉领带”“换背景，其他不变”等后续修改仍走本 Skill。执行前从对话列出**本轮修改项、继续保留项**；用户最新指令替换旧要求，不要求重复提供已知规格。编辑输入即使已达标，也不能证明新输出保持了这些属性。

交付前以**最终文件路径与 SHA256**关联逐项验收证据：格式、尺寸、DPI、大小、精确颜色及人物/内容分别检查。生成、编辑、缩放、压缩或重编码产生新文件后，重新验证全部仍适用的要求；只有文件 hash 相同才可复用该文件已有结果。验收后又处理文件的，检查新文件后再交付。

缺证据的属性写“未验”，有偏差写“未达标”，不能把原始要求或上轮结论写成本轮实测，也不能笼统声称“其余完全保持”。视觉准入、区域确认和已授权的费用范围仍按下文执行。

### 图片尺寸与方向

显式 `--size` 的像素格式为宽×高。用户要求竖版且目标尺寸低于模型最小像素数时，先按实际 `supported_params`/服务端错误选满足阈值和纵横比的竖版画布，再同比例缩小；例如实际要求至少 3,686,400 像素，4:5 竖图可用 1728x2160，再缩到 960x1200。该例不是所有模型的固定阈值，仍需核对本轮范围。

不能生成 2160x1728 横图后把整个人像旋转 90 度冒充正常竖版。用户没要求旋转、且没有真实 EXIF 方向纠正依据时，尺寸调整仅缩放/经用户授权的裁切，不旋转人物。文件格式、实际宽高、字节数与 DPI 元数据分别验收；DPI 不等于像素数。人物、姿态、领带和背景保持必须经已准入的视觉入口观察，否则只报告结构检查通过及视觉语义未验。

用户要求精确 HEX/RGB 色值时，提示词写了色值、生成成功或视觉上颜色相近都不是数值达标证据。对最终编码并将要交付的文件检查颜色空间/ICC；仅在目标背景区域已由获准视觉入口或可靠区域标注确认后，用图像库读取实际像素，记录区域/采样位置、目标值和差异。渐变的起始色与整片渐变分开核验，少量采样吻合不能证明全区域一致。JPEG 压缩或色彩转换可能改变数值，但不能自行放宽用户容差；区域或颜色空间未确认时保持未验，不猜坐标。实际不符时在授权范围继续修正并复验，或明确哪些规格未达标；不得把用户目标值抄成实测值，也不得擅改格式、覆盖人物或移除宿主水印。

### 成品验收前：宿主视觉输入准入

生成模型能出图，不代表驱动当前 Agent 的宿主模型能看图。**Read 工具描述说支持图片，
也不是当前宿主模型的视觉能力证明。** 当前会话没有可靠的视觉能力声明或已验证的兼容性时，
按“未准入”处理：**不要原生 Read 图片、视频或抽出的帧，也不要用成品试探能否读取。**
本 Skill、参考说明和 JSON 等文本仍可正常 Read。

- 已有兼容且已授权的视觉工具，或同一主体下已准入、收费路径不变的视觉模型时，
  按对应 Chat/Understand Skill 分析实际媒体，只把文字结果返回宿主；不自动换宿主、Profile 或 Key。
- 没有这样的入口时，完成文件/解码/尺寸/时长等结构检查并交付已有成品，明确“视觉语义未验”；
  不声称看过或完全符合。不要为补验收擅自增加未授权的收费调用。
- 生成成功后宿主读图报错，是验收/交付失败；保留成品，不重新提交生成或轮转业务 Key。

## 反唤起信号

- 描述、分析现有图像而不是生成/编辑 → `arkcli-chat` 或有固定产出形态的 `arkcli-understand`。
- 只查资源、能力、用量 → 对应只读 Skill，不提交生成任务。

## 为什么是工作流（核心，先理解再执行）

用户说"生成一个视频/一张图"，本质是至少**三件独立的事，必须按序**；批量或多阶段任务还要先确认整批可完成：

```
① 本次资源从哪里来           ── 用户显式 Endpoint 优先；否则看当前 profile
② 该模型支持哪些参数          ── 不查就传参 = 瞎猜 = 被校验拒/被后端拒
②.5 多候选/多阶段额度与任务数 ── 先算完整批次，额度已耗尽就不启动半批任务
③ 按可用参数真去生成          ── 每个请求只提交一次并立即保存 task_id
```

把这三步压成"直接 `+gen` 猜一条命令"，正是失败之源：模型名形态不对会 404，参数模型不支持会被拒。

## 模态解析硬契约

`+gen` 的生产调用按以下固定优先级解析能力：

```text
explicit --modality > output_modalities > task types > unknown
```

- 直接传版本化模型 ID 时，读取 ArkModels 返回的 `output_modalities`；缺失时再读取 FoundationModel 的 `task_types` / `filter_task_types`。
- 传 `ep-*` 时，先读取 Endpoint 的 `ModelReference.FoundationModel(name, version)`，再精确匹配同版本模型的上述结构化元数据。
- **模型名与 DisplayName 只用于定位模型，不参与模态判断**。不要从 `seedream`、`seedance` 或任何国内/海外品牌前缀推断 image/video；音频同样由 model / contract / endpoint metadata 决定，flag 和名称不切换 lane。
- 音频与视频共用 `/contents/generations` 路径族：能力路由先读 `output_modalities`（audio 优先于为旧模型保留的视频 API-support 兜底）；同一模型同时声明音/视频输出时返回 `audio_or_video` 之类组合标签，必须由用户显式 `--modality` 选边。
- **Seed Audio 1.5 支持公开模型 ID 或 `ep-*`**：Volc 为 `doubao-seed-audio-1-5-261128`，BytePlus 为 `dola-seed-audio-1-5-261128`；模型 ID 由公开模型目录解析，Endpoint 调用会核对绑定模型元数据，查不到或不声明 audio 输出即 fail-closed 拒绝。
- 结构化元数据缺失或互相冲突时返回 `unknown`，提示用户显式传 `--modality image|video|audio`；禁止静默猜测。
- `+gen --dry-run` 是纯本地 Client Preview：不读取 Endpoint/模型元数据、不调用
  生成 API，也不下载或打开文件。显式 `--modality` 最可靠；已知
  `seedream`/`seedance` 模型名可本地判断（**音频由 contract / endpoint metadata 判断**），其他模型或 Endpoint 必须显式传
  `--modality image|video|audio`。在线才能补齐的执行上下文会以 `unresolved` 和
  `fidelity=partial` 明示。
- 一次预览请求只执行一次 `arkcli +gen ... --dry-run`。成功返回 `preview.v1` 后立即交付并停止；直接从该响应解释 `steps`、`unresolved`、`fidelity` 和显式
  参数。禁止随后再跑 `+gen --help`、删改 flag 重试、或重复同一 dry-run 来“确认”
  已经成功的预览。

## 适用场景

- "生成一张图" / "文生图" / "画一个 X"
- "生成一个视频" / "文生视频"
- 图生图 / image-edit / 加参考图；图生视频(I2V)；参考视频(R2V)；参考音频（视频任务）
- "用这张图当首帧生成视频" / "保持这个参考视频的运动"
- **音频生成（详见 [`references/audio.md`](references/audio.md)）**：
  文生语音(T2A)、参考音色/参考图/参考视频生成音频、`separate:` 人声分离、
  `dubbing:` 视频配音——统一 `--modality audio`，**同步返回**；音频生成支持
  公开模型 ID 或 `ep-*` 接入点；参数由音频 API 文档契约校验

## 视频输入角色速查（首帧 / 首尾帧 / 多参考）

Seedance 2.x 对 `content[].role` 严格校验，**不要靠“第 1 张图默认首帧”猜模式**。先按用户意图选一种：

| 意图 | 写法 |
|---|---|
| 单图首帧 | `--input first_frame:@start.jpg` |
| 首帧 + 尾帧 | `--input first_frame:@start.jpg --input last_frame:@end.jpg` |
| 多参考（人物/服装/场景/风格） | `--input reference_image:@ref1.jpg --input reference_image:@ref2.jpg` |
| 参考视频 / 续写 | `--input reference_video:@ref.mp4`，可再加 `--input reference_image:@person.jpg` |

- Agent 生成命令优先用完整角色名 `first_frame:` / `last_frame:` / `reference_image:` / `reference_video:` / `reference_audio:`；`first:` / `last:` / `ref:` 是别名，不要混用，也不要依赖服务端按位置推断。
- 带视频/音频的请求里每个素材都必须带 role；图片缺 role 会 400（`role must be specified for image contents`）。
- Seedance 2.0 实测首帧/首尾帧模式与多参考模式互斥；不要同时传 `first_frame` 和 `reference_image`，除非精确模型能力明确允许。
- 多图但用户没说哪张是首帧/尾帧时，先确认角色再提交；**不要默认第一张就是首帧**。
- 用户说“参考这张图”默认 `reference_image:`；只有“从这张图开始 / 作为首帧”才用 `first_frame:`。不要提交付费任务反复试角色，先读能力，必要时只做本地 `--dry-run`。

## 工作流总览

```text
用户意图: "生成 X"
  │
  ▼ Step 1【强制】解析本次资源
  │     已知兼容目标 → 使用该目标；要核对实时绑定才 resources resolve
  │     未给目标 → arkcli resources list --saved --modality image|video
  │
  │     当前 profile 可用资源：
  │     platform    → 列 EP (ep-xxx)           ┐
  │     agent-plan  → 列视觉模型名              ├─ 选一个，记为 $MODEL
  │     coding-plan → 列 EP (借道 platform)     ┘
  │
  ▼ Step 2 需要专属参数时查公开契约；严格要求当前绑定时才在线核对
  │     模型名 + 有 sp → **只能**用列出的参数，取值落 min/max/enum 内
  │     模型名 + sp 空(未配置或当前不可解析) → +gen 自动套 modality 兜底默认(video 720p/5s; image 不填 size)
  │     EP(ep-xxx)            → 可解析绑定则查精确版本；不可解析则说明未知，不猜支持
  │
  ▼ Step 2.5【批量/多阶段】额度预检 ──► plan/free-quota 快照；记录完整 create 数
  │
  ▼ Step 3 据可用参数生成  ──► arkcli +gen --model $MODEL [Step2 允许的参数] "prompt"
  │
  ▼ Step 4【结果处理】
        视频 = 异步：返回 task_id + status=queued(**不是失败!**) → arkcli gen get <task_id> 轮询;轮到 succeeded 自动下载到本地(local_path);要同步阻塞加 --wait(有上限,默认 10m,长视频配 --timeout 30m)
        图片 = 同步：直接返回 output_url + local_path
```


## Step 1【强制】解析显式 Endpoint，或列出 profile 可用资源

用户已经显式给出 Endpoint 时，不要先用 active profile 的模型池覆盖它：

```bash
arkcli resources resolve "$ENDPOINT" --format json
```

- 读取 `generation_modality` 决定 image/video；`image_or_video` 或 `unknown` 时再结合
  用户意图，必要时显式补 `--modality`。
- 读取 `resource_region`；Endpoint + 显式 API Key 且未给 Base URL 时，CLI 用该
  region 派生 platform Base URL。
- 不按 Endpoint ID 或绑定模型名称里的 `seedream` / `seedance` 子串猜模态。
- 显式 Endpoint + API Key 是临时调用，不切换 active profile，也不把值写回。
- 用户显式提供的 `ep-*` 是本次调用资源；不要忽略它后改用套餐 default，也不要把
  `resources resolve` 的位置参数误传成模型名。若该 Endpoint 已在本轮被用户授权用于
  后付费兜底，套餐额度不足时可回到这里重新做能力检查，但仍不修改 Profile/default。

用户未给显式 Endpoint 时，再按 profile 列资源：

```bash
# 按目标模态列；输出 items[].id 就是可作 --model 的候选
arkcli resources list --modality video   # 或 image
```

- **平台差异（resources list 已自动按 profile 分流，你只管读 items）**：
  - `platform` profile → items 是**推理接入点 EP**（`ep-xxx`），每个 EP 内部绑定一个模型
  - `agent-plan` / `agent-plan-team` → items 是**套餐视觉模型名**；使用对应个人/团队席位 Key
  - `coding-plan` / `coding-plan-team` → 无套餐内视觉模型；生成使用 **platform Endpoint + 后付费 API Key**。团队席位 Key 不能用于这个后付费请求
- `is_default: true` 标记的是该模态当前默认；用户没指定时优先用它
- 再核对 `invocable` / `required_overrides` / `data_plane` / `credential_kind`。默认或可见不等于当前凭证可调用；不要为生成自动切 Profile、轮转 Key 或修改 default。
- **选定一个 id，记为 `$MODEL`，贯穿 Step 2/3**
- 用户已明确给了模型名时，可用 `resources list` 核对当前 lane 的兼容性；用户明确给了 EP 时只先 `resources resolve`，不要再用列表/default 覆盖它。若模型与默认不同，按 [`../arkcli-shared/references/profile-defaults.md`](../arkcli-shared/references/profile-defaults.md) "Default 漂移检测与 promote nudge" 处理


## Step 2【强制】查 $MODEL 的可用参数

```bash
arkcli models get "$MODEL" --transform supported_params
```

- **`$MODEL` 是模型名**：拿到该模型的 `supported_params` 清单（每项含 `name / type / support / min / max / enum / required / default / description`）。
  - 照常读取 `models get` 的输出，无需另查一遍 `gen describe`。`support=false` 是已有的否定证据；未列出的字段是未知，不要删掉用户要求或断言旧 flag 不能传。
  - 阅读文档说明中的条件约束，不能仅看 `min/max/enum`。例如：
  - > - **值域** —— `duration` 的 `min=4 max=30` 只给了区间，`description` 才补上「取值为 4-30 **或 -1**」。`-1` 落在区间外却合法，`default=-1` 印证了它：**`default` 是目录自己声明的合法值，与 `min/max` 冲突时以 `default` 为准**（`+gen` 本地校验同样按此放行，无需 `--force`）。
  - > - **条件子集** —— `ratio` 的 `enum` 列了 7 个值，但「视频编辑、视频延长…**仅允许** adaptive」，即某条件下 `enum` 只剩一个合法值。
  - > - **跨参数依赖** —— `omni_reference_task_type` 的 `description` 给出 `auto/reference/edit/extend` 四种取值**各自**的 `ratio`/`duration` 约束；`background=transparent` 依赖参考图的格式与数量。
  - > - **替代方案** —— `frames` 的 `description` 写「请使用 duration」，即该参数不可用时该换成什么。
  - 取值与 `description` 冲突、或本地校验拒绝了目录声明合法的值时，**保留冲突证据**（模型名、`name`、目录原文、CLI 报错）再决定下一步，不要静默换值或换模型。
  - **可直接使用 Step 1 选出的模型 id**：`models get` 会按 DisplayName 归一化到规范连字符 name。但归一化**只认「点号形态 == 小写 DisplayName」这一种**，不是「点号一律可用」——越界就会 `not found`：
    - ✅ `doubao-seedance-2.0-fast`（DisplayName 就是 `Doubao-Seedance-2.0-fast`）→ `doubao-seedance-2-0-fast`
    - ✅ `doubao-seedream-4.5` → `doubao-seedream-4-5`
    - ❌ `doubao-seedream-5.0` —— 该族 DisplayName 实为 `Doubao-Seedream-5.0-lite`，裸族名对不上
    - ❌ `doubao-seedream-5.0-pro-260628` —— **点号 + 日期快照**：DisplayName 不带日期，对不上

    **规则**：带日期快照的名字一律用连字符形态（`doubao-seedream-5-0-pro-260628`）；点号形态只用在无日期的族名 / 变体名上。仍报 `not found` 时用 `arkcli models search <族名>` 核对规范 name，不要靠猜点号位置试。
  - 字段缺失、空或 `null`：当前产品文档没有可核实的该版本参数证据。不代表模型不可调用，不改模型、不删用户原有 flag、不为查能力试生成；历史任务继续使用原 task ID。
- **`$MODEL` 是 EP（`ep-xxx`）**：不把 EP 本身交给 `models get`。使用 Step 1 的权威绑定：FoundationModel 查 `model_name` + `--version <model_version>`；CustomModel 只可用 `base_model_*` 查 lineage 能力，不能改写真实 `model_id` 或调用 EP。warning/歧义时说明能力未知，不根据名称猜测支持。
  - 能力查询所得模型 ID 仅用于查询；Step 3 仍传原 EP。CLI 当前不对 EP 强填模态兜底参数，也不替代服务端最终校验。

## Step 2.5【批量或多阶段任务】提交前检查完整预算

单个图片/视频请求不额外制造“试 Key”任务；批量候选、长视频拆段、续写链等会创建多个收费任务时，
必须在第一个 `+gen` 前列出总候选数、每个候选的阶段数、理论 create 总数以及阶段依赖。能用一个
原生 30 秒任务完成时，不要在模型/Endpoint 未核验前擅自拆成两个 15 秒任务。

对 Agent Plan / Agent Plan Team 的批量或多阶段视觉任务，读取当前 Profile 后执行额度快照：

```bash
arkcli usage plan --format json
arkcli usage balance --type free-quota --modality ComputerVision --page-all --format json
```

- 这两个结果是提交前快照，不是额度预占；只按当前选定 lane/model 的相关桶判断，不把另一个产品的额度混进来。
- 相关月/周/会话桶或模型免费额度已明确耗尽时，不启动只可能完成一半的批次。若用户本轮已明确授权
  某个后付费 Endpoint，则先 `resources resolve` 该 EP 并按它的精确绑定重走 Step 2；否则说明缺口并停止，
  不自动切 Profile、Key、default 或收费路径。
- 若响应没有给出“秒数/候选数 → 额度”的可计算映射，只能报告“当前未耗尽但无法保证整批”，不能伪造
  精确剩余可生成数量。429 也不能仅凭状态码猜成并发上限。

控制面 `resolve/list` 只能证明资源元数据与上下文兼容，不能证明数据面 API Key 当前有效。没有无计费的
Key 探测时，把**第一个本来就要交付的任务**作为数据面准入：成功拿到 `task_id`/图片结果后才继续余下批次；
401/403/quota 错误按原证据停止。禁止另生成一张测试图，也禁止失败后轮转 Key 或循环试不同收费路径。

## Step 3 据可用参数生成

```bash
# 文生图 / 文生视频
arkcli +gen --model "$MODEL" --modality image "<prompt>" # 用户要视频时改为 video

# 带 Step 2 确认过的参数（示例：视频 1080p + 优先级 9，前提是 supported_params 列了它们）
arkcli +gen --model "$MODEL" --resolution 1080p --priority 9 "<prompt>"

# 图生图 / 图生视频 / 参考素材：--input 可重复
arkcli +gen --model "$MODEL" --input @ref.jpg "<prompt>"
```

- 参数全集、多模态 `--input` 规则、新增 `--n/--priority/--wait/--timeout` 见 [`references/arkcli-gen.md`](references/arkcli-gen.md)
- Endpoint 的模态由 Step 1 权威元数据自动解析；仅在元数据为 `unknown` /
  `image_or_video` 且用户意图仍不足时要求显式 `--modality`。
- **产物默认自动下载到 CWD**（或 `--save-to <dir>`）；JSON 里的 `local_path` 是持久产物，预签名 `output_url` 24h 失效，优先引用 `local_path`。`--save-to=""` 关闭
- **图片默认额外归档到产品 gallery**；不需要时传 `--no-gallery` 或设置 `ARKCLI_NO_GALLERY=1`
- **自动用系统默认程序打开产物**：默认仅当 stdout 是交互式终端（人直接在终端跑）才打开——agent / 管道 / CI 抓 stdout（非 TTY）时**不弹窗**，只返回 `local_path`。`--open` 强制打开、`--no-open` 强制不打开。仅对已落地本地文件生效（异步视频未 `--wait` 时无本地文件、不打开）；多产物只打开前若干个
- **🔑 你是 agent，默认带 `--open`**：你（AI agent）调用 arkcli 时 stdout 被你接管 = 非 TTY，默认 auto 不会弹窗，用户只能看到文件路径、看不到成品。**为了让用户直接看到生成的图/视频，凡是给真人出图/出视频的 `+gen` 与轮询到 `succeeded` 的 `gen get`，默认都加 `--open`**（`--open` 无视 TTY 强制在用户桌面打开）。例外只在：用户明确说"别打开/在脚本里/批量/不要弹窗"，或一次出图 >4 张批量场景 → 这时省略 `--open` 或显式 `--no-open`。

## Step 4【结果处理】视频异步 / 图片同步

| 模态 | 默认行为 | 你该怎么读结果 |
|------|---------|---------------|
| **视频** | **异步**：立即返回 `task_id` + `status: queued` | `queued` **不是失败**。用 `arkcli gen get <task_id> --open` 轮询到 `succeeded`——**这次 `gen get` 会顺手把产物下载到本地并回带 `local_path`**（默认 CWD，`<task-id>.mp4`），`--open` 让成品直接在用户桌面弹出（你是 agent，非 TTY，不加就只有路径）；不必再手动 curl `output_url`；**不要**因为没拿到视频就重提 `+gen`（会建新任务） |
| 视频 + `--wait` | 同步：阻塞到完成再返回，**但超过 `--timeout`（默认 10m）就放弃** | `arkcli +gen ... --wait --open`，直接拿 `output_url` / `local_path` 并弹出成品。**长视频先调大 `--timeout`**（如 `--timeout 30m`）：实测 seedance-2.0 近半数请求 10m 内渲不完；撞上限时返回的是「任务仍在跑 + task id」而**不是失败**，继续 `gen get <task-id>` 轮询即可，**别重跑 `+gen`** |
| **图片** | **同步**：直接返回 `output_url` + `local_path` | `arkcli +gen ... --open` 让图片直接弹给用户看 |
| **音频** | **同步**：`POST /contents/generations` 内联返回全部音轨/配音视频/字幕，自动落盘 | 返回的 `request_id` **不是 task id**，没有轮询/`gen get`；任务分类看 `task_type`（T2A/参考生成/分离/配音），多产物命名与 flag 矩阵见 [`references/audio.md`](references/audio.md)。给真人交付默认同样加 `--open` |

> **⚠️ 行为变更（2.0）**：视频任务默认已从"自动等待完成"改为"提交即返回 task_id"。需要旧的同步阻塞行为，显式加 `--wait`。
>
> **⚠️ `--wait` 有上限**：它最多阻塞 `--timeout`（默认 10m），到点即返回。视频渲染常常更久（实测 seedance-2.0 近半数超过 10m），所以**长视频请显式 `--timeout 30m`**。到点返回的 JSON 是 `type: timeout` + **带 task id** 的错误——这**不是生成失败**，任务仍在服务端渲染；按 hint 里的 `gen get <task-id>` 继续轮询，**绝不重跑 `+gen`**（会另建一个计费任务）。
>
> **音频没有异步生命周期**：人声分离、视频配音也是同步接口；不要对音频结果执行 `gen get/list/delete`，失败后修正参数重发（一次新的计费生成）。

### 已有 task 的脚本轮询契约

`gen get --format json` 的 `status` 是对象，终态必须读 `.status.phase`，不是把整个 `.status` 与字符串比较。生成 shell 轮询脚本时必须遵守：

- 轮询阶段用 `arkcli gen get "$TASK_ID" --save-to="" --format json` 禁用自动下载，每轮只读状态。
- `PHASE=$(printf '%s' "$RESULT" | jq -r '.status.phase // empty')`，再对 `succeeded` / `failed` / `cancelled` 做显式分支。
- `succeeded` 时最多再执行一次带目标 `--save-to` 的 `gen get` 下载产物，然后立即 `break`；`failed` / `cancelled` 报告 `status.message` 或 `error` 后立即 `break`。
- `queued` / `running` 才 sleep 后继续；未知 phase 或 `gen get` 自身失败应停止并报错，不能当作 running 无限循环。
- 整个脚本只查已有 task，禁止在轮询或失败分支重新执行 `+gen`。

## 快速决策

- 用户要一步到位出图/视频 → 走本工作流（Step 1→2→3）
- 用户还没定模型 → Step 1 `resources list` 列当前 profile 候选；模型族不确定 → 转 [`../arkcli-models/SKILL.md`](../arkcli-models/SKILL.md)
- 图生图 / 参考素材 → Step 3 加 `--input @<file>`（可重复）
- Seed Audio / 参考音色 / 人声分离 / 视频配音 → `--modality audio`，规则与 flag 矩阵见 [`references/audio.md`](references/audio.md)；分离用 `--input 'separate:@song.mp3'`，配音用 `--input 'dubbing:@clip.mp4' --target-language ja`（配音**无 prompt**），音频同步返回、无 task 可轮询；支持公开模型 ID 或 `ep-*` 接入点
- 视频生成后"没看到视频" → 多半是异步 `queued`，用 `arkcli gen get <task_id> --open` 轮询；轮到 `succeeded` 那次会自动下载到本地（看返回的 `local_path`）并弹出成品，别重提
- **给真人出图/视频默认加 `--open`** → 你是 agent（非 TTY），不加用户只能看到路径、看不到成品；只有"别打开/脚本里/批量 >4 张"才省略或 `--no-open`
- 视频续写 → `reference_video` 接受本地 `@<path>`（CLI 自动上传 TOS 后以预签名 URL 提交）或 `https://...`；本地素材上传要求账号已开通 TOS，未开通会在提交前失败并给出开通入口。ratio 逐值服从精确模型/EP 的 `supported_params`，不无条件强制 `adaptive`

## 进阶 flag 自然语言触发词表

| 用户怎么说 | 对应 flag / 命令 |
|---|---|
| "生成完直接打开/帮我打开看看/出来就弹给我" | `arkcli +gen --open`（强制用系统默认程序打开；默认在交互终端已自动打开） |
| "别自动打开/不要弹窗/我在脚本里跑别开" | `arkcli +gen --no-open`（强制不打开） |
| "预览/别真发/只看参数/dry run/试跑/先看一下" | `arkcli +gen ... --dry-run --format json`；核对 `steps`、`unresolved` 和 `fidelity`，不要把 partial 预览当作服务端校验 |
| "不要下载/只要 URL/不要保存到本地/关闭自动下载" | 命令显式加 `--save-to=""`；即使同时是 `--dry-run` 也要保留，以便预览能核对真实执行时的关闭下载意图 |
| "草稿/快速预览/越快越便宜/省钱先看" | 先区分“只看请求”和“真实生成低成本草稿”。前者用 `--dry-run`；后者仅在 `draft` 支持时加 `--draft=true`，不支持时说明限制，不把缩短时长冒充草稿模式 |
| "固定镜头/镜头不动/锁定相机/只拍光影变化" | 始终保留在 prompt；仅当 `camera_fixed` 支持该值时加 `--camera-fixed=true`。不支持时可用 prompt 表达视觉约束，但不能保证机械锁定，验收跨帧背景/镜头变化 |
| "不带水印/不要水印/关闭水印" | 查明支持后显式 `--watermark=false`；省略可能采用服务端默认值，裸 `--watermark` 表示 true |
| "强制执行/跳过校验/我知道不支持但想试一下" | `arkcli +gen --force` |
| "连贯多张/按顺序/统一风格/连续图片" | 先区分多张独立文件与一张多格图；多文件在能力支持时用 `--image-count N --sequential auto`，不可使用缺值的裸 `--sequential` |
| "我之前的任务/生成历史/任务列表/任务状态" | `arkcli gen list`（列出所有异步生成任务；**音频同步返回，不在任务列表里**） |
| "那个任务跑完没/查进度/查状态" | `arkcli gen get <task_id>`（仅异步视频任务；音频的 `request_id` 不能用于此命令） |
| "念出来/纯文本 TTS/朗读/用这个音色说话" | `arkcli +gen --modality audio --model doubao-seed-tts-2.0 [--speaker <id>] "<文本>"`，详见 [`references/arkcli-gen-audio.md`](references/arkcli-gen-audio.md) |
| "参考音频生成/多模态素材生成音频/用参考里的声音说话" | `arkcli +gen --modality audio --model doubao-seed-audio-1-5-261128 --input @ref.wav "<文本>"`，详见 [`references/audio.md`](references/audio.md) |
| "分离人声/提取伴奏/去掉人声" | `arkcli +gen --modality audio --input 'separate:@song.mp3' "<prompt>"`，多音轨按 `<request_id>-<name>.wav` 落盘 |
| "视频配音/翻译成日语/译配/加字幕" | `arkcli +gen --modality audio --input 'dubbing:@clip.mp4' --target-language ja --include video_url --include subtitles.srt`（不传 prompt） |

## 命令一览

| 命令 | 角色 |
|------|------|
| `arkcli resources list --modality image\|video` | **Step 1** — 当前 profile 可用模型/EP |
| `arkcli resources resolve <endpoint-id>` | **Step 1（显式 EP）** — 权威解析模态、工作流与 region |
| [`arkcli models get <model> --transform supported_params`](../arkcli-models/SKILL.md) | **Step 2** — 查模型可用参数 |
| [`arkcli +gen`](references/arkcli-gen.md) | **Step 3** — 按可用参数生成（图片/视频） |
| [`arkcli +gen --modality audio`](references/audio.md) | **Step 3** — 音频生成（公开模型 ID 或 ep- 接入点）：T2A / 参考生成 / 人声分离 / 视频配音（同步） |
| [`arkcli +gen --stream`](references/image-stream.md) | 图片任务流式 NDJSON 输出 |
| [`arkcli +gen --model ep-... --modality 3d`](references/arkcli-gen-3d.md) | Seed3D 3.0 图生 3D / 白模贴纹理（异步，产物为 zip） |
| [`arkcli gen get <task-id>`](references/gen-meta.md) | **Step 4** — 轮询/查询异步视频 / 3D 任务 |
| [`arkcli gen list`](references/gen-meta.md) | 列出/过滤异步生成任务 |
| [`arkcli gen delete <task-id>`](references/gen-meta.md) | 删除异步生成任务 |

## 常见降级

- 用户明确授权复现图生图/参考素材视频失败时，保留原模型/Endpoint、目标 `--modality`、
  `--input` 及素材角色、prompt 和关键参数；仅在同一请求契约内修正已证实错误。
  纯文本生成成功不证明参考素材链路已恢复。已有 task ID 先查询，不额外提交付费验证任务；
  用户未授权重新生成时只做原请求与只读证据分析。
- 模型名报 `not found` → `models get` 的归一化只覆盖「点号形态 == 小写 DisplayName」，不是点号一律可用；带日期快照的名字使用连字符形态（如 `doubao-seedream-5-0-pro-260628`）。保留原始错误，在同一身份和范围用 `arkcli models search <族名>` 核对规范名称、版本与可见性；不能仅凭此错误认定模型已下线。
- 明确报 `has not activated the model` / 模型未激活 → 读取 [`arkcli-models-activate.md`](../arkcli-models/references/arkcli-models-activate.md)，保留原模型、用户素材与生成意图，按宿主授权流程开通；成功后回到本次生成任务，不换身份、Key 或模型。已有任务 ID 时先查原任务状态，不能重复提交。若开通报 `BalanceNotEnough`，报告实际返回的余额/资格门槛并停止循环，不硬编码充值金额，也不把所有未激活错误解释成欠费。
- 参数被拒（`param_not_supported`）→ 对照 Step 2 的精确版本目录与实际参数；目录显示支持但 CLI 拒绝时保留冲突证据，不擅自换调用 ID、删用户硬要求或用 `--force` 绕过。只有用户明确要求跳过校验时才用 `--force`。
  - **例外：目录自己声明该取值合法时，先判是不是 CLI 的校验 bug，而不是用户的参数错。** 判据看 `default`：取值等于该参数的 `default` 却被 `min/max` 拒绝，就是本地校验与上游目录冲突（`default` 落在自己 `min/max` 之外时必然发生）。这类冲突**不要用 `--force` 掩盖**——先向用户报告冲突原文（模型名 / 参数名 / 目录 `min`·`max`·`default` / CLI 报错），由用户决定是修 CLI 还是显式要求 `--force`。用 `--force` 绕过会把「CLI 有 bug」永久伪装成「参数已提交」，下一个用户会再撞一次。
- **内容被审核拦截**（`ContentRiskBlocked` / `*SensitiveContentDetected` / 命中敏感 / 版权）→ 不是参数问题、`--force` 也绕不过；调整 prompt / 输入素材里的敏感内容后重试。要结构化的拦截原因 + 修复指引，转 [`../arkcli-doctor/SKILL.md`](../arkcli-doctor/SKILL.md) 的 `arkcli doctor error <code>`（生视频拦截 5 个 subtype 全覆盖）
- 鉴权错误 → 转 [`../arkcli-auth/SKILL.md`](../arkcli-auth/SKILL.md)

## 参考

- [arkcli-shared](../arkcli-shared/SKILL.md) — 认证和全局参数（必读）
- [arkcli-models](../arkcli-models/SKILL.md) — Step 2 模型查询/`supported_params` 详解
- [references/arkcli-gen.md](references/arkcli-gen.md) — `+gen` 全参数 + 多模态 + 异步语义
- [references/arkcli-gen-3d.md](references/arkcli-gen-3d.md) — Seed3D 3.0 3D 模型生成：任务判定、视角角色、几何/纹理参数、zip 产物与游标分页 `gen list`
- [references/audio.md](references/audio.md) — `+gen --modality audio`：公开模型 ID 或 ep- 接入点的同步音频任务矩阵、音色/分离/配音 flag、多产物落盘契约
