# 0004: Sharing a scenario

## Context

A scenario is the kind of thing you send a colleague ("look what our client's defaults do"). Results are large, but they are a pure function of the scenario and its seed.

## Decision

A small Go service stores scenarios, never results:

- `POST /api/scenarios` with JSON, from the page's own origin only, at most 16 KB, at most 20 a hour from one address.
- The body is decoded into fixed structs with unknown fields refused, checked against the same limits as the simulator, and the re-encoded struct is stored.
- The response gives a 26-character random id and a 32-byte delete key. Only the key's SHA-256 is stored, and it is compared in constant time.
- Links expire after 30 days; an hourly sweep deletes expired rows.

## Consequences

- A stored document cannot carry anything the page does not understand.
- Without a database URL the server keeps links in memory, which is how it runs locally and in tests.
