# 0003: What "recovered" means

## Context

The verdict is the headline of the page, so it must be defined, not judged by eye.

## Decision

A second is healthy when the number of successful answers is at least `0.85 × rate − 2√rate`. The second term allows for Poisson noise at low rates. The first three seconds are skipped while the service warms up.

- **Never overloaded:** every second healthy.
- **Recovered:** the last unhealthy second is at least 15 seconds before the end of the run. Recovery time is counted from the end of the fault.
- **Stuck:** still unhealthy within the last 15 seconds.

Policies are ranked by verdict, then recovery time, then the share of users served.

## Consequences

- A run that ends too soon after its fault can call a slow recovery "stuck". The page says the run length next to the verdict, and the user can lengthen the run.
- Breakers count rejected users as failures, so a breaker cannot look good by refusing everyone.
