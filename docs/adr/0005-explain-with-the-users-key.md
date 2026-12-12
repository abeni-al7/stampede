# 0005: Explain with the user's own Gemini key

## Decision

Explain is optional and uses a Gemini key the user pastes in. The key stays in the browser (session storage unless the user ticks "remember") and goes only to Google's API. The prompt holds the scenario parameters and the scorecard, with policies numbered, and asks for an answer that cites them as [P1], [P2]. Citations to policies that do not exist are flagged in the answer.

## Consequences

- No server-side AI cost or key handling.
- The explanation can only talk about what the scorecard shows. It is labelled as generated text.
