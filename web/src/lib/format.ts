// How figures are printed on the board. Every figure has a unit.

export const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`

export function secs(s: number): string {
  if (s < 60) return `${Math.round(s)}\u00a0s`
  const m = Math.floor(s / 60)
  const r = Math.round(s % 60)
  return r ? `${m}\u00a0min ${r}\u00a0s` : `${m}\u00a0min`
}

export function ms(x: number): string {
  if (x < 1000) return `${Math.round(x)}\u00a0ms`
  return `${(x / 1000).toFixed(x < 10_000 ? 2 : 1)}\u00a0s`
}

export const rate = (x: number) => `${Math.round(x).toLocaleString('en')}/s`

export const count = (x: number) => Math.round(x).toLocaleString('en')

/** Minutes and seconds, as on the chart axis: 2:30. */
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

export const times = (x: number) => `${x.toFixed(x < 10 ? 2 : 1)}×`
