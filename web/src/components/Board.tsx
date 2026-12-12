import type { Policy, Score } from '@stampede/core'
import { ms, pct, secs, times } from '../lib/format.ts'
import { Verdict } from './Verdict.tsx'

interface Props {
  policies: Policy[]
  scores: Map<string, Score>
  selected: string | null
  onSelect: (id: string) => void
}

/** The ingress board: one row per policy, every figure in a fixed cell. */
export function Board({ policies, scores, selected, onSelect }: Props) {
  const cells = (s: Score | undefined) => [
    { label: 'Unhealthy for', text: s ? secs(s.unhealthyS) : '–' },
    { label: 'Served', text: s ? pct(s.success) : '–' },
    { label: 'Tries per request', text: s ? times(s.amplification) : '–' },
    { label: 'Peak in one second', text: s ? times(s.peakAmplification) : '–' },
    { label: 'Wasted work', text: s ? pct(s.wasted) : '–' },
    { label: 'Slowest p99', text: s ? ms(s.p99After) : '–' },
  ]
  return (
    <>
      <table className="board">
        <caption className="visually-hidden">How each policy came through the fault</caption>
        <colgroup>
          <col className="c-no" />
          <col className="c-name" />
          <col className="c-verdict" />
          {cells(undefined).map((c) => (
            <col key={c.label} className="c-num" />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="num">
              No.
            </th>
            <th scope="col">Policy</th>
            <th scope="col">After the fault</th>
            {cells(undefined).map((c) => (
              <th key={c.label} scope="col" className="num">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {policies.map((p, i) => {
            const s = scores.get(p.id)
            const on = selected === p.id
            return (
              <tr key={p.id} className={on ? 'is-on' : undefined} onClick={() => onSelect(p.id)}>
                <td className="num no">P{i + 1}</td>
                <th scope="row" className="name">
                  <button type="button" aria-pressed={on} onClick={() => onSelect(p.id)}>
                    {p.name}
                  </button>
                </th>
                <td>
                  <Verdict score={s} compact />
                </td>
                {cells(s).map((c) => (
                  <td key={c.label} className="num">
                    {c.text}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
      <ol className="board-blocks" aria-label="How each policy came through the fault">
        {policies.map((p, i) => {
          const s = scores.get(p.id)
          return (
            <li key={p.id} className={selected === p.id ? 'is-on' : undefined}>
              <button type="button" className="block-name" aria-pressed={selected === p.id} onClick={() => onSelect(p.id)}>
                <span className="no">P{i + 1}</span> {p.name}
              </button>
              <Verdict score={s} compact />
              <dl>
                {cells(s).map((c) => (
                  <div key={c.label}>
                    <dt>{c.label}</dt>
                    <dd>{c.text}</dd>
                  </div>
                ))}
              </dl>
            </li>
          )
        })}
      </ol>
    </>
  )
}
