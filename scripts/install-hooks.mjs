import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const hooks = path.join(root, '.githooks')
mkdirSync(hooks, { recursive: true })
const hook = path.join(hooks, 'pre-commit')
writeFileSync(hook, '#!/bin/sh\nset -eu\ncd "$(git rev-parse --show-toplevel)"\nnpx tsc -p api/tsconfig.json --noEmit\nnpx tsc -p web/tsconfig.json --noEmit\nnpx eslint api/src web/src --max-warnings=0\n', { mode: 0o755 })
try { chmodSync(hook, 0o755) } catch {}
const gitOptions = { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' }
const worktreeConfig = spawnSync('git', ['config', 'extensions.worktreeConfig', 'true'], gitOptions)
const configured = spawnSync('git', ['config', '--worktree', 'core.hooksPath', hooks], gitOptions)
if (worktreeConfig.status !== 0 || configured.status !== 0) process.exitCode = worktreeConfig.status || configured.status || 1
