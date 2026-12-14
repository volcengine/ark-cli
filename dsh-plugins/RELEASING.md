# Releasing the DSH plugins / DSH 插件发布说明

The published artifact is **not** this repository. This directory carries only
the metadata that gets stamped onto the build (`package.json`,
`cordis.patch.yml`, `README.md`, `LICENSE`); the code is built from the internal
tree (`machinelearning/ark_dsh_plugin` for `ark-managed-agents`, the internal
`dsh-plugins` tree for `ark-plan-api`).

发布产物**不是**本仓库。本目录只保存会被打进产物里的元数据（`package.json`、
`cordis.patch.yml`、`README.md`、`LICENSE`）；代码由内部仓库构建。

That split is how 0.1.0 shipped three defects that no local test could see:

| Defect | Shipped as | Fixed in |
|---|---|---|
| Client bundle registered under the bare name `ark-managed-agents` instead of the package name → DSH failed to boot | `ark-managed-agents@0.1.0` client face | 0.1.1 (issues #29, #37) |
| Every route used `anthropic-messages`, which makes DSH send `x-api-key` to Ark's `/models` (bearer only) → "Fetch available models" always failed | `ark-plan-api@0.1.0` | 0.1.1 (issue #30) |
| Providers were contributed only as the bundle-layer config of the shared `llm-pi-ai` row, which any profile-level patch replaces wholesale → routes vanished silently | `ark-plan-api@0.1.0` | 0.1.1 (issues #28, #31) |

## Checklist before publishing / 发布前检查

1. **Metadata source of truth.** Everything that differs between the internal
   `package.json` and the copy here gets lost at build time, because this
   directory wins. Diff them before tagging:

   ```sh
   diff <(jq -S '{name,version,engines,dsh,exports,files,peerDependencies}' \
            <internal>/dsh-plugins/ark-managed-agents/package.json) \
        <(jq -S '{name,version,engines,dsh,exports,files,peerDependencies}' \
            dsh-plugins/ark-managed-agents/package.json)
   ```

   `dsh.client.inject` must list every UI package the client bundle injects, and
   `dsh.bundle.patch` must point at the patch that actually belongs to the code
   being built.

2. **The README must describe the build.** 0.1.0's README documented a settings
   tab plus `mcp__ark_ma__*` tools; the current internal build is a workbench
   with native tools and no MCP server. Publishing the old README over the new
   code is a defect, not a cosmetic issue.

3. **Verify the bytes, not the source tree.** Run the verifier on the tarball
   that will be uploaded:

   ```sh
   npm pack --pack-destination /tmp/dist      # inside the build directory
   node dsh-plugins/scripts/verify-tarball.mjs /tmp/dist/*.tgz
   ```

   It fails on: a client bundle whose `__ModuleLoader__.load` id is not the
   package name; Ark providers on a protocol whose discovery auth Ark rejects,
   or on a `/compatible` listing path; and a provider plugin whose host entry
   does not carry the routes its patch declares.

4. **Smoke-test the artifact in an isolated home.** Two profiles, because the
   defects above only appear in one of them:

   ```sh
   # (a) a clean profile: the bundle patch alone must expose the routes
   DSH_HOME=/tmp/dsh-clean npx -y @deepseek-ai/dsh@<baseline> plugin --profile web add /tmp/dist/<tarball>
   DSH_HOME=/tmp/dsh-clean npx -y @deepseek-ai/dsh@<baseline> --profile web --dump-config | grep -A2 'id: llm-pi-ai'

   # (b) a profile that already patches llm-pi-ai (what `arkcli helper` writes):
   #     the app must still boot and the routes must come back
   cat >> /tmp/dsh-clean/profiles/web/cordis.patch.yml <<'YAML'
   - id: llm-pi-ai
     config:
       providers:
         my-gateway: { displayName: My Gateway, api: openai-completions, baseURL: https://gw.example.com/v1, apiKeyEnv: MY_GW_KEY, models: [{ id: my-model, name: My Model }] }
   YAML
   DSH_HOME=/tmp/dsh-clean npx -y @deepseek-ai/dsh@<baseline> web --port 3999 --no-open
   # then: Settings → Models shows both my-gateway and the Ark routes
   ```

5. **Baseline.** Both plugins require DSH ≥ 0.2.2-rc.5 (`engines.dsh`). The
   client module system, the config-editor write path and the settings service
   the plugins rely on all exist there.

## When a defect reaches users / 线上问题回归

Fix the code in the internal tree, then re-check the metadata differences above
before tagging: two of the three 0.1.0 defects lived in metadata (protocol and
route ids), not in code, so a code-only fix would not have reached anyone.
