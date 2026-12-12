# 0002: A discrete-event model, not a queueing formula

## Context

Metastable failures come from feedback: timeouts cause retries, retries add load, load causes timeouts. Closed-form queueing results (M/M/c) describe the steady state of a stable system and say nothing about whether it returns to that state after a shock. A fluid model would capture the loop but hides the details that decide the outcome, such as the server finishing work for clients that already gave up.

## Decision

Simulate individual requests in an event loop (a binary heap of timed events):

- Users arrive as a Poisson process (an open system: arrivals do not wait for answers, as with traffic from many independent users).
- The service has a fixed number of workers and a queue. Service times are lognormal with a chosen mean and spread. The queue is FIFO or LIFO, optionally bounded, optionally shedding requests that waited too long.
- A client attempt times out after a fixed time. The server does not learn of the timeout: it still does the work, which is counted as wasted.
- On a timeout or rejection a client retries according to its policy: immediately, after exponential backoff, or after backoff with full jitter, within an optional retry budget, and behind an optional circuit breaker shared by the fleet.
- A fault multiplies service time or removes workers for a window.

Arrivals, service times, jitter and breaker sampling draw from separate seeded generators, so every policy sees the same users at the same moments.

## Consequences

- Runs are reproducible from the seed, which is why a shared link stores only the scenario.
- The model shows the result that surprises people most: in an open system, backoff and jitter spread retries out but do not reduce them, so a service that retries three times stays down whichever backoff it uses. Budgets, breakers, LIFO and shedding remove work, and those are what recover.
- Not modelled: client-side connection limits, multiple service tiers, autoscaling. These are listed in the README.
