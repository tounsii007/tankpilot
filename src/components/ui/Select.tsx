import { type ComponentPropsWithoutRef, forwardRef, useId } from 'react'
import { ChevronDown } from 'lucide-react'

interface SelectProps extends ComponentPropsWithoutRef<'select'> {
  label?: string
  hint?: string
  error?: string
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, hint, error, id: propId, className = '', disabled, children, ...props }, ref) => {
    const autoId = useId()
    const id = propId ?? autoId

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={id} className="text-xs font-medium text-[var(--text-secondary)]">
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={id}
            disabled={disabled}
            className={[
              'w-full appearance-none glass border border-[var(--border-default)] rounded-xl h-10 pl-3.5 pr-9 text-sm text-[var(--text-primary)] bg-transparent outline-none transition-all duration-200 cursor-pointer',
              'focus:border-[oklch(0.65_0.24_252/0.6)] focus:shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.15)]',
              error ? 'border-[oklch(0.65_0.24_25/0.5)]' : '',
              disabled ? 'opacity-40 cursor-not-allowed' : '',
              className,
            ].join(' ')}
            {...props}
          >
            {children}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-disabled)]" />
        </div>
        {(hint || error) && (
          <p className={`text-xs ${error ? 'text-[oklch(0.65_0.24_25)]' : 'text-[var(--text-disabled)]'}`}>
            {error ?? hint}
          </p>
        )}
      </div>
    )
  }
)
Select.displayName = 'Select'
