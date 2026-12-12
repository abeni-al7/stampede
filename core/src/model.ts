// The scenario: one service, a population of clients, a fault, and the client
// policies to compare. Times are in milliseconds unless a name says otherwise.

export type QueueOrder = 'fifo' | 'lifo'

export interface Service {
  workers: number
  /** Mean service time in ms; times are drawn from a lognormal with this mean. */
  serviceMs: number
  /** Spread of the lognormal (sigma of the underlying normal); 0.5 is a typical web service. */
  spread: number
  /** Requests waiting beyond this are rejected at once with an error. 0 means unlimited. */
  queueLimit: number
  order: QueueOrder
  /** Drop a request when it reaches a worker after waiting longer than this. 0 means never. */
  shedAfterMs: number
}

export interface Fault {
  startS: number
  durationS: number
  /** Service time multiplier while the fault lasts. */
  slowdown: number
  /** Share of workers lost while the fault lasts, 0 to 0.9. */
  lostWorkers: number
}

export interface Load {
  /** User requests per second. */
  rps: number
  /** Client timeout per attempt. */
  timeoutMs: number
  /** Seconds simulated in total. */
  durationS: number
}

export type Backoff = 'none' | 'exponential' | 'jitter'

export interface Policy {
  id: string
  name: string
  /** Extra attempts after the first. */
  retries: number
  backoff: Backoff
  /** First backoff delay; doubles each retry, capped at 20x. */
  baseMs: number
  /** Retries allowed per first attempt, across all clients (a retry budget). 0 means no budget. */
  budget: number
  breaker: boolean
}

export interface Scenario {
  v: 1
  name: string
  seed: number
  service: Service
  load: Load
  fault: Fault
  policies: Policy[]
}

export class ScenarioError extends Error {
  override name = 'ScenarioError'
}

const between = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi

/** Throws unless the scenario is within the limits the simulator is built for. */
export function checkScenario(s: Scenario): Scenario {
  if (!s || s.v !== 1) throw new ScenarioError('Not a Stampede scenario.')
  if (typeof s.name !== 'string' || !s.name.trim() || s.name.length > 80) throw new ScenarioError('The name must be 1 to 80 characters.')
  if (!Number.isInteger(s.seed) || s.seed < 0 || s.seed > 2 ** 31) throw new ScenarioError('The seed must be a whole number.')
  const v = s.service
  if (!v || !Number.isInteger(v.workers) || !between(v.workers, 1, 200)) throw new ScenarioError('Workers must be 1 to 200.')
  if (!between(v.serviceMs, 1, 5000)) throw new ScenarioError('Service time must be 1 ms to 5 s.')
  if (!between(v.spread, 0, 1.5)) throw new ScenarioError('Spread must be 0 to 1.5.')
  if (!Number.isInteger(v.queueLimit) || !between(v.queueLimit, 0, 100_000)) throw new ScenarioError('The queue limit must be 0 to 100,000.')
  if (v.order !== 'fifo' && v.order !== 'lifo') throw new ScenarioError('Queue order must be fifo or lifo.')
  if (!between(v.shedAfterMs, 0, 60_000)) throw new ScenarioError('Shedding must be 0 to 60 s.')
  const l = s.load
  if (!l || !between(l.rps, 1, 2000)) throw new ScenarioError('Load must be 1 to 2,000 requests a second.')
  if (!between(l.timeoutMs, 10, 60_000)) throw new ScenarioError('The timeout must be 10 ms to 60 s.')
  if (!Number.isInteger(l.durationS) || !between(l.durationS, 30, 900)) throw new ScenarioError('A run lasts 30 s to 15 minutes.')
  const f = s.fault
  if (!f || !between(f.startS, 0, l.durationS) || !between(f.durationS, 0, l.durationS)) throw new ScenarioError('The fault must fall inside the run.')
  if (!between(f.slowdown, 1, 50)) throw new ScenarioError('The slowdown must be 1x to 50x.')
  if (!between(f.lostWorkers, 0, 0.9)) throw new ScenarioError('Lost workers must be 0% to 90%.')
  if (!Array.isArray(s.policies) || s.policies.length < 1 || s.policies.length > 8) throw new ScenarioError('A scenario compares 1 to 8 policies.')
  const ids = new Set<string>()
  for (const p of s.policies) {
    if (!p || typeof p.id !== 'string' || !/^[a-z0-9-]{1,32}$/.test(p.id) || ids.has(p.id)) throw new ScenarioError('Each policy needs a unique id.')
    ids.add(p.id)
    if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 60) throw new ScenarioError('A policy name must be 1 to 60 characters.')
    if (!Number.isInteger(p.retries) || !between(p.retries, 0, 10)) throw new ScenarioError('Retries must be 0 to 10.')
    if (!['none', 'exponential', 'jitter'].includes(p.backoff)) throw new ScenarioError('Backoff must be none, exponential or jitter.')
    if (!between(p.baseMs, 0, 10_000)) throw new ScenarioError('The base delay must be 0 to 10 s.')
    if (!between(p.budget, 0, 1)) throw new ScenarioError('The retry budget must be 0 to 1.')
    if (typeof p.breaker !== 'boolean') throw new ScenarioError('The breaker must be on or off.')
  }
  // Bound the work: every attempt is a handful of events.
  if (l.rps * l.durationS * (1 + Math.max(...s.policies.map((p) => p.retries))) > 3_000_000) {
    throw new ScenarioError('This scenario would simulate too many attempts; lower the load, the run length or the retries.')
  }
  return s
}

export const POLICIES: Policy[] = [
  { id: 'none', name: 'No retries', retries: 0, backoff: 'none', baseMs: 0, budget: 0, breaker: false },
  { id: 'immediate', name: 'Retry at once, 3 times', retries: 3, backoff: 'none', baseMs: 0, budget: 0, breaker: false },
  { id: 'backoff', name: 'Exponential backoff', retries: 3, backoff: 'exponential', baseMs: 100, budget: 0, breaker: false },
  { id: 'jitter', name: 'Backoff with jitter', retries: 3, backoff: 'jitter', baseMs: 100, budget: 0, breaker: false },
  { id: 'budget', name: 'Jitter and a 10% budget', retries: 3, backoff: 'jitter', baseMs: 100, budget: 0.1, breaker: false },
  { id: 'breaker', name: 'Jitter and a breaker', retries: 3, backoff: 'jitter', baseMs: 100, budget: 0, breaker: true },
]

export function baseScenario(): Scenario {
  return {
    v: 1,
    name: 'Dependency hiccup',
    seed: 7,
    service: { workers: 16, serviceMs: 40, spread: 0.5, queueLimit: 0, order: 'fifo', shedAfterMs: 0 },
    load: { rps: 300, timeoutMs: 1000, durationS: 180 },
    fault: { startS: 30, durationS: 20, slowdown: 3, lostWorkers: 0 },
    policies: POLICIES.map((p) => ({ ...p })),
  }
}

/** A shared scenario is the scenario itself; results are recomputed from the seed. */
export type SharedScenario = Scenario

/**
 * Checks a scenario from outside (a shared link, a file) and rebuilds it from
 * known fields only, so nothing else it carried reaches the page.
 */
export function checkShared(raw: unknown): Scenario {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ScenarioError('Not a Stampede scenario.')
  const s = checkScenario(raw as Scenario)
  return {
    v: 1,
    name: s.name,
    seed: s.seed,
    service: {
      workers: s.service.workers,
      serviceMs: s.service.serviceMs,
      spread: s.service.spread,
      queueLimit: s.service.queueLimit,
      order: s.service.order,
      shedAfterMs: s.service.shedAfterMs,
    },
    load: { rps: s.load.rps, timeoutMs: s.load.timeoutMs, durationS: s.load.durationS },
    fault: { startS: s.fault.startS, durationS: s.fault.durationS, slowdown: s.fault.slowdown, lostWorkers: s.fault.lostWorkers },
    policies: s.policies.map((p) => ({ id: p.id, name: p.name, retries: p.retries, backoff: p.backoff, baseMs: p.baseMs, budget: p.budget, breaker: p.breaker })),
  }
}
