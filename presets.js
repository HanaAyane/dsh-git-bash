const pkg = name => '@deepseek-ai/dsh-' + name
const platformCheck = /^process\.platform\s*(===?|!==?)\s*(['"])win32\2$/

// Resolve only the host's known Windows switches. Never evaluate user code.
function enabled(row) {
  if (row.disabled == null || typeof row.disabled === 'boolean') return !row.disabled
  const match = platformCheck.exec(row.disabled?.__jsExpr?.trim())
  return match ? match[1].startsWith('!') : undefined
}

function preferBash(rows, bashName, pwshName) {
  const bash = rows.filter(row => row.name === pkg(bashName))
  const pwsh = rows.filter(row => row.name === pkg(pwshName))
  if (!pwsh.some(enabled)) return
  // An explicit opt-out of both tools or a conditional policy is left intact.
  if ([...bash, ...pwsh].some(row => enabled(row) === undefined)) return
  if (!bash.length) {
    const row = pwsh.find(enabled)
    row.name = pkg(bashName)
    if (row.config?.description) delete row.config.description
    return
  }
  if (!bash.some(enabled)) bash[0].disabled = false
  for (const row of pwsh) row.disabled = true
}

function adaptGroup(rows, exe) {
  for (const row of rows) {
    if (row.group === true && Array.isArray(row.config)) adaptGroup(row.config, exe)
  }
  preferBash(rows, 'tool-bash', 'tool-pwsh')
  const pty = rows.filter(row => row.name === pkg('terminal-bash'))
  if (!pty.length || pty.some(row => enabled(row) === undefined)) return
  if (!pty.some(enabled)) return
  const persistent = rows.filter(row => [pkg('tool-bash-persistent'), pkg('tool-pwsh-persistent')].includes(row.name))
  if (!persistent.some(enabled) || persistent.some(row => enabled(row) === undefined)) return
  preferBash(rows, 'tool-bash-persistent', 'tool-pwsh-persistent')
  const backend = pty.find(row => (row.config?.shellDialect ?? 'bash') === 'bash') ?? pty.find(enabled)
  for (const row of pty) row.disabled = row !== backend
  const config = backend.config ??= {}
  if (config.shellDialect === 'pwsh') delete config.shellArgs
  config.shellDialect = 'bash'
  config.shellPath = exe
}

export function adaptPreset(definition, exe, options = {}) {
  if (!Array.isArray(definition?.plugins)) return definition
  const plugins = structuredClone(definition.plugins)
  adaptGroup(plugins, exe)
  if (definition.id === 'standard' && options.disableStandardPluginTools === true) {
    for (const row of plugins) {
      if ([pkg('plugin-manager/tools'), pkg('plugin-market/tools')].includes(row.name)) row.disabled = true
    }
  }
  return { ...definition, plugins }
}

// Wrap only this live service instance. The caller's Cordis context determines
// relative module resolution and must be passed through verbatim.
export function watchRegistry(registry, exe, options, changed) {
  const original = registry.register
  const descriptor = Object.getOwnPropertyDescriptor(registry, 'register')
  function register(definition, ...args) {
    const result = original.call(this, adaptPreset(definition, exe, options), ...args)
    if (changed) Promise.resolve(result).then(changed, changed)
    return result
  }
  registry.register = register
  return () => {
    if (registry.register !== register) return
    if (descriptor) Object.defineProperty(registry, 'register', descriptor)
    else delete registry.register
  }
}
