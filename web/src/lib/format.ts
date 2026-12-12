// How figures are printed on the board. Every figure has a unit.

export const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`

export function secs(s: number): string {
  if (s < 60) return `${Math.round(s)} s`
  const m = Math.floor(s / 60)
  const r = Math.round(s % 60)
  return r ? `${m} min ${r} s` : `${m} min`
}

export function ms(x: number): string {
  if (x < 1000) return `${Math.round(x)} ms`
  return `${(x / 1000).toFixed(x < 10_000 ? 2 : 1)} s`
}

export const rate = (x: number) => `${Math.round(x).toLocaleString('en')}/s`

export const count = (x: number) => Math.round(x).toLocaleString('en')

export const times = (x: number) => `${x.toFixed(x < 10 ? 2 : 1)}×`
