# Stampede

**Do your retries let the service recover?** Stampede simulates one service through a short fault, once for each client retry policy, with the same users arriving at the same moments. It shows which policies let the service come back after the fault and which keep it down long after the fault has gone (a metastable failure), and what each one cost.

Live: [stampede-retries.vercel.app](https://stampede-retries.vercel.app)

![Stampede demo](docs/media/stampede-demo.gif)

## What it shows

In the built-in dependency hiccup, a service at 75% load slows to a third of its speed for 20 seconds:

- **No retries:** recovers about half a minute after the fault.
- **Three retries:** never recovers, whether the retries go out at once, after exponential backoff, or after backoff with jitter. In an open system (users keep arriving whatever happens to earlier requests) backoff spreads retries out but does not remove them. The queue fills with requests whose clients have given up, the server spends 86% of its work on answers nobody waits for, and the retries keep it there.
- **A 10% retry budget or a circuit breaker:** recovers.
- **Server side:** switching the queue to newest-first, or dropping requests that have waited too long, lets every policy recover.

These are simulations, and the page labels them as such. The model and its limits are in [ADR 0002](docs/adr/0002-a-discrete-event-model.md).

## Using it

- **Rail:** pick a built-in scenario (dependency hiccup, rolling deploy, cold cache) or change the service (workers, service time, queue order, queue limit, shedding), the load (users per second, client timeout, run length) and the fault (start, length, slowdown, workers lost). Runs take under a second, in Web Workers, and rerun as you drag.
- **Panels:** one per policy, on shared axes. Grey bars are first tries, orange hatching is retries, the black step is what the service can answer each second, the green line is answers served in time, and the grey band below is the queue.
- **Board:** verdict, time unhealthy, users served, tries per request, peak amplification, wasted work, slowest p99.
- **Inspector:** choose a panel to edit its policy (retries, backoff, first wait, retry budget, circuit breaker) and see its latency trace. Add up to eight policies.
- **Share:** a link to the scenario that expires after 30 days. It stores the settings and the seed, not the results.
- **Explain:** with your own Gemini key, a short explanation of why the stuck policies stayed stuck, citing panels as [P1].

## CLI

```sh
cd projects/stampede && npm install
node core/src/cli.ts run --builtin hiccup
node core/src/cli.ts run my-service.json --format json
node core/src/cli.ts run my-service.json --policy client-default   # exits 1 if it gets stuck
```

A scenario file is the same JSON the share link stores (see `baseScenario()` in `core/src/model.ts`). With `--fail-on stuck` (the default) the command exits 1 when any policy run is stuck, so a client library's retry defaults can be checked in CI.

## Running locally

```sh
cd projects/stampede
npm install
npm test                                           # core and web
(cd server && go test ./... && go run ./cmd/stampede-api)   # share server on :8795, in memory
(cd web && npm run dev)                            # http://localhost:5185
```

## Layout

| Path | What |
| --- | --- |
| `core/` | The simulator, scoring, built-in scenarios and CLI. No runtime dependencies. |
| `web/` | React page: rail, crush panels, board, inspector. |
| `server/` | Go share server (standard library and pgx). |
| `docs/` | [Spec](docs/SPEC.md), [architecture](docs/ARCHITECTURE.md), [decisions](docs/adr), [deploying](docs/DEPLOY.md), [schema](docs/schema.sql). |

## Not modelled

Client connection pools, several service tiers calling each other, autoscaling, and retries at more than one layer. Each would make the stampede worse, not better.

## Security notes

- Scenarios stay in the browser unless shared. Explain sends only the settings and the board.
- The share server accepts writes only from the site's origin and only as JSON. It decodes into fixed structs (unknown fields refused), applies the simulator's own limits, and limits size, rate and lifetime. It stores only a hash of each delete key.
- The database login the server uses can read and write rows, not change the schema.
