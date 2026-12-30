import type { ReactNode } from 'react'

// Un choix unique parmi quelques options visibles.
export function Choices<T extends string>({ legend, name, value, onChange, options }: {
  legend: string
  name: string
  value: T
  onChange: (value: T) => void
  options: readonly (readonly [T, ReactNode])[]
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="choices">
        {options.map(([option, label]) => (
          <label key={option}>
            <input type="radio" name={name} value={option} checked={option === value} onChange={() => onChange(option)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
