// agent-runner — the only thing that calls a lasting agent's run().
//
// The contractor copies this file beside the agent and the league files, then
// starts it SEALED (no network, no writes, no reads outside this folder). It
// gathers the input, calls run(), and prints what came back after a marker,
// so a stray console.log in the agent cannot be mistaken for the result.
import { existsSync, readFileSync, readdirSync } from 'node:fs'

const MARK = '\n@@IFFL-AGENT-RESULT@@\n'

const input = JSON.parse(readFileSync('input.json', 'utf8'))
const files = {}
for (const f of readdirSync('data')) files[`data/${f}`] = readFileSync(`data/${f}`, 'utf8')
if (existsSync('definitions.md')) files['definitions.md'] = readFileSync('definitions.md', 'utf8')
for (const f of input.live) files[f] = JSON.parse(readFileSync(f, 'utf8'))
const last = existsSync('last.json') ? JSON.parse(readFileSync('last.json', 'utf8')) : null

const { run } = await import('./agent.mjs')
const out = await run({ files, last, now: input.now })
process.stdout.write(MARK + JSON.stringify(out ?? null))
