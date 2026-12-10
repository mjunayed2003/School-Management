import React, { useId } from 'react';
import clsx from 'clsx';

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | undefined;
  helperText?: string | undefined;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, error, helperText, id, required, ...props }, ref) => {
    const generatedId = useId();
    const checkboxId = id || generatedId;
    const errorId = `${checkboxId}-error`;
    const helperId = `${checkboxId}-helper`;

    const describedBy = error ? errorId : helperText ? helperId : undefined;

    return (
      <div className="flex flex-col">
        <div className="flex items-start">
          <div className="flex items-center h-5">
            <input
              ref={ref}
              id={checkboxId}
              type="checkbox"
              required={required}
              aria-invalid={Boolean(error)}
              aria-describedby={describedBy}
              className={clsx(
                'h-4 w-4 rounded-none border-slate-300 text-[#2E7D32] accent-[#2E7D32] focus:ring-[#2E7D32] focus:ring-offset-0 transition-colors',
                error && 'border-rose-500',
                className,
              )}
              {...props}
            />
          </div>
          <div className="ml-2.5 text-sm leading-5">
            <label
              htmlFor={checkboxId}
              className="font-medium text-slate-700 select-none cursor-pointer"
            >
              {label}
              {required && <span className="text-rose-500 ml-0.5">*</span>}
            </label>
          </div>
        </div>
        {error && (
          <p id={errorId} role="alert" className="mt-1 text-xs text-rose-600 font-medium">
            {error}
          </p>
        )}
        {!error && helperText && (
          <p id={helperId} className="mt-1 text-xs text-slate-500">
            {helperText}
          </p>
        )}
      </div>
    );
  },
);

Checkbox.displayName = 'Checkbox';
