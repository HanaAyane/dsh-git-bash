// Use DSH's own Node executable with the path to resources/app/dsh as argument.
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import * as plugin from '../index.js'
import { adaptPreset } from '../presets.js'

const host = path.resolve(process.argv[2])
const require = createRequire(path.join(host, 'package.json'))
const load = name => import(pathToFileURL(require.resolve('@deepseek-ai/' + name)))
const { Context } = await load('cordis')
const { default: Loader, EntryTree } = await load('cordis-plugin-loader')
const { parseEntryYaml } = await load('cordis-plugin-include')
const { default: Runtime } = await load('dsh-subprocess-local')
const { default: Bash } = await load('dsh-bash-local')
const Terminal = await load('dsh-terminal-bash')
const read = file => parseEntryYaml(readFileSync(file, 'utf8'))
const presets = path.join(host, 'node_modules/@deepseek-ai/dsh-web-app/presets')
const patch = read(new URL('../cordis.patch.yml', import.meta.url))
const gate = patch.find(p => p.id === 'agent-preset-registry').inject
const exe = plugin.findGitBash()
const ctx = new Context()
const before = process.env.PATH
try {
  await ctx.plugin(Loader)
  const definitions = new Map()
  const registry = { register(definition) { definitions.set(definition.id, definition) } }
  const original = registry.register
  // Exercise simultaneous startup with the real loader and a recording service.
  const tree = new EntryTree(ctx)
  const modules = {
    'dsh-git-bash': plugin,
    registry: { apply(ctx) { ctx.provide('agentPresets', registry) } },
    preset: { inject: ['agentPresets'], apply(ctx) {
      for (const id of ['standard','ptc','cordis','minimal','chat']) {
        ctx.agentPresets.register(read(path.join(presets,id + '.patch.yml'))[0].insert[0].config)
      }
    }}
  }
  tree.import = async name => modules[name]
  await tree.root.update([{id:'registry', name:'registry', inject:gate}, {id:'preset',name:'preset'}, ...patch[0].insert])
  await tree.await()
  for (const entry of tree.entries()) assert.equal(entry.fiber?.state, 2, entry.id)
  for (const id of ['standard','ptc','cordis','minimal','chat']) {
    const def = definitions.get(id)
    assert.ok(def)
    const source = read(path.join(presets,id + '.patch.yml'))[0].insert[0].config
    assert.deepEqual(def, adaptPreset(source,exe))
  }
  assert.notEqual(registry.register,original)
  console.log('Cordis service ordering and built-in presets OK')
  await ctx.plugin(Runtime)
  await ctx.plugin(Bash)
  const runtime = ctx.get('subprocess')
  const resolved = await runtime.resolveExecutable('bash')
  assert.equal(resolved.toLowerCase(),exe.toLowerCase())
  const shell = ctx.get('shell')
  const command = 'printf "Git=%s OS=%s\\n" "$BASH_VERSION" "$(uname -s)"'
  const result = await (await shell.execute(shell.resolve({command,timeoutMs:8000}))).result()
  console.log('DSH LocalBashExecutor',result.stdout.text.trim(),result.exitCode)
  assert.equal(result.exitCode,0)
  assert.match(result.stdout.text,/Git=\d.*OS=(MINGW|MSYS)/)

  const group = definitions.get('minimal').plugins.find(p=>p.id==='persistent-shell')
  const terminal = group.config.find(p=>p.name.endsWith('/dsh-terminal-bash') && !p.disabled)
  assert.equal(terminal.config.shellPath,exe)
  let backend
  ctx.provide('terminals',{registerBackend(b){backend=b}})
  ctx.provide('workingDirectory',{ensure:async()=>process.cwd()})
  // Isolated test context with the same local process backend; no live user policy is changed.
  ctx.provide('sandboxPolicy',{resolve:()=>({mode:'danger-full-access'})})
  await ctx.plugin(Terminal,{...terminal.config,timeoutMs:9000})
  assert.ok(backend)
  const session = await backend.spawn({owner:{ctx,id:'test',session:{}},sessionId:'git-bash-test',cwd:process.cwd()})
  try {
    await session.startSend({text:'export DSH_TEST_LOCAL=gitbash',submit:true}).done
    const second = await session.startSend({text:'echo "$DSH_TEST_LOCAL $BASH_VERSION"',submit:true}).done
    assert.match(second.viewport,/gitbash \d+\.\d+/)
    console.log('DSH persistent PTY OK',second.waitReason)
  } finally {
    await session.close('end test')
  }
} finally {
  await ctx.fiber.dispose()
  assert.equal(process.env.PATH,before)
}
