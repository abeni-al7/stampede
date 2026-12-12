# 0001: Simulate in the browser

## Context

Stampede answers "what does this retry policy do to my service when something slows down". The answer comes from a simulation that has to rerun as the user drags a slider, and the inputs (service sizes, timeouts, retry settings) are things some teams consider internal.

## Decision

The simulator is a TypeScript package with no dependencies. The page runs it in Web Workers, one policy per worker, and the CLI runs the same code in Node. Nothing about a scenario leaves the browser unless the user shares a link or asks Gemini to explain.

## Consequences

- No server cost per run, and the page works offline once loaded.
- A run is bounded so a tab cannot hang: at most 2,000 requests a second, 15 minutes, 10 retries and 3 million attempts (`checkScenario`). The heaviest built-in run takes under a second per policy.
- The CLI and the page cannot disagree, because they are the same functions.
