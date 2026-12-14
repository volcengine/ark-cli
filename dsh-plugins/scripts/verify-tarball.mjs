#!/usr/bin/env node
/**
 * Verify a packaged DSH plugin tarball (or an unpacked plugin directory) before
 * it is published.
 *
 * The plugin's shipped artifact is not source: this repository holds the
 * metadata (package.json, cordis.patch.yml, README), while the code is built
 * from an internal tree. That split is exactly how the 0.1.0 plugins shipped
 * two defects that no local test could see, so the checks below run against
 * the bytes that will land in a user's profile:
 *
 *   A. the client bundle registers under the package name — dsh-client-modules
 *      keys its graph by package name and fails boot with "loaded without
 *      registering ... via __ModuleLoader__.load" otherwise (#29, #37);
 *   B. every provider route uses a protocol DSH's model discovery can talk to —
 *      discovery sends `x-api-key` for `anthropic-messages` and only a bearer
 *      token for the OpenAI protocols, while Ark's `/models` accepts the bearer
 *      form alone (#30);
 *   C. a host entry that repairs replaced routes knows the same routes as the
 *      bundle patch — a drifted list silently repairs nothing (#31).
 *
 * Usage:
 *   node scripts/verify-tarball.mjs <plugin.tgz|plugin-dir> [...]
 *
 * Exits non-zero when a check fails; safe to run in a release pipeline.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'

const ARK_HOSTS = /(?:^|\.)(?:volces\.com|bytepluses\.com)$/

/**
 * Read the `providers:` blocks out of a bundle patch without a YAML dependency.
 * Only keys under a `providers:` mapping count: the remains of an `mcp-client`
 * config look like provider rows to a naive scan.
 * @param patchText - the bundle patch source.
 * @returns provider id -> its `api` and `baseURL`, in declaration order.
 */
function providerBlocks(patchText) {
  const lines = patchText.split(/\r?\n/)
  const blocks = new Map()
  let current
  const start = lines.findIndex((line) => /^\s*providers:\s*$/.test(line))
  if (start < 0) return blocks
  const indent = lines[start].search(/\S/)
  for (const line of lines.slice(start + 1)) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    const own = line.search(/\S/)
    if (own <= indent) break
    if (own === indent + 2) {
      const key = /^\s*(['"]?)([A-Za-z0-9@/._-]+)\1:\s*$/.exec(line)
      current = key ? { api: undefined, baseURL: undefined } : undefined
      if (key) blocks.set(key[2], current)
      continue
    }
    if (current === undefined) continue
    const api = /^\s+api:\s*(\S+)\s*$/.exec(line)
    if (api) current.api = api[1]
    const base = /^\s+baseURL:\s*(\S+)\s*$/.exec(line)
    if (base) current.baseURL = base[1]
  }
  return blocks
}

function materialize(target) {
  if (existsSync(target) && !target.endsWith('.tgz')) return { dir: target, cleanup: () => {} }
  const dir = mkdtempSync(path.join(tmpdir(), 'dsh-plugin-verify-'))
  mkdirSync(dir, { recursive: true })
  execFileSync('tar', ['-xzf', target, '-C', dir, '--strip-components=1'])
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

function verify(target, failures) {
  const { dir, cleanup } = materialize(target)
  const where = path.basename(target)
  const fail = (message) => failures.push(`${where}: ${message}`)
  const ok = (message) => console.log(`  ok   ${message}`)

  try {
    const pkg = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'))
    console.log(`\n== ${pkg.name}@${pkg.version}`)
    if (typeof pkg.dsh !== 'object' || pkg.dsh === null) fail('package.json has no dsh declaration')

    // A. client bundle id
    const clientRel = pkg.exports && pkg.exports['./client']
    if (pkg.dsh && pkg.dsh.client !== undefined) {
      if (clientRel === undefined) return fail('declares dsh.client but exports no "./client" bundle')
      const clientPath = path.join(dir, clientRel.replace(/^\.\//, ''))
      if (!existsSync(clientPath)) return fail(`dsh.client bundle ${clientRel} is missing from the tarball`)
      const source = readFileSync(clientPath, 'utf8')
      const ids = [...source.matchAll(/__ModuleLoader__\.load\(\s*\{[^}]*?\bid:\s*['"]([^'"]+)['"]/g)].map((m) => m[1])
      if (ids.length === 0) fail(`${clientRel} does not call __ModuleLoader__.load({ id, factory })`)
      else if (!ids.includes(pkg.name)) fail(`${clientRel} registers ${ids.join(', ')} but the module graph row id is ${pkg.name}`)
      else ok(`${clientRel} registers ${pkg.name}`)
    }

    // B/C. provider routes
    const patchRel = pkg.dsh && pkg.dsh.bundle && pkg.dsh.bundle.patch
    if (patchRel !== undefined) {
      const patchPath = path.join(dir, patchRel.replace(/^\.\//, ''))
      if (!existsSync(patchPath)) fail(`bundle patch ${patchRel} is missing from the tarball`)
      else {
        const patchText = readFileSync(patchPath, 'utf8')
        const routes = providerBlocks(patchText)
        if (routes.size === 0) {
          console.log(`  ok   ${patchRel} declares no provider routes (not a provider plugin)`)
          return
        }
        let arkRoutes = 0
        for (const [id, route] of routes) {
          let host
          try {
            host = new URL(route.baseURL).hostname
          } catch {
            fail(`provider ${id} has no usable baseURL (${route.baseURL})`)
            continue
          }
          if (!ARK_HOSTS.test(host)) continue
          arkRoutes += 1
          if (route.api === 'anthropic-messages') {
            fail(`provider ${id} uses anthropic-messages: DSH discovery sends x-api-key there, and Ark's /models only accepts a bearer token (#30)`)
          }
          if (/\/compatible\/?$/.test(route.baseURL)) {
            fail(`provider ${id} points at ${route.baseURL}; the OpenAI-compatible listing lives one segment up (#30)`)
          }
        }
        if (arkRoutes > 0) ok(`${routes.size} provider route(s), ${arkRoutes} on Ark, protocols discovery-compatible`)

        // C. the host entry that repairs replaced routes must know them all:
        // a drifted (or missing) list repairs nothing, silently.
        const declared = [...routes.keys()]
        const mainRel = pkg.main || (pkg.exports && typeof pkg.exports['.'] === 'string' ? pkg.exports['.'] : undefined)
        const mainPath = mainRel === undefined ? undefined : path.join(dir, mainRel.replace(/^\.\//, ''))
        if (mainPath === undefined || !existsSync(mainPath)) {
          fail(`provider plugin ships no host entry (${mainRel ?? "package.json main"}), so a profile-level patch can silently replace every route (#31)`)
        } else {
          const main = readFileSync(mainPath, 'utf8')
          const exported = new Set([...main.matchAll(/^\s*(['"]?)([A-Za-z0-9@/._-]+)\1:\s*\{/gm)].map((m) => m[2]))
          const missing = declared.filter((id) => !exported.has(id))
          if (missing.length > 0) fail(`${mainRel} does not carry the declared routes (${missing.join(', ')}); a replaced config would not be repaired (#31)`)
          else ok(`${mainRel} carries all ${declared.length} declared route(s)`)
        }
      }
    }
  } catch (error) {
    fail(`could not verify: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    cleanup()
  }
}

const targets = process.argv.slice(2)
if (targets.length === 0) {
  console.error('Usage: node scripts/verify-tarball.mjs <plugin.tgz|plugin-dir> [...]')
  process.exit(2)
}
const failures = []
for (const target of targets) verify(target, failures)
if (failures.length > 0) {
  console.error(`\nFAILED (${failures.length})`)
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}
console.log('\nall checks passed')
