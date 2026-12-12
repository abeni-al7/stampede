// Runs one policy through the scenario off the main thread.

import { simulate, type Policy, type Scenario, type Run } from '@stampede/core'

export interface Job {
  token: number
  scenario: Scenario
  policy: Policy
}

export interface Done {
  token: number
  policyId: string
  run: Run
  ms: number
}

self.onmessage = (e: MessageEvent<Job>) => {
  const { token, scenario, policy } = e.data
  const t0 = performance.now()
  const run = simulate(scenario, policy)
  const s = run.series
  const done: Done = { token, policyId: policy.id, run, ms: performance.now() - t0 }
  ;(self as unknown as Worker).postMessage(done, [
    s.users.buffer, s.first.buffer, s.retries.buffer, s.ok.buffer, s.failed.buffer, s.timeouts.buffer,
    s.rejected.buffer, s.wasted.buffer, s.queue.buffer, s.p50.buffer, s.p99.buffer,
  ] as ArrayBuffer[])
}
