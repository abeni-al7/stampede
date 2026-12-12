import { useEffect, useMemo, useRef, useState } from 'react'
import { Link2, Plus, RotateCcw, ScrollText, Shuffle } from 'lucide-react'
import { BUILTINS, checkShared, type Policy, type Scenario, type Score } from '@stampede/core'
import { Board } from './components/Board.tsx'
import { Field, Segmented } from './components/Controls.tsx'
import { capacityAt, CrushPanel } from './components/CrushPanel.tsx'
import { ExplainPanel, PolicyPanel, SharePanel } from './components/Inspector.tsx'
import { ms, pct, secs } from './lib/format.ts'
import { Runner } from './lib/runner.ts'
import { load, sharedIdFromPath, type Shared } from './lib/share.ts'

type PanelState = { kind: 'none' } | { kind: 'policy'; id: string } | { kind: 'share' } | { kind: 'explain' }

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(900)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

/** A round top for the shared y axis: 1, 2 or 5 times a power of ten. */
function niceCeil(v: number): number {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, v)))
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p
  return 10 * p
}

function newPolicyId(policies: Policy[]): string {
  for (let i = policies.length + 1; ; i++) if (!policies.some((p) => p.id === `p${i}`)) return `p${i}`
}

export function App() {
  const [builtin, setBuiltin] = useState(BUILTINS[0]!.id)
  const [scenario, setScenario] = useState<Scenario>(() => BUILTINS[0]!.scenario())
  const [edited, setEdited] = useState(false)
  const [scores, setScores] = useState<Map<string, Score>>(new Map())
  const [running, setRunning] = useState(true)
  const [panel, setPanel] = useState<PanelState>({ kind: 'none' })
  const [hover, setHover] = useState<number | null>(null)
  const [sharedFrom, setSharedFrom] = useState<Shared | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [workRef, workWidth] = useWidth<HTMLDivElement>()
  const runner = useRef<Runner | null>(null)
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 860px)').matches)
  useEffect(() => {
    const mq = matchMedia('(max-width: 860px)')
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    // Keep the last answer for each policy on screen until its new one lands,
    // so dragging a slider updates the panels instead of blanking them.
    const r = new Runner((p) => {
      setScores((prev) => new Map([...prev, ...p.scores]))
      setRunning(p.pending > 0)
    })
    runner.current = r
    return () => r.dispose()
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      setRunning(true)
      runner.current?.run(scenario)
    }, 90)
    return () => clearTimeout(t)
  }, [scenario])

  // Open a shared link.
  useEffect(() => {
    const id = sharedIdFromPath(location.pathname)
    if (!id) return
    load(id)
      .then(({ scenario: s, expiresAt }) => {
        setScenario(checkShared(s))
        setScores(new Map())
        setBuiltin('')
        setEdited(false)
        setSharedFrom({ id, expiresAt })
      })
      .catch((e: Error) => setNotice(e.message))
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanel({ kind: 'none' })
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  function update(f: (s: Scenario) => Scenario) {
    setScenario((s) => f(structuredClone(s)))
    setEdited(true)
  }

  function pickBuiltin(id: string) {
    const b = BUILTINS.find((x) => x.id === id)!
    setBuiltin(id)
    setScenario(b.scenario())
    setScores(new Map())
    setEdited(false)
    setSharedFrom(null)
    setPanel({ kind: 'none' })
    if (location.pathname !== '/') history.replaceState(null, '', '/')
  }

  const policies = scenario.policies
  const live = policies.map((p) => scores.get(p.id))
  const n = scenario.load.durationS
  const capacity = capacityAt(scenario, 0)
  const utilisation = scenario.load.rps / capacity

  const { yMax, qMax } = useMemo(() => {
    let y = Math.max(capacity, scenario.load.rps) * 1.15
    let q = 10
    for (const s of live) {
      if (!s) continue
      const { first, retries, queue, ok } = s.run.series
      for (let b = 0; b < first.length; b++) {
        y = Math.max(y, first[b]! + retries[b]!, ok[b]!)
        q = Math.max(q, queue[b]!)
      }
    }
    return { yMax: niceCeil(y), qMax: q }
  }, [live, capacity, scenario.load.rps])

  const columns = workWidth >= 680 ? 2 : 1
  const panelWidth = Math.max(240, Math.floor((workWidth - (columns - 1) * 24) / columns) - 2)
  const selectedId = panel.kind === 'policy' ? panel.id : null
  const selectedIndex = policies.findIndex((p) => p.id === selectedId)
  const blurb = BUILTINS.find((b) => b.id === builtin)?.blurb
  const f = scenario.fault
  const faultText = [f.slowdown > 1 ? `${f.slowdown}× slower` : '', f.lostWorkers ? `${pct(f.lostWorkers, 0)} of workers gone` : ''].filter(Boolean).join(' and ') || 'no change'

  function setPolicy(p: Policy) {
    update((s) => ({ ...s, policies: s.policies.map((q) => (q.id === p.id ? p : q)) }))
  }

  function addPolicy() {
    const id = newPolicyId(policies)
    const p: Policy = { id, name: `Policy ${policies.length + 1}`, retries: 2, backoff: 'jitter', baseMs: 100, budget: 0.1, breaker: false }
    update((s) => ({ ...s, policies: [...s.policies, p] }))
    setPanel({ kind: 'policy', id })
  }

  function removePolicy(id: string) {
    update((s) => ({ ...s, policies: s.policies.filter((p) => p.id !== id) }))
    setScores((prev) => {
      const next = new Map(prev)
      next.delete(id)
      return next
    })
    setPanel({ kind: 'none' })
  }

  const panelOpen = panel.kind !== 'none'
  const complete = live.every(Boolean) && !running

  return (
    <div className={`app${panelOpen ? ' has-panel' : ''}`}>
      <aside className="rail" aria-label="Scenario settings">
        <div className="brand">
          <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="4" fill="var(--navy-3)" />
            <path d="M6 24V14M11 24V10M16 24V6M21 24V12M26 24V17" stroke="var(--retry)" strokeWidth="3" strokeLinecap="round" />
            <path d="M4 16.5h24" stroke="var(--on-navy)" strokeWidth="2" />
          </svg>
          <div>
            <p className="brand-name">Stampede</p>
            <p className="brand-line">Do your retries let it recover?</p>
          </div>
        </div>

        <section className="rail-section" aria-labelledby="rail-scenario">
          <h2 id="rail-scenario">Scenario</h2>
          <label className="visually-hidden" htmlFor="builtin">
            Built-in scenario
          </label>
          <div className="select-row">
            <select id="builtin" value={builtin} onChange={(e) => pickBuiltin(e.target.value)}>
              {!builtin && <option value="">{sharedFrom ? 'Shared scenario' : 'Custom'}</option>}
              {BUILTINS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.scenario().name}
                </option>
              ))}
            </select>
            {edited && builtin && (
              <button type="button" className="icon-button on-navy" onClick={() => pickBuiltin(builtin)} aria-label="Reset to the built-in settings" title="Reset">
                <RotateCcw size={16} />
              </button>
            )}
          </div>
          <p className={`load-line${utilisation >= 1 ? ' is-over' : ''}`}>
            Running at <b>{pct(utilisation, 0)}</b> of capacity ({Math.round(capacity)} requests/s) before the fault.
          </p>
        </section>

        <div className="rail-actions">
          <button type="button" className="button on-navy" onClick={() => setPanel({ kind: 'share' })}>
            <Link2 size={16} aria-hidden="true" /> Share a link
          </button>
          <button type="button" className="button on-navy" onClick={() => setPanel({ kind: 'explain' })}>
            <ScrollText size={16} aria-hidden="true" /> Explain with Gemini
          </button>
        </div>

        <details className="rail-more" open={!narrow} key={narrow ? 'narrow' : 'wide'}>
          <summary>Service, load and fault</summary>
          <section className="rail-section" aria-labelledby="rail-service">
            <h2 id="rail-service">Service</h2>
            <Field label="Workers" value={scenario.service.workers} min={1} max={64} onChange={(v) => update((s) => ((s.service.workers = v), s))} />
            <Field label="Service time" value={scenario.service.serviceMs} min={5} max={500} unit="ms" onChange={(v) => update((s) => ((s.service.serviceMs = v), s))} />
            <Segmented
              label="Queue order"
              value={scenario.service.order}
              options={[
                { value: 'fifo', text: 'Oldest first' },
                { value: 'lifo', text: 'Newest first' },
              ]}
              onChange={(v) => update((s) => ((s.service.order = v), s))}
            />
            <Field label="Queue limit" value={scenario.service.queueLimit} min={0} max={5000} step={50} zero="none" onChange={(v) => update((s) => ((s.service.queueLimit = v), s))} />
            <Field label="Drop requests waiting over" value={scenario.service.shedAfterMs} min={0} max={5000} step={50} unit="ms" zero="off" onChange={(v) => update((s) => ((s.service.shedAfterMs = v), s))} />
          </section>
          <section className="rail-section" aria-labelledby="rail-fault">
            <h2 id="rail-fault">
              <span className="fault-key" aria-hidden="true" /> Fault
            </h2>
            <Field label="Starts at" value={f.startS} min={0} max={n - 10} unit="s" onChange={(v) => update((s) => ((s.fault.startS = v), (s.fault.durationS = Math.min(s.fault.durationS, n - v)), s))} />
            <Field label="Lasts" value={f.durationS} min={0} max={n - f.startS} unit="s" onChange={(v) => update((s) => ((s.fault.durationS = v), s))} />
            <Field label="Slower by" value={f.slowdown} min={1} max={10} step={0.5} unit="×" onChange={(v) => update((s) => ((s.fault.slowdown = v), s))} />
            <Field label="Workers lost" value={Math.round(f.lostWorkers * 100)} min={0} max={90} unit="%" onChange={(v) => update((s) => ((s.fault.lostWorkers = v / 100), s))} />
          </section>
          <section className="rail-section" aria-labelledby="rail-load">
            <h2 id="rail-load">Load</h2>
            <Field label="Users" value={scenario.load.rps} min={10} max={2000} step={10} unit="req/s" onChange={(v) => update((s) => ((s.load.rps = v), s))} />
            <Field label="Client timeout" value={scenario.load.timeoutMs} min={100} max={10000} step={50} unit="ms" onChange={(v) => update((s) => ((s.load.timeoutMs = v), s))} />
            <Field
              label="Run length"
              value={scenario.load.durationS}
              min={60}
              max={600}
              step={10}
              unit="s"
              onChange={(v) =>
                update((s) => {
                  s.load.durationS = v
                  s.fault.startS = Math.min(s.fault.startS, v - 10)
                  s.fault.durationS = Math.min(s.fault.durationS, v - s.fault.startS)
                  return s
                })
              }
            />
          </section>
          <div className="seed-row">
            <span>
              Seed <b>{scenario.seed}</b>
            </span>
            <button type="button" className="button on-navy" onClick={() => update((s) => ((s.seed = Math.floor(Math.random() * 2 ** 31)), s))}>
              <Shuffle size={15} aria-hidden="true" /> New seed
            </button>
          </div>
        </details>

      </aside>

      <main className="work">
        <header className="work-head">
          <div className="title-row">
            <h1>{scenario.name}</h1>
            <span className="tag">Simulation{edited ? ', edited' : ''}</span>
            {sharedFrom && <span className="tag">Shared link</span>}
          </div>
          <p className="work-meta">
            {blurb && !edited ? blurb : `${scenario.load.rps} users a second against ${scenario.service.workers} workers.`} Fault from {secs(f.startS)} for {secs(f.durationS)}: {faultText}. Client
            timeout {ms(scenario.load.timeoutMs)}.
          </p>
          {notice && (
            <p className="notice" role="alert">
              {notice}
            </p>
          )}
        </header>

        <div className="legend" aria-label="Key">
          <span className="key key-first">First tries</span>
          <span className="key key-retry">Retries</span>
          <span className="key key-capacity">What the service can take</span>
          <span className="key key-served">Answered in time</span>
          <span className="key key-wait">Waiting in the queue</span>
          <span className="key key-fault">Fault</span>
          <span className="run-state" aria-live="polite">
            {complete ? `Same users and the same fault for all ${policies.length} policies` : 'Simulating…'}
          </span>
        </div>

        <div className={`panels${columns === 2 ? ' two-up' : ''}`} ref={workRef} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {policies.map((p, i) => (
            <CrushPanel
              key={p.id}
              index={i}
              policy={p}
              score={live[i]}
              scenario={scenario}
              width={panelWidth}
              yMax={yMax}
              qMax={qMax}
              hover={hover}
              onHover={setHover}
              selected={selectedId === p.id}
              onSelect={() => setPanel(selectedId === p.id ? { kind: 'none' } : { kind: 'policy', id: p.id })}
            />
          ))}
        </div>

        <section className="board-wrap" aria-labelledby="board-title">
          <div className="block-head">
            <div>
              <h2 id="board-title">The board</h2>
              <p className="block-note">Policies in panel order. Recovery is counted from the end of the fault; a policy still overloaded in the last 15 s is stuck.</p>
            </div>
            <button type="button" className="button" onClick={addPolicy} disabled={policies.length >= 8}>
              <Plus size={16} aria-hidden="true" /> Add a policy
            </button>
          </div>
          <Board policies={policies} scores={scores} selected={selectedId} onSelect={(id) => setPanel({ kind: 'policy', id })} />
        </section>
      </main>

      <aside className={`inspector${panelOpen ? ' is-open' : ''}`} aria-label="Details">
        {panel.kind === 'policy' && selectedIndex >= 0 && (
          <PolicyPanel
            index={selectedIndex}
            policy={policies[selectedIndex]!}
            score={live[selectedIndex]}
            scenario={scenario}
            canRemove={policies.length > 1}
            onChange={setPolicy}
            onRemove={() => removePolicy(policies[selectedIndex]!.id)}
            onClose={() => setPanel({ kind: 'none' })}
          />
        )}
        {panel.kind === 'share' && <SharePanel scenario={scenario} sharedFrom={sharedFrom} onClose={() => setPanel({ kind: 'none' })} />}
        {panel.kind === 'explain' && (
          <ExplainPanel
            scenario={scenario}
            scores={live.filter((s): s is Score => !!s)}
            onPolicy={(id) => setPanel({ kind: 'policy', id })}
            onClose={() => setPanel({ kind: 'none' })}
          />
        )}
        {panel.kind === 'none' && (
          <div className="inspector-empty">
            <h2>Reading the panels</h2>
            <p>
              Each panel is one client policy facing the same users and the same fault. Grey bars are first tries, orange hatching is retries piled on top. The black
              step is what the service can answer each second; it drops in the yellow fault.
            </p>
            <p>
              When the bars stay above the step after the fault ends, the queue keeps growing, clients keep timing out and retrying, and the service never comes back.
              That is a metastable failure.
            </p>
            <p>Choose a panel to see its settings and latency, or change the queue order in the rail to watch the board change.</p>
          </div>
        )}
      </aside>
    </div>
  )
}
