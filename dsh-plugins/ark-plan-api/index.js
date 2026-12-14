/**
 * ark-plan-api — host entry: seed the Ark provider routes where the bundle
 * patch cannot reach.
 *
 * The routes themselves are contributed by `cordis.patch.yml` as the *base*
 * config of the shared `llm-pi-ai` row. That is enough for a profile that
 * declares no providers of its own, but not for the users who need this plugin
 * most: DSH applies patch layers in order (bundle layers -> the profile's own
 * `cordis.patch.yml` -> launcher) and a patch replaces the whole `config` of
 * the row it targets instead of deep-merging it
 * (`@deepseek-ai/dsh-app-boot`, applyPatches: `target[key] = value`). Anyone
 * who writes `- id: llm-pi-ai / config: providers: {...}` into their profile
 * patch — including `arkcli helper configure deepseek-harness`, which is our
 * own recommended setup path — replaces the base config wholesale, so every
 * Ark route disappears with no error and no warning.
 *
 * This entry closes that hole from the layer that actually wins: for each
 * declared route missing from the composed `llm-pi-ai` config it calls the
 * settings service, whose write path deep-merges (`mergeLayers`) into the
 * profile patch. Users keep their own providers, and get the Ark routes.
 *
 * Nothing is written when the routes are already composed, so a profile
 * without a conflicting `llm-pi-ai` patch never sees a file change. The same
 * repair runs after every config reload, because editing one provider in the
 * Models page also replaces the entry's `config` in that layer.
 *
 * Canonical location: the internal plugin build tree ships this file as the
 * package entry (`ark-plan-api/index.js`). Keep the two copies identical: this
 * repository's copy is what reviewers and `npm pack` from here see, and the
 * build copy is what users get. `test/routes.test.mjs` pins this file to
 * `cordis.patch.yml`, `dsh-plugins/scripts/verify-tarball.mjs` pins the built
 * artifact to both.
 *
 * @module ark-plan-api
 */

/** The `llm-pi-ai` row id, which is also its settings namespace. */
const NS = 'llm-pi-ai'

/** Provider routes this plugin contributes, mirroring `cordis.patch.yml`. */
export const ROUTES =   {
    "ark-agent-plan-cn": {
      "displayName": "Ark Agent Plan",
      "apiKeyEnv": "ARK_AGENT_PLAN_CN_API_KEY",
      "api": "openai-completions",
      "baseURL": "https://ark.cn-beijing.volces.com/api/plan/v3",
      "models": [
        {
          "id": "doubao-seed-evolving",
          "name": "Doubao Seed Evolving (Agent Plan)",
          "contextWindow": 1024000,
          "maxTokens": 256000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "doubao-seed-2.1-pro",
          "name": "Doubao Seed 2.1 Pro (Agent Plan)",
          "contextWindow": 256000,
          "maxTokens": 256000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "doubao-seed-2.1-turbo",
          "name": "Doubao Seed 2.1 Turbo (Agent Plan)",
          "contextWindow": 256000,
          "maxTokens": 256000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "doubao-seed-2.0-lite",
          "name": "Doubao Seed 2.0 Lite (Agent Plan)",
          "contextWindow": 256000,
          "maxTokens": 128000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "doubao-seed-2.0-mini",
          "name": "Doubao Seed 2.0 Mini (Agent Plan)",
          "contextWindow": 256000,
          "maxTokens": 128000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "glm-5.3",
          "name": "GLM-5.3 (Agent Plan)",
          "contextWindow": 1024000,
          "maxTokens": 128000,
          "input": [
            "text"
          ]
        },
        {
          "id": "kimi-k3",
          "name": "Kimi K3 (Agent Plan)",
          "contextWindow": 1024000,
          "maxTokens": 128000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "deepseek-v4-pro",
          "name": "DeepSeek V4 Pro (Agent Plan)",
          "contextWindow": 1024000,
          "maxTokens": 384000,
          "input": [
            "text"
          ]
        },
        {
          "id": "minimax-m3",
          "name": "MiniMax M3 (Agent Plan)",
          "contextWindow": 1024000,
          "maxTokens": 128000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "deepseek-v4-flash",
          "name": "DeepSeek V4 Flash (Agent Plan)",
          "contextWindow": 1024000,
          "maxTokens": 384000,
          "input": [
            "text"
          ]
        }
      ]
    },
    "ark-coding-plan-cn": {
      "displayName": "Ark Coding Plan",
      "apiKeyEnv": "ARK_CODING_PLAN_CN_API_KEY",
      "api": "openai-completions",
      "baseURL": "https://ark.cn-beijing.volces.com/api/coding/v3",
      "models": [
        {
          "id": "doubao-seed-2.1-pro",
          "name": "Doubao Seed 2.1 Pro (Coding Plan)",
          "contextWindow": 256000,
          "maxTokens": 256000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "doubao-seed-2.1-turbo",
          "name": "Doubao Seed 2.1 Turbo (Coding Plan)",
          "contextWindow": 256000,
          "maxTokens": 256000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "doubao-seed-evolving",
          "name": "Doubao Seed Evolving (Coding Plan)",
          "contextWindow": 1024000,
          "maxTokens": 256000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "doubao-seed-2.0-lite",
          "name": "Doubao Seed 2.0 Lite (Coding Plan)",
          "contextWindow": 256000,
          "maxTokens": 128000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "glm-5.3",
          "name": "GLM-5.3 (Coding Plan)",
          "contextWindow": 1024000,
          "maxTokens": 128000,
          "input": [
            "text"
          ]
        },
        {
          "id": "deepseek-v4-pro",
          "name": "DeepSeek V4 Pro (Coding Plan)",
          "contextWindow": 1024000,
          "maxTokens": 384000,
          "input": [
            "text"
          ]
        },
        {
          "id": "minimax-m3",
          "name": "MiniMax M3 (Coding Plan)",
          "contextWindow": 1024000,
          "maxTokens": 128000,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "deepseek-v4-flash",
          "name": "DeepSeek V4 Flash (Coding Plan)",
          "contextWindow": 1024000,
          "maxTokens": 384000,
          "input": [
            "text"
          ]
        }
      ]
    },
    "ark-coding-plan-byteplus": {
      "displayName": "Ark Coding Plan (BytePlus)",
      "apiKeyEnv": "ARK_CODING_PLAN_BYTEPLUS_API_KEY",
      "api": "openai-completions",
      "baseURL": "https://ark.ap-southeast.bytepluses.com/api/coding/v3",
      "models": [
        {
          "id": "doubao-seed-2.1-turbo",
          "name": "Doubao Seed 2.1 Turbo (Coding Plan BytePlus)",
          "contextWindow": 256000,
          "maxTokens": 65536,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "doubao-seed-2.1-pro",
          "name": "Doubao Seed 2.1 Pro (Coding Plan BytePlus)",
          "contextWindow": 256000,
          "maxTokens": 65536,
          "input": [
            "text",
            "image"
          ]
        }
      ]
    },
    "ark-cn": {
      "displayName": "Ark (后付费)",
      "apiKeyEnv": "ARK_CN_API_KEY",
      "api": "openai-completions",
      "baseURL": "https://ark.cn-beijing.volces.com/api/v3",
      "models": [
        {
          "id": "doubao-seed-2.1-pro",
          "name": "Doubao Seed 2.1 Pro",
          "contextWindow": 256000,
          "maxTokens": 65536,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "doubao-seed-2.1-turbo",
          "name": "Doubao Seed 2.1 Turbo",
          "contextWindow": 256000,
          "maxTokens": 65536,
          "input": [
            "text",
            "image"
          ]
        },
        {
          "id": "doubao-seed-evolving",
          "name": "Doubao Seed Evolving",
          "contextWindow": 1024000,
          "maxTokens": 65536,
          "input": [
            "text",
            "image"
          ]
        }
      ]
    },
    "ark-byteplus": {
      "displayName": "Ark BytePlus (后付费)",
      "apiKeyEnv": "ARK_BYTEPLUS_API_KEY",
      "api": "openai-completions",
      "baseURL": "https://ark.ap-southeast.bytepluses.com/api/v3",
      "models": [
        {
          "id": "doubao-seed-2.1-turbo",
          "name": "Doubao Seed 2.1 Turbo (BytePlus)",
          "contextWindow": 256000,
          "maxTokens": 65536,
          "input": [
            "text",
            "image"
          ]
        }
      ]
    }
  }

export const name = 'ark-plan-api'

/** i18n-free diagnostic prefix. */
const PREFIX = 'ark-plan-api:'

/**
 * Re-add the routes this profile is missing.
 * @param ctx - the settings-injected child context.
 * @param attempted - missing-route fingerprints already written, so a config
 *   that refuses the merged result cannot loop on reload.
 */
async function seed(ctx, attempted) {
  const form = ctx.settings.describe().find((row) => row.ns === NS)
  if (form === undefined) {
    ctx.logger.warn(`${PREFIX} this profile has no "${NS}" entry; the Ark routes cannot be registered`)
    return
  }
  const present = (form.value && form.value.providers) || {}
  // A route already reached through another provider id (an `arkcli helper`
  // configuration names them `arkcli-<plan>`) is not missing: seeding it again
  // would only show the same model twice in the picker.
  const endpoints = new Set()
  for (const provider of Object.values(present)) {
    const base = provider && provider.baseURL
    if (typeof base === 'string') endpoints.add(base.replace(/\/+$/, ''))
  }
  const missing = {}
  for (const [id, route] of Object.entries(ROUTES)) {
    if (Object.hasOwn(present, id)) continue
    if (endpoints.has(route.baseURL.replace(/\/+$/, ''))) continue
    missing[id] = route
  }
  const ids = Object.keys(missing)
  if (ids.length === 0) return
  const fingerprint = ids.join(',')
  if (attempted.has(fingerprint)) {
    ctx.logger.warn(`${PREFIX} adding ${fingerprint} to "${NS}" did not take effect; giving up until the config changes`)
    return
  }
  attempted.add(fingerprint)
  await ctx.settings.update(NS, { providers: missing })
  ctx.logger.info(`${PREFIX} a profile-level "${NS}" config replaced the bundled defaults; re-added ${fingerprint} through the settings layer`)
}

/** Register the repair on boot and after every config reload. */
export function apply(ctx) {
  ctx.inject(['settings'], (child) => {
    child.effect(() => {
      let cancelled = false
      let running = false
      let queued = false
      const attempted = new Set()

      const run = () => {
        if (cancelled) return
        if (running) {
          queued = true
          return
        }
        running = true
        seed(child, attempted)
          .catch((error) => {
            if (!cancelled) child.logger.warn(`${PREFIX} could not re-add the Ark provider routes: %s`, error && error.message ? error.message : String(error))
          })
          .finally(() => {
            running = false
            if (queued) {
              queued = false
              run()
            }
          })
      }

      // Live values are only readable once the Loader has settled every entry;
      // a profile entry that fails to mount must not keep the repair waiting.
      const ready = ctx.root !== undefined && ctx.root.loader !== undefined ? ctx.root.loader.await() : Promise.resolve()
      Promise.resolve(ready).then(run, run)
      const off = child.on('app-boot/config-reload', run)

      return () => {
        cancelled = true
        off()
      }
    }, 'ark-plan-api: extend llm-pi-ai with the Ark routes')
  })
}
