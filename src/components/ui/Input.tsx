import { type ComponentPropsWithoutRef, type ReactNode, forwardRef, useId } from 'react'

type InputSize = 'sm' | 'md' | 'lg'

interface InputProps extends ComponentPropsWithoutRef<'input'> {
  label?: string
  hint?: string
  error?: string
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  inputSize?: InputSize
}

const SIZE_STYLES: Record<InputSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg',
  md: 'h-10 px-3.5 text-sm rounded-xl',
  lg: 'h-12 px-4 text-base rounded-xl',
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      hint,
      error,
      leftIcon,
      rightIcon,
      inputSize = 'md',
      id: propId,
      className = '',
      disabled,
      ...props
    },
    ref
  ) => {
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
          {leftIcon && (
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--text-disabled)] [&_svg]:h-4 [&_svg]:w-4">
              {leftIcon}
            </span>
          )}

          <input
            ref={ref}
            id={id}
            disabled={disabled}
            className={[
              'w-full glass border transition-all duration-200 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-disabled)] outline-none',
              'focus:border-[oklch(0.65_0.24_252/0.6)] focus:shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.15)]',
              error
                ? 'border-[oklch(0.65_0.24_25/0.5)] focus:border-[oklch(0.65_0.24_25/0.6)] focus:shadow-[0_0_0_3px_oklch(0.65_0.24_25/0.12)]'
                : 'border-[var(--border-default)]',
              disabled ? 'opacity-40 cursor-not-allowed' : '',
              leftIcon ? 'pl-9' : '',
              rightIcon ? 'pr-9' : '',
              SIZE_STYLES[inputSize],
              className,
            ].join(' ')}
            {...props}
          />

          {rightIcon && (
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[var(--text-disabled)] [&_svg]:h-4 [&_svg]:w-4">
              {rightIcon}
            </span>
          )}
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
Input.displayName = 'Input'

/* ─── Textarea ────────────────────────────────────────────────────────────── */
interface TextareaProps extends ComponentPropsWithoutRef<'textarea'> {
  label?: string
  hint?: string
  error?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, hint, error, id: propId, className = '', disabled, ...props }, ref) => {
    const autoId = useId()
    const id = propId ?? autoId

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={id} className="text-xs font-medium text-[var(--text-secondary)]">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={id}
          disabled={disabled}
          rows={4}
          className={[
            'w-full glass border rounded-xl px-3.5 py-3 text-sm transition-all duration-200 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-disabled)] outline-none resize-none',
            'focus:border-[oklch(0.65_0.24_252/0.6)] focus:shadow-[0_0_0_3px_oklch(0.65_0.24_252/0.15)]',
            error ? 'border-[oklch(0.65_0.24_25/0.5)]' : 'border-[var(--border-default)]',
            disabled ? 'opacity-40 cursor-not-allowed' : '',
            className,
          ].join(' ')}
          {...props}
        />
        {(hint || error) && (
          <p className={`text-xs ${error ? 'text-[oklch(0.65_0.24_25)]' : 'text-[var(--text-disabled)]'}`}>
            {error ?? hint}
          </p>
        )}
      </div>
    )
  }
)
Textarea.displayName = 'Textarea'
