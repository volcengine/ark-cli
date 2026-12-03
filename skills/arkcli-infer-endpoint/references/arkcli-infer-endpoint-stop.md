# arkcli infer endpoint stop

Stop an infer endpoint endpoint

为删除而停止运行中 Endpoint 时，先让用户确认「停止服务并永久删除」和具体 ID。`stop` 成功后执行 `arkcli infer endpoint get <endpoint-id> --format json`，回读确认可删后再继续。详见[删除流程](arkcli-infer-endpoint-delete.md)。

## Usage

```bash
arkcli infer endpoint stop <endpoint-id> [flags]
```

## Arguments

| Argument | Description | Required |
|----------|-------------|----------|
| `<endpoint-id>` | The ID of the endpoint to stop | Yes |

## Flags

| Flag | Type | Description | Required |
|------|------|-------------|----------|
| `--dry-run` | bool | Emit a local `StopEndpoint` Client Preview without calling the API | No |
| `-h`, `--help` | | help for stop | No |

## Global Flags

| Flag | Type | Description |
|------|------|-------------|
| `--debug` | | Print request and response debug details to stderr |
| `--format` | string | Output format: json (default "json") |
| `--page-all` | | Automatically fetch all pages when supported |
| `--page-delay` | int | Delay in milliseconds between pages (default 200) |
| `--page-limit` | int | Maximum pages to fetch with --page-all (default 10) |
| `--profile` | string | Active config profile |
| `--transform` | string | Transform output with a GJSON-style path expression |
