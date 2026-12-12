// A discrete-event simulation of a client fleet calling one service. Each
// policy runs against the same seed, so the arrivals and service times it sees
// are the same draws in the same order as far as the runs agree.

import type { Policy, Scenario } from './model.ts'

/** mulberry32: small, fast and good enough for a simulation. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Request {
  start: number
  retriesUsed: number
}

interface Attempt {
  req: Request
  retry: boolean
  queuedAt: number
  /** The client stopped waiting: a late response is wasted work. */
  abandoned: boolean
  /** A response (success or error) reached the client. */
  answered: boolean
}

// Event kinds as plain numbers: Node runs this file with types stripped, which rules out enums.
const Kind = { Arrive: 0, Send: 1, Done: 2, Timeout: 3, Reject: 4, Kick: 5 } as const
type Kind = (typeof Kind)[keyof typeof Kind]

interface Event {
  t: number
  seq: number
  kind: Kind
  attempt?: Attempt
  req?: Request
}

/** A binary min-heap on (t, seq). */
class Heap {
  private items: Event[] = []
  get size() {
    return this.items.length
  }
  push(e: Event) {
    const a = this.items
    a.push(e)
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (less(a[p]!, e)) break
      a[i] = a[p]!
      i = p
    }
    a[i] = e
  }
  pop(): Event {
    const a = this.items
    const top = a[0]!
    const last = a.pop()!
    if (a.length) {
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        if (l >= a.length) break
        const r = l + 1
        const c = r < a.length && less(a[r]!, a[l]!) ? r : l
        if (less(last, a[c]!)) break
        a[i] = a[c]!
        i = c
      }
      a[i] = last
    }
    return top
  }
}

const less = (x: Event, y: Event) => x.t < y.t || (x.t === y.t && x.seq < y.seq)

/** Per-second measurements for one policy. */
export interface Series {
  /** User requests arriving, whether or not they were sent. */
  users: Float64Array
  first: Float64Array
  retries: Float64Array
  ok: Float64Array
  failed: Float64Array
  timeouts: Float64Array
  rejected: Float64Array
  wasted: Float64Array
  queue: Float64Array
  p50: Float64Array
  p99: Float64Array
}

export interface Totals {
  users: number
  attempts: number
  ok: number
  failed: number
  completions: number
  wasted: number
}

export interface Run {
  policy: Policy
  series: Series
  totals: Totals
  events: number
}

function series(n: number): Series {
  const f = () => new Float64Array(n)
  return { users: f(), first: f(), retries: f(), ok: f(), failed: f(), timeouts: f(), rejected: f(), wasted: f(), queue: f(), p50: f(), p99: f() }
}

function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return 0
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!
}

export function simulate(s: Scenario, policy: Policy): Run {
  const { service, load, fault } = s
  const seconds = load.durationS
  const end = seconds * 1000
  const out = series(seconds)
  const latencies: number[][] = Array.from({ length: seconds }, () => [])
  const totals: Totals = { users: 0, attempts: 0, ok: 0, failed: 0, completions: 0, wasted: 0 }

  // Separate streams, so a policy that retries more does not shift the arrivals.
  const arrivals = rng(s.seed * 4 + 1)
  const work = rng(s.seed * 4 + 2)
  const jitter = rng(s.seed * 4 + 3)
  const breakerDraw = rng(s.seed * 4 + 4)

  const faultStart = fault.startS * 1000
  const faultEnd = faultStart + fault.durationS * 1000
  const inFault = (t: number) => t >= faultStart && t < faultEnd
  const lost = Math.round(service.workers * fault.lostWorkers)
  const capacity = (t: number) => (inFault(t) ? service.workers - lost : service.workers)
  const sigma = service.spread
  const mu = Math.log(service.serviceMs) - (sigma * sigma) / 2
  const serviceTime = (t: number) => {
    // Box-Muller for the normal draw behind the lognormal.
    const z = Math.sqrt(-2 * Math.log(work() || 1e-12)) * Math.cos(2 * Math.PI * work())
    return Math.exp(mu + sigma * z) * (inFault(t) ? fault.slowdown : 1)
  }

  const heap = new Heap()
  let seq = 0
  const at = (t: number, kind: Kind, extra: Partial<Event> = {}) => heap.push({ t, seq: seq++, kind, ...extra })

  const queue: Attempt[] = []
  let qHead = 0 // FIFO reads from here; LIFO pops from the end
  let busy = 0
  const queued = () => queue.length - qHead

  // Retry budget: a token bucket filled by first attempts.
  let tokens = 100
  // Circuit breaker, shared by the fleet: rolling one-second buckets over ten seconds.
  type Breaker = 'closed' | 'open' | 'half'
  let breaker: Breaker = 'closed'
  let openUntil = 0
  const window = new Array<{ ok: number; bad: number; sec: number }>(10).fill({ ok: 0, bad: 0, sec: -1 }).map(() => ({ ok: 0, bad: 0, sec: -1 }))
  let halfOk = 0
  let halfBad = 0

  function breakerAllows(t: number): boolean {
    if (!policy.breaker) return true
    if (breaker === 'open') {
      if (t < openUntil) return false
      breaker = 'half'
      halfOk = halfBad = 0
    }
    if (breaker === 'half') return breakerDraw() < 0.1
    return true
  }

  function breakerRecord(t: number, good: boolean) {
    if (!policy.breaker) return
    if (breaker === 'half') {
      if (good) halfOk++
      else halfBad++
      if (halfOk + halfBad >= 20) {
        if (halfBad / (halfOk + halfBad) < 0.5) {
          breaker = 'closed'
          for (const b of window) b.sec = -1
        } else {
          breaker = 'open'
          openUntil = t + 5000
        }
      }
      return
    }
    if (breaker !== 'closed') return
    const sec = Math.floor(t / 1000)
    const b = window[sec % 10]!
    if (b.sec !== sec) {
      b.sec = sec
      b.ok = 0
      b.bad = 0
    }
    if (good) b.ok++
    else b.bad++
    let ok = 0
    let bad = 0
    for (const w of window) {
      if (w.sec > sec - 10) {
        ok += w.ok
        bad += w.bad
      }
    }
    if (ok + bad >= 20 && bad / (ok + bad) >= 0.5) {
      breaker = 'open'
      openUntil = t + 5000
    }
  }

  const bucket = (t: number) => Math.min(seconds - 1, Math.floor(t / 1000))

  function userDone(req: Request, t: number, good: boolean) {
    const b = bucket(t)
    if (good) {
      totals.ok++
      out.ok[b]!++
      latencies[b]!.push(t - req.start)
    } else {
      totals.failed++
      out.failed[b]!++
    }
  }

  function send(req: Request, t: number, retry: boolean) {
    const a: Attempt = { req, retry, queuedAt: t, abandoned: false, answered: false }
    totals.attempts++
    if (retry) out.retries[bucket(t)]!++
    else out.first[bucket(t)]!++
    at(t + load.timeoutMs, Kind.Timeout, { attempt: a })
    if (busy < capacity(t)) {
      begin(a, t)
    } else if (service.queueLimit > 0 && queued() >= service.queueLimit) {
      out.rejected[bucket(t)]!++
      at(t + 1, Kind.Reject, { attempt: a })
    } else {
      queue.push(a)
    }
  }

  function begin(a: Attempt, t: number) {
    busy++
    at(t + serviceTime(t), Kind.Done, { attempt: a })
  }

  function next(): Attempt | undefined {
    if (!queued()) return undefined
    if (service.order === 'lifo') return queue.pop()
    const a = queue[qHead++]
    if (qHead > 4096 && qHead * 2 > queue.length) {
      queue.splice(0, qHead)
      qHead = 0
    }
    return a
  }

  function dispatch(t: number) {
    while (busy < capacity(t)) {
      const a = next()
      if (!a) return
      if (service.shedAfterMs > 0 && t - a.queuedAt > service.shedAfterMs) {
        // Shed: answered with an error at once, costing no work.
        out.rejected[bucket(t)]!++
        at(t + 1, Kind.Reject, { attempt: a })
        continue
      }
      begin(a, t)
    }
  }

  function failed(req: Request, t: number) {
    breakerRecord(t, false)
    if (req.retriesUsed >= policy.retries) return userDone(req, t, false)
    if (policy.budget > 0) {
      if (tokens < 1) return userDone(req, t, false)
      tokens -= 1
    }
    const k = req.retriesUsed++
    const ceiling = Math.min(policy.baseMs * 2 ** k, policy.baseMs * 20)
    const delay = policy.backoff === 'none' ? 0 : policy.backoff === 'exponential' ? ceiling : jitter() * ceiling
    at(t + delay, Kind.Send, { req })
  }

  // The first arrival; each arrival schedules the next (Poisson process).
  at(-Math.log(1 - arrivals()) * (1000 / load.rps), Kind.Arrive)
  if (fault.durationS > 0) {
    at(faultStart, Kind.Kick)
    at(faultEnd, Kind.Kick)
  }

  let nextSample = 1000
  let events = 0
  while (heap.size) {
    const e = heap.pop()
    if (e.t >= end) break
    while (e.t >= nextSample && nextSample <= end) {
      out.queue[nextSample / 1000 - 1] = queued()
      nextSample += 1000
    }
    events++
    const t = e.t
    switch (e.kind) {
      case Kind.Arrive: {
        at(t - Math.log(1 - arrivals()) * (1000 / load.rps), Kind.Arrive)
        const req: Request = { start: t, retriesUsed: 0 }
        totals.users++
        out.users[bucket(t)]!++
        if (policy.budget > 0) tokens = Math.min(100, tokens + policy.budget)
        if (!breakerAllows(t)) {
          userDone(req, t, false)
          break
        }
        send(req, t, false)
        break
      }
      case Kind.Send: {
        const req = e.req!
        if (!breakerAllows(t)) {
          userDone(req, t, false)
          break
        }
        send(req, t, true)
        break
      }
      case Kind.Done: {
        const a = e.attempt!
        busy--
        totals.completions++
        if (a.abandoned) {
          totals.wasted++
          out.wasted[bucket(t)]!++
        } else {
          a.answered = true
          breakerRecord(t, true)
          userDone(a.req, t, true)
        }
        dispatch(t)
        break
      }
      case Kind.Reject: {
        const a = e.attempt!
        if (a.abandoned || a.answered) break
        a.answered = true
        failed(a.req, t)
        break
      }
      case Kind.Timeout: {
        const a = e.attempt!
        if (a.answered) break
        a.abandoned = true
        out.timeouts[bucket(t)]!++
        failed(a.req, t)
        break
      }
      case Kind.Kick:
        dispatch(t)
        break
    }
  }
  while (nextSample <= end) {
    out.queue[nextSample / 1000 - 1] = queued()
    nextSample += 1000
  }
  for (let b = 0; b < seconds; b++) {
    const l = latencies[b]!.sort((x, y) => x - y)
    out.p50[b] = quantile(l, 0.5)
    out.p99[b] = quantile(l, 0.99)
  }
  return { policy, series: out, totals, events }
}
