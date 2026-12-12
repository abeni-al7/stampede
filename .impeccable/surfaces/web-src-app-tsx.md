---
version: 1
slug: "web-src-app-tsx"
primary_target: "web/src/App.tsx"
related_targets: []
---

# Stampede web app

Mode: Operate. Audience: backend and platform engineers choosing client retry settings and server queue behaviour. Task: pick or tune a scenario, compare retry policies through the same fault, see which recover, share or export the result.

## Direction contract

THESIS: Every retry policy lets the same crowd through the same gates during the same crush. The page is the match-day control room's ingress board, not the category's dark Grafana wall of time series.

OWN-WORLD: Stadium wayfinding signage. Bright white board ground with light grey sector rules; signage navy owns the left rail, the header band and the verdict plates; figures in near-black on fixed counter cells. Steward yellow marks the fault window and nothing else. Retries are drawn in turnstile orange with a diagonal hatch, first attempts in solid slate, answers served as one green line. Overpass (the road and stadium signage face) for everything, tabular figures. Plates and rules, not cards; corners 3px like enamel signs.

STORY: The engineer opens the dependency hiccup, sees six panels on one time axis with the fault marked in yellow; the no-retry panel comes back, the three retry panels stay crushed with orange retries stacked above the gate line, the budget and breaker panels come back. They read the board (verdict, recovery, served, attempts per request, wasted work), flip the queue to LIFO or turn on shedding and watch every panel recover, tune a policy, and share the link.

FIRST VIEWPORT: Navy rail at left: scenario select with "Simulation" plate, then service, load and fault controls (each slider with a number input), seed. Main column: header band with the scenario name and a one-line description of the fault. Then the crush panels in a grid, two across on desktop: per policy a verdict plate (Stuck, Recovered after 31 s, Never overloaded), the offered-load bars (first attempts solid, retries hatched orange) against the gate capacity line, served answers as a green line, and the crowd waiting (queue) as a grey area beneath. Below the grid the board: policies as rows with fixed counter cells. Selecting a panel opens an inspector at right with that policy's settings and its latency trace.

Adaptation (finish review): at 1440x900 the rail holds scenario, share and explain, then Service and Fault above the fold; Load sits below it. The line under the scenario select already states the load ("Running at 75% of capacity, 400 requests/s").

FORM: Stadium crowd stewarding (ingress board, turnstile counts, gate capacity), candidate 4 of 7; seed:e77a8cd111bca6c8. Signature move: the crush panel, a gate capacity line that drops in the yellow fault window while the offered load stacks above it, retries hatched in orange so the stampede is visible as a second crowd piling on the first.
Raise from the split-flap board: every counter sits in a fixed cell; columns never shift while a run finishes.
Raise from the Saul Bass title sequence: one line carries the meaning on a flat field; the served line is the only line in each panel, everything else is filled shape.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
