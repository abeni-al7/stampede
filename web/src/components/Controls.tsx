import { useEffect, useId, useState } from 'react'

interface FieldProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  /** Shown instead of the number when the value is zero, e.g. "off". */
  zero?: string
  onChange: (v: number) => void
}

/** A slider with a number box beside it; the box accepts any value in range. */
export function Field({ label, value, min, max, step = 1, unit, zero, onChange }: FieldProps) {
  const id = useId()
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  const commit = (raw: string) => {
    const v = Number(raw)
    if (raw.trim() === '' || !Number.isFinite(v)) return setDraft(String(value))
    const clamped = Math.min(max, Math.max(min, v))
    setDraft(String(clamped))
    if (clamped !== value) onChange(clamped)
  }
  return (
    <div className="field">
      <div className="field-top">
        <label htmlFor={id}>{label}</label>
      </div>
      <div className="field-row">
        <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <span className="field-box">
          <input
            aria-label={`${label}${unit ? ` in ${unit}` : ''}`}
            inputMode="decimal"
            value={zero && value === 0 && draft === '0' ? '' : draft}
            placeholder={zero}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={(e) => commit(e.target.value || '0')}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit(e.currentTarget.value || '0')
            }}
          />
          {unit && <span className="unit">{unit}</span>}
        </span>
      </div>
    </div>
  )
}

interface SegmentedProps<T extends string> {
  label: string
  value: T
  options: { value: T; text: string }[]
  onChange: (v: T) => void
}

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <fieldset className="segmented">
      <legend>{label}</legend>
      <div className="segmented-row">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.text}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
