#!/usr/bin/env node
// stampede run <scenario.json> | --builtin hiccup: the same simulator the web app runs.

import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { checkScenario, ScenarioError, type Scenario } from './model.ts'
import { BUILTINS } from './scenario.ts'
import { ranked, score, type Score } from './score.ts'
import { simulate } from './sim.ts'

const USAGE = `Usage:
  stampede run <scenario.json> [options]
  stampede run --builtin hiccup|deploy|cold-cache [options]

Options:
  --policy <id>      run only this policy from the scenario
  --fail-on <what>   stuck (default) or never: exit 1 when any policy run is stuck
  --format <f>       text (default) or json
`

function fail(message: string, code = 2): never {
  process.stderr.write(`stampede: ${message}\n`)
  process.exit(code)
}

function load(file: string | undefined, builtin: string | undefined): Scenario {
  if (builtin) {
    const b = BUILTINS.find((x) => x.id === builtin)
    if (!b) fail(`unknown built-in "${builtin}"; use ${BUILTINS.map((x) => x.id).join(', ')}`)
    return b.scenario()
  }
  if (!file) fail(`give a scenario file or --builtin\n\n${USAGE}`)
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    fail(`${file} is not readable JSON`)
  }
  try {
    return checkScenario(raw as Scenario)
  } catch (e) {
    if (e instanceof ScenarioError) fail(`${file}: ${e.message}`)
    throw e
  }
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`

function line(s: Score): string {
  const what = s.verdict === 'stuck' ? 'STUCK' : s.verdict === 'steady' ? 'never overloaded' : `recovered ${s.recoveryS}s after the fault`
  return [
    s.run.policy.name.padEnd(28),
    what.padEnd(30),
    `served ${pct(s.success)}`.padEnd(14),
    `${s.amplification.toFixed(2)} attempts/request (peak ${s.peakAmplification.toFixed(1)}x)`.padEnd(38),
    `wasted ${pct(s.wasted)}`,
  ].join(' ')
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    builtin: { type: 'string' },
    policy: { type: 'string' },
    'fail-on': { type: 'string', default: 'stuck' },
    format: { type: 'string', default: 'text' },
    help: { type: 'boolean', short: 'h' },
  },
})

if (values.help || positionals[0] !== 'run') {
  process.stdout.write(USAGE)
  process.exit(values.help ? 0 : 2)
}
if (!['stuck', 'never'].includes(values['fail-on']!)) fail('--fail-on is stuck or never')
if (!['text', 'json'].includes(values.format!)) fail('--format is text or json')

const scenario = load(positionals[1], values.builtin)
const policies = values.policy ? scenario.policies.filter((p) => p.id === values.policy) : scenario.policies
if (!policies.length) fail(`no policy "${values.policy}" in this scenario`)

const scores = ranked(policies.map((p) => score(scenario, simulate(scenario, p))))

if (values.format === 'json') {
  const out = scores.map(({ run, ...rest }) => ({ policy: run.policy, totals: run.totals, ...rest }))
  process.stdout.write(`${JSON.stringify({ scenario: scenario.name, seed: scenario.seed, scores: out }, null, 2)}\n`)
} else {
  const f = scenario.fault
  process.stdout.write(
    `${scenario.name}: ${scenario.load.rps} requests/s for ${scenario.load.durationS}s; fault at ${f.startS}s for ${f.durationS}s` +
      ` (${f.slowdown}x slower, ${Math.round(f.lostWorkers * 100)}% of workers lost). Simulated, seed ${scenario.seed}.\n\n`,
  )
  for (const s of scores) process.stdout.write(`${line(s)}\n`)
}

if (values['fail-on'] === 'stuck' && scores.some((s) => s.verdict === 'stuck')) process.exit(1)
