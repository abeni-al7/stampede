# Product

<!-- impeccable:product-schema 1 -->

> Inferred from the owner's brief ("use the default choices"; the owner is away and asked for the work to continue without them); no interview was run. Facts marked (inferred) are open to correction.

## Platform

web

## Stack

delegated: a TypeScript core package (a seeded discrete-event simulation of a client fleet calling one service, retry policies, scoring) that runs in Web Workers in the browser, in a Node CLI and in tests. React + Vite frontend, static. A small Go API stores shared scenarios for 30 days in Neon Postgres. Gemini is called from the browser with the user's own key.

## Users

Backend and platform engineers who own a service or a client library and choose its timeouts and retry settings; SREs writing the action items after an outage that outlasted its trigger. They know what retries and backoff are and assume backoff with jitter is the safe choice. Staff engineers making the case for a retry budget or load shedding. (inferred)

## Product Purpose

Stampede simulates a service through a short fault and replays it once per client retry policy, so you can watch which policies let the service recover and which keep it down after the fault has gone (a metastable failure). It shows load offered, goodput, queue depth and latency over time for each policy, a verdict (never overloaded, recovered and when, stuck), and what each policy cost: users served, attempts per request, work wasted on answers nobody waited for. Success: within a minute an engineer can see that retries without a budget keep the service down whatever the backoff, and which change breaks the loop.

## Positioning

The material on metastable failures and retry storms is papers and long blog posts; the one interactive simulator found is a single-policy Streamlit script. Stampede compares policies side by side on the same seed, includes server-side remedies, and runs in a browser tab or in CI.

## Operating Context

A browser tab on a laptop during a design review of a client library's defaults, an incident review, or while writing an RFC for retry budgets; the page or a shared link goes into that document. In CI it runs as a command against a stored scenario to keep library defaults from regressing.

## Capabilities and Constraints

- Runs are bounded (2,000 requests a second, 15 minutes, 10 retries, 3 million attempts) and take under a second per policy in a worker.
- Everything is simulated; built-in scenarios must be labelled as simulations.
- Scenarios stay in the browser unless shared. Shared scenarios expire after 30 days and can be deleted by their creator.
- AI is optional and uses the user's own Gemini key; Gemini sees the scenario parameters and scorecard only.

## Evidence on Hand

No users or testimonials. The model's behaviour is fixed by tests (for example: three retries stay stuck with every backoff in the built-in hiccup; a retry budget, a breaker, LIFO or shedding recover).

## Product Principles

1. The verdict leads: did it come back, and when.
2. Same users, same fault, different policy: comparisons are always like for like.
3. Show the loop, not only the outcome: retries stacked on first attempts, queue growing, answers arriving after the client gave up.
4. Every result says it is a simulation and which assumptions made it.

## Accessibility & Inclusion

WCAG 2.2 AA. Verdicts, first attempts versus retries, and fault windows are never colour-only: each has a word, a pattern or a label. Sliders have text inputs beside them. Reduced motion respected; nothing animates unless the user changed something.
