// What a run means: did the service recover once the fault was over, and what
// did each policy cost the people waiting on it.

import type { Scenario } from './model.ts'
import type { Run } from './sim.ts'

export type Verdict = 'steady' | 'recovered' | 'stuck'

export interface Score {
  run: Run
  verdict: Verdict
  /** Seconds after the fault ended until the service was healthy for good; null when stuck or never hurt. */
  recoveryS: number | null
  /** Share of user requests that eventually succeeded. */
  success: number
  /** Attempts per user request over the whole run. */
  amplification: number
  /** The worst one-second ratio of attempts sent to user requests arriving. */
  peakAmplification: number
  /** Share of server work spent on answers nobody was waiting for. */
  wasted: number
  /** p99 latency of successful requests from the fault's start to the end of the run, in ms. */
  p99After: number
  /** Seconds the service was unhealthy. */
  unhealthyS: number
}

/** A second is healthy when nearly everyone arriving gets an answer, allowing for arrival noise. */
export function healthyFloor(rps: number): number {
  return Math.max(0, 0.85 * rps - 2 * Math.sqrt(rps))
}

/** Seconds at the end that must be healthy before a run counts as recovered. */
export const SETTLE_S = 15

export function score(s: Scenario, run: Run): Score {
  const { ok, users, first, retries, p99 } = run.series
  const n = ok.length
  const floor = healthyFloor(s.load.rps)
  const faultEnd = Math.min(n, s.fault.startS + s.fault.durationS)
  // Skip the first seconds while the arrivals ramp up from an empty service.
  const from = Math.min(3, n)
  let lastBad = -1
  let unhealthyS = 0
  for (let b = from; b < n; b++) {
    if (ok[b]! < floor) {
      lastBad = b
      unhealthyS++
    }
  }
  let verdict: Verdict
  let recoveryS: number | null = null
  if (lastBad === -1) verdict = 'steady'
  else if (lastBad + 1 <= n - SETTLE_S) {
    verdict = 'recovered'
    recoveryS = Math.max(0, lastBad + 1 - faultEnd)
  } else verdict = 'stuck'

  let peak = 0
  for (let b = from; b < n; b++) {
    if (users[b]! > 0) peak = Math.max(peak, (first[b]! + retries[b]!) / users[b]!)
  }
  let worstP99 = 0
  for (let b = Math.min(n, s.fault.startS); b < n; b++) worstP99 = Math.max(worstP99, p99[b]!)

  const t = run.totals
  return {
    run,
    verdict,
    recoveryS,
    success: t.users ? t.ok / t.users : 1,
    amplification: t.users ? t.attempts / t.users : 0,
    peakAmplification: peak,
    wasted: t.completions ? t.wasted / t.completions : 0,
    p99After: worstP99,
    unhealthyS,
  }
}

const ORDER: Record<Verdict, number> = { steady: 0, recovered: 1, stuck: 2 }

/** Best first: never hurt, then recovered soonest, then most requests served. */
export function ranked(scores: Score[]): Score[] {
  return [...scores].sort(
    (a, b) =>
      ORDER[a.verdict] - ORDER[b.verdict] ||
      (a.recoveryS ?? 0) - (b.recoveryS ?? 0) ||
      b.success - a.success,
  )
}
