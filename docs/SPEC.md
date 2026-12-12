# Stampede spec

## The problem

Most large outages that last longer than their trigger are metastable: a short fault (a slow dependency, a deploy, a cache flush) pushes a service past capacity, clients time out and retry, the retries keep it past capacity, and the system stays down after the original fault is gone. Retry policies are written one client library at a time ("3 retries, exponential backoff") with no way to see what they do to the server in aggregate. Teams learn it from an incident.

There is research on this (metastable failures, retry budgets, CoDel and adaptive LIFO in queues), and there are long blog posts. There is very little you can play with: the one interactive simulator we found is a single-policy Streamlit script.

## What Stampede does

Stampede is a discrete-event simulation of clients calling a service, in the browser, fast enough to rerun as you drag a slider.

1. A scenario sets the service (workers, service time distribution, queue limit, queue order FIFO or LIFO, optional load shedding by queue wait) and the client population (arrival rate over time, timeout).
2. A fault: for a window of time the service gets slower (service time multiplied) or loses workers.
3. Client policies, run side by side against the same seed and the same fault:
   - no retries
   - immediate retries
   - exponential backoff without jitter
   - exponential backoff with full jitter
   - a retry budget (retries capped at a share of requests, as in gRPC and Envoy)
   - a circuit breaker
   - custom combinations
4. For each policy, Stampede shows over time: offered load (first tries and retries stacked), goodput, queue depth, and latency percentiles. It also reports a verdict:
   - **recovered**, and when
   - **stuck**: still overloaded long after the fault ended, which is metastable
   - **never overloaded**
5. A scorecard compares them: peak amplification (attempts per user request), user-visible success rate, time to recover after the fault, p99 latency during and after, wasted work (requests the server finished after the client gave up).
6. Server-side remedies can be toggled to see which one breaks the loop: LIFO queue, load shedding by queue age, a queue limit.

## Built-in scenarios

- Dependency hiccup: service time triples for 20 seconds at 75% utilisation, with an unbounded FIFO queue (the default of most thread pools).
- Deploy: a third of workers gone for 45 seconds.
- Cold cache: service time doubles for 2 minutes and recovers gradually.

All are simulations and labelled as such.

## Explain

With the user's own Gemini key, a short note on why the stuck policies stayed stuck and which change breaks the loop, citing policies by number. Only the scenario parameters and the scorecard are sent.

## Sharing

A scenario (parameters and policies, no results: they are recomputed from the seed) can be shared as a link that expires after 30 days.

## CLI

`stampede run scenario.json` prints the scorecard and can fail CI when a policy is stuck, so a client library's default retry settings can be checked against a stored scenario.

## Done means

An engineer opens the dependency hiccup and within a minute can see the following. Without retries the service recovers about forty seconds after the fault. With three retries it never recovers, whether the retries are immediate, backed off or jittered, because in an open system backoff delays retries but does not remove them. A retry budget, a circuit breaker, a LIFO queue or shedding by queue age each break the loop. They can say why.
