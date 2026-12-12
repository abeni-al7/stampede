// The built-in scenarios. Each one is a simulation, labelled as such in the app.

import { baseScenario, type Scenario } from './model.ts'

export interface Builtin {
  id: string
  blurb: string
  scenario: () => Scenario
}

export const BUILTINS: Builtin[] = [
  {
    id: 'hiccup',
    blurb: 'A dependency slows to three times its usual latency for 20 seconds while the service runs at 75%.',
    scenario: () => baseScenario(),
  },
  {
    id: 'deploy',
    blurb: 'A rolling deploy takes a third of the workers away for 45 seconds.',
    scenario: () => {
      const s = baseScenario()
      s.name = 'Rolling deploy'
      s.seed = 11
      s.fault = { startS: 30, durationS: 45, slowdown: 1, lostWorkers: 0.34 }
      return s
    },
  },
  {
    id: 'cold-cache',
    blurb: 'A cache flush doubles service time for two minutes, with a bounded queue in front.',
    scenario: () => {
      const s = baseScenario()
      s.name = 'Cold cache'
      s.seed = 23
      s.load.durationS = 300
      s.service.queueLimit = 400
      s.fault = { startS: 30, durationS: 120, slowdown: 2, lostWorkers: 0 }
      return s
    },
  },
]
