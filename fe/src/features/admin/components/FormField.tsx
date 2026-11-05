import type { ReactNode } from 'react'

type FormFieldProps = {
  label: string
  children: ReactNode
  wide?: boolean
}

export function FormField({ label, children, wide = false }: FormFieldProps) {
  return (
    <label className={`form-field ${wide ? 'field-wide' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}
