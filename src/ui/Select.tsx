import type { ComponentProps, ReactNode } from 'react'

// Liste native sous son libellé visible. Les options sont les enfants, les autres attributs vont à la liste.
export const Select = ({ label, ...props }: ComponentProps<'select'> & { label: ReactNode }) => (
  <label className="select">
    {label}
    <select {...props} />
  </label>
)
