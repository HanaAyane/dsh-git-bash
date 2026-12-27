import test from 'node:test'
import assert from 'node:assert/strict'
import { findGitBash, prependBin } from '../index.js'
import { adaptPreset, watchRegistry } from '../presets.js'

const exe = 'D:\\Git\\bin\\bash.exe'
const row = (name, disabled) => ({ name: '@deepseek-ai/dsh-' + name, disabled })
const win = { __jsExpr: "process.platform === 'win32'" }
const other = { __jsExpr: "process.platform !== 'win32'" }

test('Git layout wins over WSL and late or repeated PATH entries; restore exactly', () => {
  const PATH = 'C:\\Windows\\System32;D:\\Git\\usr\\bin;D:\\Git\\bin;D:\\Git\\cmd'
  const env = { PATH }
  assert.equal(findGitBash(env, undefined, p => p.startsWith('D:\\Git\\')), exe)
  assert.throws(() => findGitBash(env, undefined, p => p.endsWith('bash.exe')))
  const restore = prependBin(env, exe)
  assert.equal(env.PATH, 'D:\\Git\\bin;C:\\Windows\\System32;D:\\Git\\usr\\bin;D:\\Git\\cmd')
  restore()
  assert.equal(env.PATH, PATH)
})

test('respect shell-less, disabled, and conditional modes', () => {
  for (const plugins of [[], [row('tool-web')], [row('tool-bash', true), row('tool-pwsh', true)],
    [row('tool-bash', win), row('tool-pwsh', {__jsExpr: 'customPolicy'})]]) {
    assert.deepEqual(adaptPreset({ plugins }, exe).plugins, plugins)
  }
})

test('standard management tool opt-out is local, no modification of caller data', () => {
  const definition = { id: 'standard', plugins: [row('tool-bash', win), row('tool-pwsh', other),
    row('plugin-manager/tools'), row('plugin-market/tools'), row('tool-document')] }
  const options = { disableStandardPluginTools: true }
  const result = adaptPreset(definition, exe, options)
  assert.deepEqual(result.plugins.map(p => p.disabled), [false, true, true, true, undefined])
  assert.deepEqual(adaptPreset(result, exe, options), result)
  assert.equal(definition.plugins[0].disabled, win)
  assert.equal(adaptPreset({...definition, id:'ptc'}, exe, options).plugins[2].disabled, undefined)
})

test('persistent mode switches tool and PTY together and keeps the timeout', () => {
  const plugins = [{ group: true, config: [
    {...row('terminal-bash', win), config:{timeoutMs: 12345}},
    {...row('terminal-bash', other), config:{shellDialect:'pwsh'}},
    row('tool-bash-persistent', win), row('tool-pwsh-persistent', other)
  ] }]
  const result = adaptPreset({plugins}, exe).plugins[0].config
  assert.deepEqual(result.map(r => r.disabled), [false, true, false, true])
  assert.deepEqual(result[0].config, {timeoutMs:12345, shellDialect:'bash', shellPath:exe})
})

test('dynamic presets keep registration context and disposer; hook detaches', () => {
  const target = {register(def) { return [this.caller, def.plugins[0].name] }}
  const old = target.register
  const undo = watchRegistry(target, exe)
  assert.deepEqual(target.register.call({caller:42}, {plugins:[row('tool-pwsh')]}), [42,row('tool-bash').name])
  undo()
  assert.equal(target.register, old)
})
