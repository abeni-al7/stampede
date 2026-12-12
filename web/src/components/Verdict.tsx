import type { Score } from '@stampede/core'
import { secs } from '../lib/format.ts'

/** The enamel plate at the head of each panel and row. */
export function Verdict({ score, compact = false }: { score: Score | undefined; compact?: boolean }) {
  if (!score) return <span className="plate plate-pending">Simulating</span>
  if (score.verdict === 'stuck') return <span className="plate plate-stuck">Stuck</span>
  if (score.verdict === 'steady') return <span className="plate plate-steady">Never overloaded</span>
  const r = Math.round(score.recoveryS ?? 0)
  if (r === 0) return <span className="plate plate-recovered">{compact ? 'Back at once' : 'Back as the fault ended'}</span>
  return <span className="plate plate-recovered">{compact ? `Back in ${secs(r)}` : `Back ${secs(r)} after the fault`}</span>
}
