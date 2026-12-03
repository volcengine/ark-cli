# +gen --modality audio（Seed Audio 1.5）

> **前置条件：** 先阅读 [`../arkcli-shared/SKILL.md`](../../arkcli-shared/SKILL.md) 了解认证、全局参数和安全规则。

音频生成（T2A / 参考音频生成 / 人声分离 / 视频配音）的执行层文档。模型解析、能力检查、
预算预检仍按 [`../SKILL.md`](../SKILL.md) 的 Step 1 → 2 → 3 执行；参数字段、枚举、
范围和 task role 由 `gencontract` 从公开 `generate-audio-api.md` 加载，本页补充 CLI 任务语义
与多产物落盘约定。

`+gen --help` 中的 Seed Audio 短 flag 也由同一份 contract 生成。没有专用短 flag 的
文档化字段可继续用 `--param <field>=<json>` 传入，并仍走 contract 的枚举/范围/互斥校验；
不要维护第二份手写参数清单。`models get` 展示同一份 `supported_params` 投影。

> **⚠️ 音频是同步接口**：`+gen --modality audio` 调用 `POST /api/v3/contents/generations`，
> 响应内联返回全部音频/视频/字幕产物。返回里的 `request_id` **不是异步 task id**——
> `arkcli gen get` / `gen list` / `gen delete` 只适用于异步视频任务，**对音频不适用**，
> 也没有轮询、`--wait`、`--name` 认领一说。失败就是这次 HTTP 调用失败，修正参数后重发即可
> （重发是一次新的计费生成，不是重试旧任务）。

## 模型与资源

- Seed Audio 1.5 已公开发布：Volc 模型 ID 为
  `doubao-seed-audio-1-5-261128`，BytePlus 模型 ID 为
  `dola-seed-audio-1-5-261128`；也可传账号已有的 `ep-*` 接入点。模型和
  Endpoint 都通过运行时 contract / 控制面元数据解析，查不到或模态不一致时
  fail-closed。
- `--modality` 不选择执行后端。model / contract 决定 modality 和 execution；
  `--modality` 只做一致性校验。未传 `--model` 时读取
  `Resources.audio.Default`；没有默认资源就报错，不再默认回落到 Agent Plan TTS。
- audio-only flag、`separate:` / `dubbing:` role 不会切换 lane；它们只参与参数
  和任务语义校验。Agent Plan TTS 必须由模型/alias 明确命中，例如
  `doubao-seed-tts-2.0` 或 `seed-tts-2.0`。
- 音频与视频共用 `/contents/generations` 路径族；能力路由按
  `output_modalities` 优先于 API-support 位判断，元数据同时声明音视频时必须显式
  `--modality`，CLI 不静默选边。

## 任务矩阵（由 --input role 与 --speaker 决定，不由 flag 切换）

| 任务 | 触发方式 | prompt | 素材约束 |
|------|----------|--------|----------|
| 文生语音 T2A | 只有 prompt | **必填** | 无素材 |
| 参考生成 TA2A/TI2A/TV2A/TAV2A | 音频/图片/视频素材（`ref:` 前缀或裸文件）+ 可选 `--speaker` | **必填** | 见下方基数规则 |
| 人声/伴奏分离 | `--input 'separate:@song.mp3'`（或远程 URL） | **必填** | 恰好 1 个音频；不能与任何 ref/`--speaker`/dubbing 混用 |
| 视频配音 | `--input 'dubbing:@clip.mp4' --target-language ja` | **禁止传 prompt** | 恰好 1 个视频；不允许音频/图片素材和 `--speaker` |

参考生成的基数规则（本地预校验，全部是服务端 400 的提前拦截）：

- 音频参考（音频文件 + `--speaker` ID）**共享 6 个槽位**，总计 ≤ 6。
- 图片参考严格 TI2A 通道：恰好 1 张，且**不能**与音频/视频参考混用。
- 视频参考 ≤ 1 个。
- 裸文件（`@a.wav`、`https://.../a.mp3`）按扩展名归音频/图片/视频并自动带上
  `reference_*` role；显式前缀可用 `ref:` 或全名 `reference_audio:` /
  `reference_image:` / `reference_video:`。
- `--speaker zh_female_x` 等价于一个 `speaker://` 音频参考
  （`speaker://` 前缀可带可不带）；它永不读盘、永不 base64 内联。

## 常用命令

> 以下 Volc 示例均显式传 Seed Audio 1.5 模型 ID；BytePlus 将模型 ID 替换为
> `dola-seed-audio-1-5-261128`。也可以把模型 ID 换成 Endpoint `ep-*`。

```bash
# 1) 文生语音 (T2A)
arkcli +gen --modality audio --model doubao-seed-audio-1-5-261128 \
  "欢迎使用方舟语音合成" --open

# 指定音色（speaker:// 是服务端音色 ID，不是本地文件）
arkcli +gen --modality audio --model doubao-seed-audio-1-5-261128 \
  --speaker zh_female_vv_uranus_bigtts \
  --output-format mp3 "用这个音色念这句台词" --open

# 2) 参考音频生成（TA2A）：音频文件与 speaker 共享 6 槽位
arkcli +gen --modality audio --model doubao-seed-audio-1-5-261128 \
  --input @ref1.wav --input ref:@ref2.mp3 \
  "用参考里的声音说这句新台词"

# 图生音 (TI2A)：恰好 1 张图，不能与音频/视频参考混用
arkcli +gen --modality audio --model doubao-seed-audio-1-5-261128 \
  --input @scene.png \
  "为这张画面生成 10 秒环境音"

# 3) 人声/伴奏分离：separate: 前缀，恰好一个音频
arkcli +gen --modality audio --model doubao-seed-audio-1-5-261128 \
  --input 'separate:@song.mp3' \
  "分离人声与伴奏" --format json

# 4) 视频配音：dubbing: 前缀 + 必需的目标语言；不传 prompt
arkcli +gen --modality audio --model doubao-seed-audio-1-5-261128 \
  --input 'dubbing:@clip.mp4' \
  --target-language ja \
  --include video_url --include subtitles.srt --include subtitles_source.srt

# 术语表（src=target；热词写 term=term；最多 20 条；源语言由服务端自动检测，无需指定）
arkcli +gen --modality audio --model doubao-seed-audio-1-5-261128 \
  --input 'dubbing:https://example.com/clip.mp4' \
  --target-language en \
  --glossary '方舟=Ark' --glossary '豆包=豆包'
```

`--input` 接受 `@<本地路径>`、`https://...`、`tos://...`、`speaker://<id>`，
以及 `file://<FILE_ID>`（已通过 Files API 上传的服务端文件，直接透传不重新上传）。
本地文件在执行时由 `materializeAssets` 上传 TOS，并以预签名 URL 提交；
`--inline-local` 只支持图片，音频传该 flag 会本地报错。`file://<FILE_ID>` 直接透传。
因此不再有音频 base64 内联和 128 MiB JSON body 的本地上限。

## 提示词：必填内容与最小骨架

生成人声的 T2A / 参考生成任务必须在 prompt 里写出**台词原文**；模型不补写台词，台词缺失
或不全时服务端直接报 `The speech content to be synthesized is not fully specified in
your prompt`。人声分离与视频配音不需要台词（配音禁止传 prompt）。

可直接套用的骨架：

```text
<场景与空间> ＋ <角色画像：年龄感/声线/情绪/语速> ＋ <台词原文> ＋ <音效与 BGM 的出现时机> ＋ <收束方式>
```

- 角色画像写具体：`年轻女性、偏中低音、轻微沙哑、克制、语速偏慢`；"好听""高级"对模型无效。
- 需要精确起止时用行内时间码：`[1.2s:3.0s]“你听见了吗？”`；需要固定总时长就直接写总时长。
- 多角色用 `@音频1` / `@音频2` 按参考音频顺序绑定，绑定后每句台词都指明说话人。
- BGM 写明"低于人声、对白时减弱"，否则容易盖住台词；BGM 只支持纯器乐，不支持演唱。
- 音频按输出时长计费：先用 5–10 秒的短 prompt 验证角色与结构，再拉长到分钟级。

提示词方法论（三种描写粒度、时间轴脚本、分离与配音写法）不在本页重复，见官方
[Seed Audio 提示词指南](https://ark.volcengine.com/region:cn-beijing/docs/seed-audio-1-5-prompt-guide)；
不要自创一套与之冲突的格式。

## 服务端业务规则（本地预判不到）

以下约束由服务端执行，CLI 不会提前拦截；命中时应改写请求，不要反复重提同一份 body。

- **纯音乐 / 纯音效请求会被拒**：服务端对生成类任务开启"空台词拒绝"，无论是文生语音还是
  图片、视频参考，prompt 里没有可朗读的台词都会报 `speech content ... not fully specified`。
  官方提示词指南里的纯音乐示例在当前版本不成立；只有旁白/对白能驱动该接口，需要纯配乐时
  不要反复改 prompt 或换 ref 前缀。
- **参考视频与提示词必须对齐**：TV2A / TAV2A 先抽取画面语音，prompt 与之重合度过低会直接
  4xx。服务端模型元数据可见 `dialogue_match_threshold` 取 0.5 / 0.99 两档；prompt 应描述画面里
  确实发生的内容（尤其是画面中说出的话），对不上就改写，不要靠重试。
- **视频时长下限 4 秒**：短于 4 秒的参考/待配音视频被拒
  （`input video duration must be within [4s, 6m0s]`）。
- **参考音频真实边界略宽于文档**：服务端实测 `[1.8, 30.2] s`、≤15 MB；按文档 `[2, 30] s`
  准备更稳，不要贴边界试。
- **视频容器以文档为准**：服务端配置里出现过 `avi`，但 CLI 与文档只保证 `mp4` / `mov`。
- 响应里的 `debug_caption_result`（`caption` / `duration_secs` / `reference_captions`）是服务端
  对本次请求的理解结果：可用来确认参考素材与台词是否被正确解析，也是区分"参考没生效"和
  "prompt 写得不对"的直接证据。

## 音频参数

| 参数 | 适用任务 | 取值 / 约束 |
|------|----------|-------------|
| `--output-format` | 全部 | `wav`（默认）/ `mp3` / `pcm` / `ogg_opus`；选 `ogg_opus` 时若显式传 `--sample-rate` 则只能是 `48000`（省略 sample-rate 时由服务端决定） |
| `--sample-rate` | 全部 | `8000` / `16000` / `24000` / `32000` / `44100` / `48000` Hz |
| `--speech-rate` | T2A / 参考生成 | 整数 `[-50, 100]`；分离/配音禁用 |
| `--loudness-rate` | T2A / 参考生成 | 整数 `[-50, 100]`；分离/配音禁用 |
| `--pitch-rate` | T2A / 参考生成 | 整数 `[-12, 12]`；分离/配音禁用 |
| `--watermark` | T2A / 参考生成 | 国内 Volc 产品支持听感水印 |
| `--target-language` | 仅配音 | **必填**，如 `ja` / `en`；取值由公开音频 API 契约校验 |
| `--glossary` | 仅配音 | 可重复，`src=target` 格式，≤ 20 条；无 `=` 直接拒绝（热词必须显式写 `term=term`） |
| `--custom-subtitle` | 仅配音 | 目标语言 SRT 的 http(s)/tos URL；与 `--glossary` 互斥 |
| `--dialogue-enhancement` | 仅配音 | `off` / `low` / `medium` / `high`，人声增强档位 |
| `--source-language` | 兼容入口 | Seed Audio 1.5 自动检测源语言；显式传入会本地拒绝，不会上送 `source_language` |
| `--speaker` | T2A / 参考生成 | 可重复；计入 6 音频槽位 |
| `--include` | 见下 | 可重复；去重，非法值本地拒绝 |
| `--param` | 全部 | 公开音频 API 文档中的字段路径，如 `dubbing_config.dialogue_enhancement=high`；走契约校验 |
| `--extra-body` | 全部 | JSON 对象字符串，key merge 到请求 body 顶层（forward-compat） |

图片/视频专属 flag 与音频互斥，误传会一次性列出所有越界 flag：
`--ratio` `--resolution` `--duration` `--frames` `--generate-audio` `--camera-fixed`
`--draft` `--stream` `--wait` `--image-count/--n`。

### include[] 额外产物

| 值 | 内容 | 资格 |
|----|------|------|
| `video_url` | 配音后视频（配音）或参考视频通道生成结果（TV2A/TAV2A） | 任务必须含视频 |
| `subtitles.srt` / `subtitles.jsonl` | 译配字幕 | 分离任务不产字幕，禁止 |
| `subtitles_source.srt` / `subtitles_source.jsonl` | 源语言字幕 | **仅配音** |

## 返回值

人类摘要（非 JSON）输出 `kind` / `model` / `base_model_id` / `request_id` / `task_type` / `audios[]`
（`url`、多轨时带 `type`、下载成功带 `local_path`）/ 可选 `video` / `duration_ms`。
完整结构请用 `--format json`：

```json
{
  "kind": "audio",
  "model": "doubao-seed-audio-1-5-261128",
  "base_model_id": "doubao-seed-audio-1-5-261128",
  "request_id": "cg-xxxxxxxx",
  "task_type": "dubbing_video",
  "output_format": "wav",
  "audios": [
    {"type": "speaker", "url": "https://...", "local_path": "/work/cg-xxxxxxxx-speaker.wav"}
  ],
  "video_url": "https://...",
  "local_video_path": "/work/cg-xxxxxxxx.mp4",
  "subtitles": [{"format": "srt", "url": "https://...", "local_path": "/work/cg-xxxxxxxx-subtitles.srt"}],
  "subtitles_source": [{"format": "srt", "url": "https://...", "local_path": "/work/cg-xxxxxxxx-subtitles_source.srt"}],
  "audio_config": {"sample_rate": 24000},
  "dubbing_config": {"target_language": "ja"},
  "usage": {"duration_ms": 12000, "final_duration_ms": 13200}
}
```

- `task_type` 由 gencontract 的 `AudioSemantics` 从文档角色/任务规则输出
  （`text_to_audio` / `reference_generation` / `separate_audio` / `dubbing_video`），
  供 preview 与执行共用；它**不上送服务端**（服务端按 content role 自选任务）。
- `model` 是调用 ID：公开模型 ID 或 `ep-*`；`base_model_id` 是解析出的实际基础模型
  （模型 ID 调用时与 `model` 相同，Endpoint 调用时来自绑定关系）。
- `usage.duration_ms` 是原始输出时长（计费基准），`final_duration_ms` 是变速/变调后
  用户实际拿到的时长。
- 多轨分离时 `audios[].name` 透传服务端枚举（`speaker_1..n` / `sfx` / `bgm` …）。
- 预签名 URL 24 小时失效；持久产物只认 `local_path*`。

### 本地文件命名契约

| 场景 | 文件名 |
|------|--------|
| 单条可下载音轨 | `<request_id>.<ext>`（request id 缺失时 `ark-audio.<ext>`） |
| 多条音轨 | `<request_id>-<name>.<ext>`，name 缺失用 `track-<n>` |
| 配音/参考视频 | `<request_id>` + 服务端容器推导扩展名 |
| 译配字幕 | `<request_id>-subtitles.<format>` |
| 源字幕 | `<request_id>-subtitles_source.<format>` |

扩展名：`mp3→.mp3`、`pcm→.pcm`、`ogg_opus→.ogg`、`wav/默认→.wav`。
同名自动追加 `-1`/`-2`。单个产物下载失败只在 stderr 打 `warn:`，不影响其他产物
和主流程；只有成功落盘的路径会回填 JSON。

### 产物验收（交付前自查）

- 音频：解码确认容器/采样率/声道/时长与请求一致（`ffprobe -show_streams`）；期望时长以
  `final_duration_ms` 为准（`usage.duration_ms` 是变速/变调前的时长）。
- 分轨：逐轨核对 `type`（`speaker` / `sfx` / `bgm` / `composite`）与 `description`；判断两轨是否
  相同用内容摘要（如 `md5`），**不要用文件大小**——实测存在大小完全相同但内容不同的两轨。
- 字幕：`subtitles.srt` 为句级；`subtitles.jsonl` 在生成场景为字级、在配音场景为句级；
  `subtitles_source.*` 只有配音才有。时间轴不得倒序或超出音频时长。
- 配音视频：核对成品视频时长与源视频一致；带 `--speech-rate` 出视频会音画不同步，不要这样交付。
- `warn:` 行表示单个产物下载失败，不等于整体成功；只交付真实落盘的 `local_path*`。

## Client Preview（--dry-run）

`+gen --modality audio --dry-run` 与真实执行共用同一个无网络校验器
（任务分类、互斥矩阵、取值范围、配音/字幕规则一致），
预览 step 为 `POST /contents/generations`（Target `CreateContentsGenerations`），
summary 带 `task_type`，payload 中**不出现** `_task_type`。显式 `--model` 可以是公开
Seed Audio 模型 ID 或 `ep-*`；未传 `--model` 时模型显示为
`<active-profile-default>`。本地 `@file` 在 dry-run 中被替换为
`<local-file redacted: ...>` 占位（不读盘），并在 `unresolved` 中注明执行时
上传 TOS 并提交预签名 URL；Endpoint 调用的绑定模型能力检查仍保持 unresolved。
dry-run 依赖本地已缓存的 generation contract；首次使用若报 contract cache 为空，
先运行一次 `arkcli gen describe --refresh`，再重试 `--dry-run`。
dry-run 成功不代表服务端接受参数。

## 常见错误（全部本地 ExitValidation=2，不发出请求）

| 错误信息片段 | 原因 / 处理 |
|---|---|
| `prompt is required` / `does not accept a prompt` | 除配音外 prompt 必填；配音传 prompt 必拒，改用 `--target-language` |
| `separate: ... exactly one audio input` | 分离任务恰好一个音频，且不能混 ref / speaker / dubbing |
| `dubbing: ... exactly one video input` | 配音恰好一个视频，移除音频/图片素材与 `--speaker` |
| `image reference (TI2A) cannot be combined with audio or video` | 图片参考是严格单图通道 |
| `at most 6 audio files / speakers` | 文件与 `--speaker` 共享 6 槽位 |
| `invalid --output-format` / `--sample-rate must be one of` / `ogg_opus only supports` | 枚举取值或配对错误 |
| `only apply to text-to-audio and reference generation` | 把速率三件套用在了分离/配音上 |
| `--target-language is required` | 配音缺目标语言 |
| `--source-language is no longer supported` | Seed Audio 1.5 自动检测源语言；移除该 flag，仅保留 `--target-language` |
| `must be src=target` | `--glossary` 缺等号；热词写 `term=term` |
| `invalid --include` / `requires a reference video` / `only available for video dubbing` | include 值非法或与任务类型不匹配 |
| `flag(s) ... apply to image/video generation only` | 音频任务带了图片/视频专属 flag |
| `inline_local_unsupported` | `--inline-local` 仅支持图片；移除此 flag，音频会自动上传 TOS |
