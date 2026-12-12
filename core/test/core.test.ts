import { describe, expect, it } from 'vitest'
import { baseScenario, BUILTINS, checkScenario, checkShared, POLICIES, ranked, score, ScenarioError, simulate, type Scenario } from '../src/index.ts'

const policy = (id: string) => POLICIES.find((p) => p.id === id)!
const verdictOf = (s: Scenario, id: string) => score(s, simulate(s, policy(id))).verdict

describe('simulate', () => {
  it('gives the same result for the same seed', () => {
    const s = baseScenario()
    const a = simulate(s, policy('jitter'))
    const b = simulate(s, policy('jitter'))
    expect(a.totals).toEqual(b.totals)
    expect([...a.series.ok]).toEqual([...b.series.ok])
  })

  it('sends every policy the same users', () => {
    const s = baseScenario()
    const users = POLICIES.map((p) => simulate(s, p).totals.users)
    expect(new Set(users).size).toBe(1)
    // Poisson arrivals at 300/s over 180s.
    expect(users[0]).toBeGreaterThan(300 * 180 * 0.97)
    expect(users[0]).toBeLessThan(300 * 180 * 1.03)
  })

  it('never answers more requests than arrived', () => {
    const s = baseScenario()
    for (const p of POLICIES) {
      const t = simulate(s, p).totals
      expect(t.ok + t.failed).toBeLessThanOrEqual(t.users)
      expect(t.attempts).toBeLessThanOrEqual(t.users * (1 + p.retries))
    }
  })

  it('stays healthy with no fault', () => {
    const s = baseScenario()
    s.fault.durationS = 0
    for (const p of POLICIES) expect(verdictOf(s, p.id)).toBe('steady')
  })
})

describe('the hiccup', () => {
  const s = baseScenario()

  it('recovers without retries, about half a minute after the fault', () => {
    const sc = score(s, simulate(s, policy('none')))
    expect(sc.verdict).toBe('recovered')
    expect(sc.recoveryS).toBeGreaterThan(10)
    expect(sc.recoveryS).toBeLessThan(60)
  })

  it('stays down with retries, whatever the backoff', () => {
    for (const id of ['immediate', 'backoff', 'jitter']) expect(verdictOf(s, id)).toBe('stuck')
  })

  it('recovers with a retry budget or a breaker', () => {
    expect(verdictOf(s, 'budget')).toBe('recovered')
    expect(verdictOf(s, 'breaker')).toBe('recovered')
  })

  it('recovers with every policy once the queue is LIFO or sheds old work', () => {
    for (const change of [(x: Scenario) => (x.service.order = 'lifo'), (x: Scenario) => (x.service.shedAfterMs = 500)]) {
      const t = baseScenario()
      change(t)
      for (const p of POLICIES) expect(verdictOf(t, p.id), `${p.id}`).not.toBe('stuck')
    }
  })

  it('ranks the breaker first and the stuck policies last', () => {
    const order = ranked(s.policies.map((p) => score(s, simulate(s, p)))).map((x) => x.run.policy.id)
    expect(order[0]).toBe('breaker')
    expect(order.slice(-3).sort()).toEqual(['backoff', 'immediate', 'jitter'])
  })

  it('counts retries as amplification and late answers as waste', () => {
    const stuck = score(s, simulate(s, policy('immediate')))
    expect(stuck.amplification).toBeGreaterThan(3)
    expect(stuck.wasted).toBeGreaterThan(0.5)
    const none = score(s, simulate(s, policy('none')))
    expect(none.amplification).toBe(1)
  })
})

describe('built-in scenarios', () => {
  it('are all valid and each leaves at least one policy stuck', () => {
    for (const b of BUILTINS) {
      const s = checkScenario(b.scenario())
      expect(s.policies.some((p) => verdictOf(s, p.id) === 'stuck'), b.id).toBe(true)
    }
  })
})

describe('checkScenario', () => {
  const bad = (f: (s: Scenario) => void) => {
    const s = baseScenario()
    f(s)
    return () => checkScenario(s)
  }

  it('accepts the base scenario', () => {
    expect(() => checkScenario(baseScenario())).not.toThrow()
  })

  it('refuses values outside the limits', () => {
    expect(bad((s) => (s.service.workers = 0))).toThrow(ScenarioError)
    expect(bad((s) => (s.load.rps = 5000))).toThrow(ScenarioError)
    expect(bad((s) => (s.fault.slowdown = 0.5))).toThrow(ScenarioError)
    expect(bad((s) => (s.policies[0]!.id = 'Bad Id'))).toThrow(ScenarioError)
    expect(bad((s) => (s.policies[1]!.id = s.policies[0]!.id))).toThrow(ScenarioError)
    expect(bad((s) => ((s.service as { order: string }).order = 'random'))).toThrow(ScenarioError)
    expect(bad((s) => (s.policies = []))).toThrow(ScenarioError)
  })

  it('refuses a scenario that would take too long to simulate', () => {
    expect(
      bad((s) => {
        s.load.rps = 2000
        s.load.durationS = 900
      }),
    ).toThrow(/too many attempts/)
  })
})

describe('checkShared', () => {
  it('keeps only known fields', () => {
    const raw = JSON.parse(JSON.stringify(baseScenario()))
    raw.extra = '<script>'
    raw.policies[0].evil = true
    const s = checkShared(raw) as unknown as Record<string, unknown>
    expect(s.extra).toBeUndefined()
    expect((s.policies as Record<string, unknown>[])[0]!.evil).toBeUndefined()
  })

  it('refuses non-objects', () => {
    expect(() => checkShared(null)).toThrow(ScenarioError)
    expect(() => checkShared([1])).toThrow(ScenarioError)
    expect(() => checkShared('x')).toThrow(ScenarioError)
  })
})
