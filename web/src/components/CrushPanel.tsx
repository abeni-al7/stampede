import { useRef, type PointerEvent } from 'react'
import type { Policy, Scenario, Score } from '@stampede/core'
import { count, pct, rate, secs, times } from '../lib/format.ts'
import { Verdict } from './Verdict.tsx'

interface Props {
  index: number
  policy: Policy
  score: Score | undefined
  scenario: Scenario
  width: number
  /** Shared scales, so every panel reads against the same axes. */
  yMax: number
  qMax: number
  hover: number | null
  onHover: (second: number | null) => void
  selected: boolean
  onSelect: () => void
}

const GUTTER = 40
const RIGHT = 8
const PLOT = 112
const GAP = 6
const WAIT = 34
const AXIS = 20
const HEIGHT = PLOT + GAP + WAIT + AXIS

/** Gate capacity in requests a second at second b: workers over service time. */
export function capacityAt(s: Scenario, b: number): number {
  const inFault = b >= s.fault.startS && b < s.fault.startS + s.fault.durationS
  const workers = inFault ? s.service.workers - Math.round(s.service.workers * s.fault.lostWorkers) : s.service.workers
  const serviceMs = s.service.serviceMs * (inFault ? s.fault.slowdown : 1)
  return (workers / serviceMs) * 1000
}

export function tickStep(seconds: number): number {
  return seconds <= 120 ? 15 : seconds <= 300 ? 30 : seconds <= 600 ? 60 : 120
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

export function CrushPanel({ index, policy, score, scenario, width, yMax, qMax, hover, onHover, selected, onSelect }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const n = scenario.load.durationS
  const W = Math.max(100, width - GUTTER - RIGHT)
  const x = (b: number) => GUTTER + (b / n) * W
  const y = (v: number) => PLOT - (Math.min(v, yMax) / yMax) * PLOT
  const qy = (q: number) => PLOT + GAP + WAIT - (Math.log10(1 + q) / Math.log10(1 + Math.max(1, qMax))) * WAIT
  const hatch = `hatch-${index}`
  const series = score?.run.series

  // Stepped areas: one path per layer is far lighter than one rect per second.
  let first = ''
  let total = ''
  let served = ''
  let waiting = `M${x(0)},${PLOT + GAP + WAIT}`
  let cap = ''
  for (let b = 0; b < n; b++) {
    const x0 = x(b)
    const x1 = x(b + 1)
    const c = capacityAt(scenario, b)
    cap += `${b ? 'L' : 'M'}${x0},${y(c)}L${x1},${y(c)}`
    if (!series) continue
    const f = series.first[b]!
    const t = f + series.retries[b]!
    first += `M${x0},${PLOT}V${y(f)}H${x1}V${PLOT}Z`
    total += `M${x0},${y(f)}V${y(t)}H${x1}V${y(f)}Z`
    served += `${b ? 'L' : 'M'}${(x0 + x1) / 2},${y(series.ok[b]!)}`
    waiting += `L${x0},${qy(series.queue[b]!)}L${x1},${qy(series.queue[b]!)}`
  }
  waiting += `L${x(n)},${PLOT + GAP + WAIT}Z`

  const step = tickStep(n)
  const ticks: number[] = []
  for (let t = 0; t <= n; t += step) ticks.push(t)
  const yTicks = [0, yMax / 2, yMax].map((v) => Math.round(v))
  const faultEnd = scenario.fault.startS + scenario.fault.durationS

  function second(e: PointerEvent<SVGRectElement>): number {
    const r = svg.current!.getBoundingClientRect()
    return Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left - GUTTER) / W) * n)))
  }

  const h = hover !== null && series ? hover : null
  const summary = score
    ? `${policy.name}: ${score.verdict === 'stuck' ? 'stuck' : score.verdict === 'steady' ? 'never overloaded' : `recovered ${secs(score.recoveryS ?? 0)} after the fault`}, served ${pct(score.success)} of users`
    : `${policy.name}: simulating`

  return (
    <article className={`crush${selected ? ' is-on' : ''}`} aria-busy={!score}>
      <header className="crush-head">
        <Verdict score={score} />
        <button type="button" className="crush-name" aria-pressed={selected} onClick={onSelect}>
          <span className="crush-no">P{index + 1}</span> {policy.name}
        </button>
      </header>
      <dl className="crush-counts">
        <div>
          <dt>Served</dt>
          <dd>{score ? pct(score.success) : '–'}</dd>
        </div>
        <div>
          <dt>Tries per request</dt>
          <dd>{score ? times(score.amplification) : '–'}</dd>
        </div>
        <div>
          <dt>Wasted work</dt>
          <dd>{score ? pct(score.wasted) : '–'}</dd>
        </div>
      </dl>
      <svg ref={svg} width={width} height={HEIGHT} className="crush-svg" role="img" aria-label={summary}>
        <defs>
          <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="5" height="5" fill="var(--retry-wash)" />
            <line x1="0" y1="0" x2="0" y2="5" stroke="var(--retry)" strokeWidth="2.4" />
          </pattern>
        </defs>

        <rect x={x(scenario.fault.startS)} y={0} width={Math.max(2, x(faultEnd) - x(scenario.fault.startS))} height={PLOT + GAP + WAIT} className="fault" />
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={GUTTER} x2={GUTTER + W} y1={y(v)} y2={y(v)} className="grid" />
            <text x={GUTTER - 6} y={y(v) + 4} className="tick" textAnchor="end">
              {count(v)}
            </text>
          </g>
        ))}

        <path d={first} className="first" />
        <path d={total} fill={`url(#${hatch})`} className="retries" />
        <path d={cap} className="capacity" />
        {series && <path d={served} className="served" />}

        <path d={waiting} className="waiting" />
        <line x1={GUTTER} x2={GUTTER + W} y1={PLOT + GAP + WAIT} y2={PLOT + GAP + WAIT} className="baseline" />
        <text x={GUTTER - 6} y={PLOT + GAP + WAIT - 8} className="tick" textAnchor="end">
          wait
        </text>

        {ticks.map((t) => (
          <text key={t} x={x(t)} y={HEIGHT - 5} className="tick" textAnchor={t === 0 ? 'start' : t === n ? 'end' : 'middle'}>
            {clock(t)}
          </text>
        ))}

        {h !== null && series && (
          <g className="cursor">
            <line x1={x(h + 0.5)} x2={x(h + 0.5)} y1={0} y2={PLOT + GAP + WAIT} />
            <text x={x(h + 0.5) + (x(h) > GUTTER + W - 190 ? -6 : 6)} y={12} textAnchor={x(h) > GUTTER + W - 190 ? 'end' : 'start'}>
              {clock(h)} sent {rate(series.first[h]! + series.retries[h]!)}, served {rate(series.ok[h]!)}
            </text>
            <text x={x(h + 0.5) + (x(h) > GUTTER + W - 190 ? -6 : 6)} y={PLOT + GAP + 12} textAnchor={x(h) > GUTTER + W - 190 ? 'end' : 'start'}>
              {count(series.queue[h]!)} waiting
            </text>
          </g>
        )}

        <rect
          className="hit"
          x={GUTTER}
          y={0}
          width={W}
          height={PLOT + GAP + WAIT}
          onPointerMove={(e) => onHover(second(e))}
          onPointerLeave={() => onHover(null)}
        />
      </svg>
    </article>
  )
}
