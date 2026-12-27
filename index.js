import { existsSync, writeFileSync } from 'node:fs'
import { win32 as path } from 'node:path'
import { watchRegistry } from './presets.js'

export const name = 'dsh-git-bash'

export function findGitBash(env = process.env, configured, exists = existsSync) {
  const roots = new Set()
  if (configured) {
    if (!path.isAbsolute(configured)) throw Error('git-bash: expected an absolute path to Git\\bin\\bash.exe')
    roots.add(path.dirname(path.dirname(configured)))
  } else {
    for (const part of (env.PATH ?? '').split(';')) {
      const dir = part.trim().replace(/^"|"$/g, '')
      if (!path.isAbsolute(dir)) continue
      if (/\\usr\\bin\\?$/i.test(dir)) roots.add(path.resolve(dir, '..', '..'))
      else if (/^(cmd|bin)$/i.test(path.basename(dir))) roots.add(path.dirname(dir))
    }
    for (const dir of [env.ProgramW6432, env.ProgramFiles, env['ProgramFiles(x86)']]) {
      if (dir) roots.add(path.join(dir, 'Git'))
    }
    if (env.LOCALAPPDATA) roots.add(path.join(env.LOCALAPPDATA, 'Programs', 'Git'))
  }
  for (const root of roots) {
    const exe = path.join(root, 'bin', 'bash.exe')
    if (configured && path.normalize(configured).toLowerCase() !== exe.toLowerCase()) continue
    if (exists(exe) && exists(path.join(root, 'cmd', 'git.exe')) &&
        exists(path.join(root, 'usr', 'bin', 'msys-2.0.dll'))) return exe
  }
  throw Error('git-bash: Git for Windows not found. Set git-bash.config.executable to Git\\bin\\bash.exe.')
}

export function prependBin(env, exe) {
  const bin = path.dirname(exe)
  const before = env.PATH ?? ''
  const key = dir => path.normalize(dir.trim().replace(/^"|"$/g, '')).replace(/\\+$/, '').toLowerCase()
  const parts = before.split(';').filter(dir => key(dir) !== key(bin))
  const value = [bin, ...parts].join(';')
  env.PATH = value
  return () => {
    if (env.PATH === value) env.PATH = before
    else if (env.PATH?.startsWith(bin + ';') && !before.split(';').some(p => key(p) === key(bin))) {
      env.PATH = env.PATH.slice(bin.length + 1)
    }
  }
}

// Optional local evidence from DSH's mounted inventory. No prompts, environment,
// commands, or session data are collected.
function diagnostics(ctx, exe, registry, alive) {
  let timer
  const report = async () => {
    try {
      const rows = await registry.compositionInventory()
      const subprocess = ctx.get('subprocess')
      const resolved = await subprocess?.resolveExecutable('bash')
      const dir = ctx.get('profileContext')?.dir
      if (!alive() || !dir) return
      const presets = rows.map(({ id, broken, rows }) => ({
        id, broken: !!broken,
        tools: rows.filter(r => /\/dsh-(?:tool-(?:bash|pwsh)(?:-persistent)?|terminal-bash|plugin-(?:manager|market)\/tools)$/.test(r.moduleName))
          .filter(r => r.enabled === true).map(r => [r.entryId, r.moduleName, r.fiberState])
      }))
      const status = { at: new Date().toISOString(), pid: process.pid, exe, resolved,
        dialect: ctx.get('shell')?.program?.dialect, presets }
      writeFileSync(path.join(dir, 'git-bash.status.json'), JSON.stringify(status, null, 2) + '\n')
    } catch (error) {
      if (alive()) ctx.logger.warn('Git Bash diagnostics: %s', error.message)
    }
  }
  return {
    schedule() {
      if (!alive()) return
      clearTimeout(timer)
      timer = setTimeout(report, 3000)
      timer.unref()
    },
    close() { clearTimeout(timer) }
  }
}

export function apply(ctx, config = {}) {
  const exe = findGitBash(process.env, config.executable)
  const restore = prependBin(process.env, exe)
  let current, detach, status
  function remove() {
    current = undefined
    status?.close()
    detach?.()
    status = detach = undefined
  }
  ctx.effect(() => () => { remove(); restore() })
  ctx.on('internal/service', (key, service) => {
    if (key !== 'agentPresets' || current === service) return
    remove()
    if (!service) return
    current = service
    if (config.diagnostics === true) status = diagnostics(ctx, exe, service, () => current === service)
    detach = watchRegistry(service, exe, config, status?.schedule)
    status?.schedule()
  })
  ctx.provide('gitBashReady', { executable: exe })
}
