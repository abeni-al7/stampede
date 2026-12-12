import { describe, expect, it } from 'vitest'
import { baseScenario, score, simulate } from '@stampede/core'
import { buildPrompt, citations, policyText } from '../src/lib/explain.ts'
import { clock, ms, pct, secs, times } from '../src/lib/format.ts'
import { capacityAt, tickStep } from '../src/components/CrushPanel.tsx'

const sp = (x: string) => x.replace(/\u00a0/g, ' ')

describe('format', () => {
  it('keeps units on the same line as their figures', () => {
    expect(secs(31)).toBe('31\u00a0s')
    expect(ms(20)).not.toContain(' ')
  })

  it('prints figures with units', () => {
    expect(sp(secs(31))).toBe('31 s')
    expect(clock(150)).toBe('2:30')
    expect(sp(secs(150))).toBe('2 min 30 s')
    expect(sp(secs(120))).toBe('2 min')
    expect(sp(ms(999.4))).toBe('999 ms')
    expect(sp(ms(2030))).toBe('2.03 s')
    expect(pct(0.728)).toBe('72.8%')
    expect(times(3.456)).toBe('3.46×')
    expect(clock(90)).toBe('1:30')
  })
})

describe('capacity', () => {
  it('drops in the fault window', () => {
    const s = baseScenario()
    expect(capacityAt(s, 0)).toBe(400)
    expect(capacityAt(s, 35)).toBeCloseTo(400 / 3)
    expect(capacityAt(s, 50)).toBe(400)
  })

  it('picks a readable tick step', () => {
    expect(tickStep(180)).toBe(30)
    expect(tickStep(90)).toBe(15)
    expect(tickStep(600)).toBe(60)
  })
})

describe('explain', () => {
  const s = baseScenario()
  const scores = s.policies.slice(0, 2).map((p) => score(s, simulate(s, p)))

  it('describes policies in words', () => {
    expect(policyText(s.policies[0]!)).toBe('no retries')
    expect(policyText(s.policies[4]!)).toContain('retries capped at 10% of requests')
  })

  it('numbers every policy and carries no per-second data', () => {
    const prompt = buildPrompt(s, scores)
    expect(prompt).toContain('[P1] No retries')
    expect(prompt).toContain('[P2] Retry at once, 3 times')
    expect(prompt).not.toContain('[P3]')
    expect(prompt.length).toBeLessThan(4000)
  })

  it('flags citations to policies that do not exist', () => {
    const parts = citations('Ship [P2], not [P1] or [P9].', 2)
    const refs = parts.filter((p) => p.ref).map((p) => [p.text, p.ref!.known])
    expect(refs).toEqual([
      ['[P2]', true],
      ['[P1]', true],
      ['[P9]', false],
    ])
    expect(parts.map((p) => p.text).join('')).toBe('Ship [P2], not [P1] or [P9].')
  })
})
