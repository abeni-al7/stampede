import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Copy, Link2, ScrollText, Square, Trash2, X } from 'lucide-react'
import { ScenarioError, type Backoff, type Policy, type Scenario, type Score } from '@stampede/core'
import { buildPrompt, citations, policyText } from '../lib/explain.ts'
import { ms, pct, secs } from '../lib/format.ts'
import { generate, GeminiError, loadKey, saveKey } from '../lib/gemini.ts'
import { canDelete, linkFor, remove, share, type Shared } from '../lib/share.ts'
import { Field, Segmented } from './Controls.tsx'
import { clock, tickStep } from './CrushPanel.tsx'
import { Verdict } from './Verdict.tsx'

export function Panel({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [title])
  return (
    <section className="panel" aria-label={typeof title === 'string' ? title : undefined} ref={ref} tabIndex={-1}>
      <header className="panel-head">
        <h2>{title}</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close panel">
          <X size={18} />
        </button>
      </header>
      <div className="panel-body">{children}</div>
    </section>
  )
}

interface PolicyProps {
  index: number
  policy: Policy
  score: Score | undefined
  scenario: Scenario
  canRemove: boolean
  onChange: (p: Policy) => void
  onRemove: () => void
  onClose: () => void
}

export function PolicyPanel({ index, policy, score, scenario, canRemove, onChange, onRemove, onClose }: PolicyProps) {
  const set = (patch: Partial<Policy>) => onChange({ ...policy, ...patch })
  const [name, setName] = useState(policy.name)
  useEffect(() => setName(policy.name), [policy.name])
  return (
    <Panel title={`P${index + 1}  ${policy.name}`} onClose={onClose}>
      <div className="panel-verdict">
        <Verdict score={score} />
        <p className="panel-note">{policyText(policy).replace(/^./, (c) => c.toUpperCase())}.</p>
      </div>
      {score && <LatencyTrace score={score} scenario={scenario} />}
      <div className="form">
        <label className="field">
          <span>Name</span>
          <input
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => (name.trim() ? set({ name: name.trim() }) : setName(policy.name))}
          />
        </label>
        <Field label="Retries" value={policy.retries} min={0} max={10} onChange={(v) => set({ retries: v })} />
        <Segmented<Backoff>
          label="Wait before retrying"
          value={policy.backoff}
          options={[
            { value: 'none', text: 'No wait' },
            { value: 'exponential', text: 'Backoff' },
            { value: 'jitter', text: 'With jitter' },
          ]}
          onChange={(v) => set({ backoff: v, baseMs: v !== 'none' && policy.baseMs === 0 ? 100 : policy.baseMs })}
        />
        {policy.backoff !== 'none' && <Field label="First wait" value={policy.baseMs} min={10} max={2000} step={10} unit="ms" onChange={(v) => set({ baseMs: v })} />}
        <Field
          label="Retry budget"
          value={Math.round(policy.budget * 100)}
          min={0}
          max={100}
          unit="%"
          zero="off"
          onChange={(v) => set({ budget: v / 100 })}
        />
        <p className="field-help">Retries allowed per 100 requests across the fleet, as in gRPC and Envoy. Off means unlimited.</p>
        <label className="check">
          <input type="checkbox" checked={policy.breaker} onChange={(e) => set({ breaker: e.target.checked })} />
          Circuit breaker: stop sending for 5 s when half of the last 10 s failed
        </label>
      </div>
      {canRemove && (
        <div className="actions">
          <button type="button" className="button danger" onClick={onRemove}>
            <Trash2 size={16} aria-hidden="true" /> Remove policy
          </button>
        </div>
      )}
    </Panel>
  )
}

/** What a user waited for, p50 and p99 per second, against the client timeout. */
function LatencyTrace({ score, scenario }: { score: Score; scenario: Scenario }) {
  const { p50, p99 } = score.run.series
  const n = p50.length
  const W = 296
  const H = 96
  const top = Math.max(scenario.load.timeoutMs, ...p99) * 1.05
  const x = (b: number) => (b / n) * W
  const y = (v: number) => H - (v / top) * H
  // Seconds with no successful answer have no latency: the line breaks there instead of dropping to zero.
  const { ok } = score.run.series
  const line = (a: Float64Array) => {
    let d = ''
    let pen = false
    for (let b = 0; b < a.length; b++) {
      if (!ok[b]) {
        pen = false
        continue
      }
      d += `${pen ? 'L' : 'M'}${x(b + 0.5).toFixed(1)},${y(a[b]!).toFixed(1)}`
      pen = true
    }
    return d
  }
  const step = tickStep(n)
  const ticks: number[] = []
  for (let t = 0; t <= n; t += step * 2) ticks.push(t)
  return (
    <figure className="trace">
      <figcaption>
        Wait for a successful answer: <span className="key key-p99">p99</span> <span className="key key-p50">median</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H + 16}`} width="100%" role="img" aria-label={`Slowest p99 ${ms(score.p99After)}`}>
        <rect x={x(scenario.fault.startS)} width={x(scenario.fault.durationS)} y={0} height={H} className="fault" />
        <line x1={0} x2={W} y1={y(scenario.load.timeoutMs)} y2={y(scenario.load.timeoutMs)} className="timeout" />
        <text x={W - 2} y={y(scenario.load.timeoutMs) - 4} textAnchor="end" className="tick">
          timeout {ms(scenario.load.timeoutMs)}
        </text>
        <path d={line(p99)} className="p99" />
        <path d={line(p50)} className="p50" />
        <line x1={0} x2={W} y1={H} y2={H} className="baseline" />
        {ticks.map((t) => (
          <text key={t} x={x(t)} y={H + 13} className="tick" textAnchor={t === 0 ? 'start' : t >= n - step ? 'end' : 'middle'}>
            {clock(t)}
          </text>
        ))}
      </svg>
      <p className="panel-note">
        Gaps are seconds when nobody got an answer in time. Unhealthy for {secs(score.unhealthyS)}. Of {score.run.totals.users.toLocaleString('en')} users, {pct(score.success)} got an answer. Retries can push a
        successful wait past one timeout.
      </p>
    </figure>
  )
}

interface ShareProps {
  scenario: Scenario
  sharedFrom: Shared | null
  onClose: () => void
}

export function SharePanel({ scenario, sharedFrom, onClose }: ShareProps) {
  const [made, setMade] = useState<Shared | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [removed, setRemoved] = useState(false)

  async function create() {
    setBusy(true)
    setError(null)
    try {
      setMade(await share(scenario))
    } catch (e) {
      setError(e instanceof ScenarioError || e instanceof Error ? e.message : 'The link could not be made.')
    } finally {
      setBusy(false)
    }
  }

  async function del(id: string) {
    setBusy(true)
    setError(null)
    try {
      await remove(id)
      setRemoved(true)
      setMade(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The link could not be removed.')
    } finally {
      setBusy(false)
    }
  }

  const link = made ? linkFor(made.id) : null
  return (
    <Panel title="Share a link" onClose={onClose}>
      {sharedFrom && <p className="panel-note">You opened this scenario from a shared link that stops working on {new Date(sharedFrom.expiresAt).toUTCString().slice(5, 16)}.</p>}
      <p className="panel-note">
        The link holds the settings, the policies and the seed, about a kilobyte. Results are not stored: whoever opens it runs the same simulation and sees the same
        board. Links stop working after 30 days.
      </p>
      {link ? (
        <>
          <div className="link-row">
            <input readOnly value={link} aria-label="Shared link" onFocus={(e) => e.currentTarget.select()} />
            <button
              type="button"
              className="button primary"
              onClick={async () => {
                await navigator.clipboard.writeText(link)
                setCopied(true)
                setTimeout(() => setCopied(false), 1600)
              }}
            >
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="actions">
            <button type="button" className="button danger" disabled={busy} onClick={() => del(made!.id)}>
              <Trash2 size={16} aria-hidden="true" /> Remove link
            </button>
          </div>
        </>
      ) : (
        <div className="actions">
          <button type="button" className="button primary" disabled={busy} onClick={create}>
            <Link2 size={16} aria-hidden="true" /> {busy ? 'Making link…' : 'Make link'}
          </button>
          {sharedFrom && canDelete(sharedFrom.id) && !removed && (
            <button type="button" className="button danger" disabled={busy} onClick={() => del(sharedFrom.id)}>
              <Trash2 size={16} aria-hidden="true" /> Remove the link you opened
            </button>
          )}
        </div>
      )}
      {removed && <p className="panel-note">The link is removed. Anyone who opens it now sees that it has expired.</p>}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </Panel>
  )
}

interface ExplainProps {
  scenario: Scenario
  scores: Score[]
  onPolicy: (id: string) => void
  onClose: () => void
}

export function ExplainPanel({ scenario, scores, onPolicy, onClose }: ExplainProps) {
  const initial = loadKey()
  const [key, setKey] = useState(initial.key)
  const [remember, setRemember] = useState(initial.remembered)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const ready = scores.length === scenario.policies.length

  async function run() {
    saveKey(key.trim(), remember)
    setBusy(true)
    setError(null)
    setText('')
    abort.current = new AbortController()
    try {
      await generate(key.trim(), buildPrompt(scenario, scores), setText, abort.current.signal)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof GeminiError ? e.message : 'Gemini could not answer. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title="Explain the board" onClose={onClose}>
      <p className="panel-note">Gemini reads the settings and the board, never the per-second series. Your key goes from this browser straight to Google.</p>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          if (key.trim() && !busy && ready) void run()
        }}
      >
        <label className="field">
          <span>Gemini API key</span>
          <input type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste a key from Google AI Studio" />
        </label>
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember the key in this browser
        </label>
        <div className="actions">
          {busy ? (
            <button type="button" className="button" onClick={() => abort.current?.abort()}>
              <Square size={14} aria-hidden="true" /> Stop
            </button>
          ) : (
            <button type="submit" className="button primary" disabled={!key.trim() || !ready}>
              <ScrollText size={16} aria-hidden="true" /> {ready ? 'Explain' : 'Waiting for the run'}
            </button>
          )}
        </div>
      </form>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {text && (
        <div className="explain-text" aria-live="polite" aria-busy={busy}>
          <p className="panel-note">Generated by Gemini from the board. Check it against the panels.</p>
          {text.split(/\n{2,}/).map((para, i) => (
            <p key={i}>
              {citations(para, scores.length).map((part, k) =>
                part.ref ? (
                  part.ref.known ? (
                    <button key={k} type="button" className="cite" onClick={() => onPolicy(scores[part.ref!.n - 1]!.run.policy.id)}>
                      {part.text}
                    </button>
                  ) : (
                    <span key={k} className="cite cite-unknown" title="Gemini cited a policy that is not on the board">
                      {part.text}?
                    </span>
                  )
                ) : (
                  <span key={k}>{part.text}</span>
                ),
              )}
            </p>
          ))}
        </div>
      )}
    </Panel>
  )
}
