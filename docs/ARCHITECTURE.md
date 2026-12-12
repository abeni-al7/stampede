# Architecture

```
 browser                                              Render (Frankfurt)        Neon
 ┌──────────────────────────────────────────┐        ┌──────────────────┐     ┌──────────────┐
 │ React page                               │ share  │ stampede-api (Go)│ SQL │ sp_scenarios │
 │  rail: scenario settings ──► Runner ─────┼───────►│ net/http + pgx   ├────►│ (30-day TTL) │
 │                              │ postMessage        └──────────────────┘     └──────────────┘
 │                    Web Workers (one policy each)
 │                     simulate() → score()  │ explain (user's key)
 │  crush panels, board, inspector ◄─────────┼──────────────► Gemini API
 └──────────────────────────────────────────┘
 CLI (Node): stampede run scenario.json → same simulate() and score()
```

## Core (`core/src`)

| File | What it does |
| --- | --- |
| `model.ts` | Scenario and policy types, the six built-in policies, `checkScenario` (every limit) and `checkShared` (rebuilds a scenario from known fields only). |
| `sim.ts` | The discrete-event simulation: a binary heap of arrivals, sends, completions, timeouts and rejections; FIFO or LIFO queue with optional limit and shedding; retries with backoff, jitter, a token-bucket budget and a fleet-wide circuit breaker. Returns per-second series and totals. |
| `score.ts` | Healthy seconds, the verdict (never overloaded, recovered, stuck), recovery time, served share, amplification, wasted work; ranking. |
| `scenario.ts` | The built-in scenarios: dependency hiccup, rolling deploy, cold cache. |
| `cli.ts` | `stampede run`, text or JSON, `--fail-on stuck` for CI. |

The simulator has no dependencies and no clock or `Math.random`: four seeded generators (arrivals, service times, jitter, breaker sampling) make every run reproducible and give every policy the same users.

## Web (`web/src`)

- `lib/runner.ts` keeps a pool of Web Workers (`lib/sim.worker.ts`), one policy per job. Every scenario change gets a new token; answers for older tokens are dropped, and the last answer for each policy stays on screen until its new one lands.
- `components/CrushPanel.tsx` draws one policy: first tries and retries as stacked step areas against the capacity step, answers served as the only line, the queue on a log band underneath, the fault in yellow. All panels share their y scales.
- `components/Board.tsx` is the table of verdicts and figures (blocks on phones). `components/Inspector.tsx` holds the policy editor and latency trace, sharing and Explain.

## Server (`server/`)

Go standard library plus pgx. `POST /api/scenarios`, `GET` and `DELETE /api/scenarios/{id}`, `GET /api/health`. Decisions in [ADR 0004](adr/0004-sharing.md) and [ADR 0006](adr/0006-schema-owner-and-app-role.md).

## Trust boundaries

| Boundary | What crosses | Guard |
| --- | --- | --- |
| Page → share server | A scenario (about 1 KB) | Same-origin check, JSON only, 16 KB limit, fixed structs with unknown fields refused, the simulator's limits re-checked, rate limits, 30-day expiry |
| Share server → page | A stored scenario | The page runs `checkShared` before using it |
| Page → Gemini | Settings and the board, with the user's own key | No per-second data; citations checked against the board |
| Page → workers | A checked scenario | Bounded by `checkScenario`, so no run can hang a tab |
