// agents — running, listing, installing and removing LASTING agents.
//
// The rules live in ../contractor/agents.mjs. This file is the part that
// touches the disk, the sandbox and launchd.
//
//   node ops/graph/contractor.mjs agent list
//   node ops/graph/contractor.mjs agent run <id>            one run now; opens the report
//   node ops/graph/contractor.mjs agent install <id>        shows what installing would do
//   node ops/graph/contractor.mjs agent install <id> --yes  schedules it and registers the unit
//   node ops/graph/contractor.mjs agent remove <id> --yes   stops it; the schedule file moves to _to_delete
//
// Nothing here is done by a hire. An agent that is merged but not installed
// does nothing at all.
import { execFileSync } from 'node:child_process'
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as G from '../contractor/agents.mjs'
import { realDesk, sealProfile } from './answer.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../..')

export class AgentStop extends Error {}

/** Everything that touches the Mac — faked in tests. */
export function realMac(root = ROOT) {
  const desk = realDesk(root)
  const launchAgents = join(homedir(), 'Library/LaunchAgents')
  const estate = resolve(root, '..')
  return {
    ids() { const d = join(root, 'ops/agents'); return existsSync(d) ? readdirSync(d).filter((f) => existsSync(join(d, f, 'manifest.json'))).sort() : [] },
    read(id, name) { const p = join(root, 'ops/agents', id, name); return existsSync(p) ? readFileSync(p, 'utf8') : '' },
    /** Uncommitted or unmerged work is not installed: only what came in through a pull request runs by itself. */
    dirty(id) {
      const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
      try {
        if (git('status', '--porcelain', '--', `ops/agents/${id}`)) return 'its folder has changes that are not committed'
        if (git('diff', '--name-only', 'origin/main', '--', `ops/agents/${id}`)) return 'its folder differs from main — merge its pull request and update this Mac first'
        return null
      } catch { return 'git could not confirm that its folder matches main' }
    },
    /** A fresh run folder: the league files, the agent, the runner. Returns the live snapshot (or {missing}). */
    async open(id, folder, input) {
      const snap = await desk.open(folder)
      for (const f of ['agent.mjs']) copyFileSync(join(root, 'ops/agents', id, f), join(folder, f))
      copyFileSync(join(root, 'ops/contractor/agent-runner.mjs'), join(folder, 'agent-runner.mjs'))
      const last = join(root, 'out/agents', id, 'last.json')
      // A stale last.json from the run before must not survive a first run after a reset.
      writeFileSync(join(folder, 'last.json'), existsSync(last) ? readFileSync(last, 'utf8') : 'null')
      writeFileSync(join(folder, 'input.json'), JSON.stringify(input))
      return snap
    },
    run(folder) {
      const real = execFileSync('/bin/pwd', ['-P'], { cwd: folder, encoding: 'utf8' }).trim()
      return execFileSync('/usr/bin/sandbox-exec', ['-p', sealProfile(real), process.execPath, 'agent-runner.mjs'], { cwd: real, encoding: 'utf8', timeout: 120 * 1000, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: '/usr/bin:/bin' } })
    },
    keep(id, name, text) { const d = join(root, 'out/agents', id); mkdirSync(d, { recursive: true }); writeFileSync(join(d, name), text); return join(d, name) },
    log(id, line) { const d = join(root, 'out/agents', id); mkdirSync(d, { recursive: true }); appendFileSync(join(d, 'runs.log'), `${line}\n`) },
    folder(id) { return join(root, 'out/agents', id, 'run') },
    show(path) { try { execFileSync('/usr/bin/open', [path], { stdio: 'ignore' }) } catch { /* the path is printed anyway */ } },
    notify(text) { try { execFileSync('/usr/bin/osascript', ['-e', `display notification ${JSON.stringify(text)} with title "IFFL agent"`], { stdio: 'ignore' }) } catch { /* never fail on a notification */ } },
    plistPath(id) { return join(launchAgents, `${G.label(id)}.plist`) },
    installed(id) { return existsSync(join(launchAgents, `${G.label(id)}.plist`)) },
    install(id, xml) {
      const p = join(launchAgents, `${G.label(id)}.plist`)
      mkdirSync(join(root, 'out/agents', id), { recursive: true })
      writeFileSync(p, xml)
      execFileSync('/bin/launchctl', ['load', p], { stdio: 'ignore' })
      return p
    },
    /** REGISTER EVERY AGENT: the estate must know about anything that runs by itself. */
    register() {
      const script = join(estate, 'agent-control-center/scripts/register_launchd_units.py')
      if (!existsSync(script)) return 'the estate register script was not found'
      try { execFileSync('python3', [script, '--auto'], { stdio: 'ignore', timeout: 120 * 1000 }); return null } catch (e) { return String(e.message ?? e).slice(0, 160) }
    },
    /** Never deleted: the schedule file is unloaded and moved to the estate's _to_delete folder. */
    remove(id) {
      const p = join(launchAgents, `${G.label(id)}.plist`)
      try { execFileSync('/bin/launchctl', ['unload', p], { stdio: 'ignore' }) } catch { /* not loaded */ }
      const bin = join(estate, '_to_delete')
      mkdirSync(bin, { recursive: true })
      const dest = join(bin, `${G.label(id)}.plist.removed-${new Date().toISOString().slice(0, 10)}`)
      renameSync(p, dest)
      return dest
    },
    root,
  }
}

function manifestOf(mac, id) {
  if (!mac.ids().includes(id)) throw new AgentStop(`there is no agent '${id}' in ops/agents — \`agent list\` shows what exists`)
  const bad = G.folderProblems(id, (name) => mac.read(id, name))
  if (bad.length) throw new AgentStop(`'${id}' fails its checks: ${bad.join('; ').slice(0, 300)}`)
  return JSON.parse(mac.read(id, 'manifest.json'))
}

/** One run. Returns {result, file}. A scheduled run speaks only when the agent says to, or when it broke. */
export async function runAgent(id, { mac = realMac(), scheduled = false, now = () => new Date(), say = console.log } = {}) {
  const at = now().toISOString()
  try {
    const m = manifestOf(mac, id)
    const folder = mac.folder(id)
    const snap = await mac.open(id, folder, { now: at, live: m.live })
    if (m.live.length && snap?.missing) throw new AgentStop(`the live database could not be read (${snap.missing}) — is gcloud signed in?`)
    let printed
    try { printed = mac.run(folder) } catch (e) { throw new AgentStop(`it crashed: ${String(e.stderr || e.message || e).trim().split('\n').slice(-3).join(' ').slice(0, 240)}`) }
    const cut = printed.lastIndexOf(G.MARK)
    let result = null
    try { result = JSON.parse(printed.slice(cut + G.MARK.length)) } catch { /* judged below */ }
    const bad = cut < 0 ? ['it did not return a result'] : G.outputProblems(result)
    if (bad.length) throw new AgentStop(`its result cannot be used: ${bad.join('; ').slice(0, 240)}`)
    mac.keep(id, 'last.json', JSON.stringify(result))
    const file = mac.keep(id, 'report.html', G.reportHtml(m, result, { at, live: m.live.length > 0 }))
    mac.log(id, `${at}  ${result.alert ? 'ALERT' : 'quiet'}  ${result.headline}`)
    say(`[agent ${id}] ${result.alert ? 'ALERT — ' : ''}${result.headline}`)
    say(`[agent ${id}] ${file}`)
    if (result.alert) mac.notify(`${m.name}: ${result.headline}`)
    if (!scheduled) mac.show(file)
    return { result, file }
  } catch (e) {
    const why = e instanceof AgentStop ? e.message : `something broke outside the agent — ${e.message}`
    try { mac.log(id, `${at}  FAILED  ${why}`) } catch { /* the folder may not exist */ }
    say(`[agent ${id}] FAILED — ${why}`)
    if (scheduled) mac.notify(`Agent ${id} failed: ${why.slice(0, 120)}`)
    return { failed: why }
  }
}

export function listAgents({ mac = realMac(), say = console.log } = {}) {
  const ids = mac.ids()
  if (!ids.length) { say('[agents] none yet — ask for one: build "every Monday morning, tell me …"'); return [] }
  return ids.map((id) => {
    let line
    try {
      const m = manifestOf(mac, id)
      line = `${id.padEnd(24)} ${mac.installed(id) ? 'INSTALLED    ' : 'not installed'}  ${G.scheduleText(m.schedule)} — ${m.name}`
    } catch (e) { line = `${id.padEnd(24)} BROKEN — ${e.message}` }
    say(`  ${line}`)
    return line
  })
}

/** Without `yes` it only describes. With it: one clean run first, then the schedule, then the estate's register. */
export async function installAgent(id, { mac = realMac(), yes = false, say = console.log, now = () => new Date() } = {}) {
  let m
  try { m = manifestOf(mac, id) } catch (e) { say(`[agents] ${e.message}`); return 1 }
  const dirty = mac.dirty(id)
  if (dirty) { say(`[agents] '${id}' cannot be installed: ${dirty}`); return 1 }
  if (mac.installed(id)) { say(`[agents] '${id}' is already installed (${mac.plistPath(id)})`); return 0 }
  say(`[agents] ${m.name}`)
  say(`  what:   ${m.what}`)
  say(`  when:   ${G.scheduleText(m.schedule)}, this Mac's local time`)
  say(`  reads:  the league files in data/${m.live.length ? `, and from the live database: ${m.live.join(', ')}` : ' — nothing from the live database'}`)
  say('  can do: a private report and a Mac notification. No network, no writes, no hires, no posts.')
  say(`  file:   ${mac.plistPath(id)}`)
  if (!yes) { say(`[agents] nothing was installed. To install it: node ops/graph/contractor.mjs agent install ${id} --yes`); return 0 }
  const trial = await runAgent(id, { mac, scheduled: true, now, say })
  if (trial.failed) { say('[agents] not installed: its trial run failed (above)'); return 1 }
  const path = mac.install(id, G.plistXml(m, mac.root))
  say(`[agents] installed: ${path}`)
  const why = mac.register()
  say(why
    ? `[agents] NOT REGISTERED (${why}). Register it by hand: python3 ~/claude-agents/agent-control-center/scripts/register_launchd_units.py --auto`
    : '[agents] registered as a unit. To finish: commit and push agent-control-center, then run its scripts/rudy.command')
  say(`[agents] to stop it: node ops/graph/contractor.mjs agent remove ${id} --yes`)
  return why ? 1 : 0
}

export function removeAgent(id, { mac = realMac(), yes = false, say = console.log } = {}) {
  if (!G.AGENT_ID.test(String(id ?? ''))) { say('[agents] which agent? `agent list` shows them'); return 1 }
  if (!mac.installed(id)) { say(`[agents] '${id}' is not installed — nothing to stop`); return 0 }
  if (!yes) { say(`[agents] this would stop '${id}' and move its schedule file to ~/claude-agents/_to_delete. To do it: agent remove ${id} --yes`); return 0 }
  say(`[agents] stopped. Its schedule file is now ${mac.remove(id)} — its code stays in ops/agents/${id}, and its unit in agent.json is yours to retire.`)
  return 0
}
