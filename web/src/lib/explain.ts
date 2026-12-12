// The Explain prompt. Gemini sees the scenario's settings and the board, never
// the per-second series, and cites policies as [P1] so every claim traces to a
// row.

import type { Policy, Scenario, Score } from '@stampede/core'
import { ms, pct, secs } from './format.ts'

export function policyText(p: Policy): string {
  if (p.retries === 0) return 'no retries'
  const wait = p.backoff === 'none' ? 'immediately' : p.backoff === 'exponential' ? `after exponential backoff from ${p.baseMs} ms` : `after exponential backoff from ${p.baseMs} ms with full jitter`
  const extras = [p.budget ? `retries capped at ${pct(p.budget, 0)} of requests` : '', p.breaker ? 'a circuit breaker shared by the fleet' : ''].filter(Boolean)
  return `up to ${p.retries} retries ${wait}${extras.length ? `, ${extras.join(', ')}` : ''}`
}

export function verdictText(s: Score): string {
  if (s.verdict === 'steady') return 'never overloaded'
  if (s.verdict === 'stuck') return 'stuck: still overloaded at the end of the run'
  return `recovered ${secs(s.recoveryS ?? 0)} after the fault ended`
}

export function buildPrompt(s: Scenario, scores: Score[]): string {
  const v = s.service
  const capacity = (v.workers / v.serviceMs) * 1000
  const lines = [
    'You are reviewing a discrete-event simulation of client retry policies against one service. It is a simulation, not production data.',
    `Service: ${v.workers} workers, mean service time ${ms(v.serviceMs)} (capacity about ${Math.round(capacity)} requests/s), ${v.order.toUpperCase()} queue${v.queueLimit ? ` limited to ${v.queueLimit}` : ' with no limit'}${v.shedAfterMs ? `, requests that waited over ${ms(v.shedAfterMs)} are dropped` : ''}.`,
    `Load: ${s.load.rps} user requests/s arriving independently (an open system), client timeout ${ms(s.load.timeoutMs)}, run of ${secs(s.load.durationS)}.`,
    `Fault: from ${s.fault.startS} s for ${s.fault.durationS} s, service time ×${s.fault.slowdown}${s.fault.lostWorkers ? ` and ${pct(s.fault.lostWorkers, 0)} of workers lost` : ''}.`,
    '',
    'Policies, same users and same fault for each:',
  ]
  scores.forEach((sc, i) => {
    lines.push(
      `[P${i + 1}] ${sc.run.policy.name}: ${policyText(sc.run.policy)}.`,
      `  ${verdictText(sc)}; served ${pct(sc.success)} of users; ${sc.amplification.toFixed(2)} attempts per request (peak ${sc.peakAmplification.toFixed(1)}× in one second); ${pct(sc.wasted)} of server work was for clients that had already timed out; unhealthy for ${secs(sc.unhealthyS)}.`,
    )
  })
  lines.push(
    '',
    'Write at most 170 words in plain prose, no headings, no bullet points, no bold.',
    'Explain why the stuck policies stayed stuck after the fault was over, and which single change (client or server) breaks the loop here.',
    'Cite every policy as [P1]. Use only the numbers above; do not invent policies or figures.',
  )
  return lines.join('\n')
}

/** Splits the answer into text and citations, flagging any citation that does not exist. */
export function citations(text: string, policies: number): { text: string; ref?: { n: number; known: boolean } }[] {
  const out: { text: string; ref?: { n: number; known: boolean } }[] = []
  const re = /\[P(\d{1,2})\]/g
  let last = 0
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) })
    const n = Number(m[1])
    out.push({ text: m[0], ref: { n, known: n >= 1 && n <= policies } })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last) })
  return out
}
