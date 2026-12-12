// A small pool of workers. Each scenario change gets a new token; answers for
// an older token are dropped, so dragging a slider never shows a stale mix.

import { checkScenario, score, type Scenario, type Score } from '@stampede/core'
import type { Done, Job } from './sim.worker.ts'

export interface Progress {
  token: number
  scores: Map<string, Score>
  pending: number
  ms: number
}

export class Runner {
  private workers: Worker[] = []
  private idle: Worker[] = []
  private queue: Job[] = []
  private token = 0
  private current: Progress | null = null
  private scenario: Scenario | null = null

  constructor(private onProgress: (p: Progress) => void) {
    const n = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1))
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<Done>) => this.done(w, e.data)
      this.workers.push(w)
      this.idle.push(w)
    }
  }

  run(scenario: Scenario): void {
    checkScenario(scenario)
    this.token++
    this.scenario = scenario
    this.current = { token: this.token, scores: new Map(), pending: scenario.policies.length, ms: 0 }
    this.queue = scenario.policies.map((policy) => ({ token: this.token, scenario, policy }))
    this.pump()
  }

  dispose(): void {
    for (const w of this.workers) w.terminate()
  }

  private pump() {
    while (this.idle.length && this.queue.length) this.idle.pop()!.postMessage(this.queue.shift()!)
  }

  private done(w: Worker, d: Done) {
    this.idle.push(w)
    if (this.current && this.scenario && d.token === this.current.token) {
      const scores = new Map(this.current.scores)
      scores.set(d.policyId, score(this.scenario, d.run))
      this.current = { ...this.current, scores, pending: this.current.pending - 1, ms: Math.max(this.current.ms, d.ms) }
      this.onProgress(this.current)
    }
    this.pump()
  }
}
