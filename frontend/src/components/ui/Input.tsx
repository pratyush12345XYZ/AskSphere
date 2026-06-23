import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  prefixIcon?: React.ReactNode;
  suffixIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", label, error, helperText, prefixIcon, suffixIcon, type = "text", id, ...props }, ref) => {
    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label htmlFor={id} className="text-sm font-medium text-text-primary select-none">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {prefixIcon && (
            <span className="absolute left-3 text-text-muted flex items-center justify-center pointer-events-none">
              {prefixIcon}
            </span>
          )}
          <input
            id={id}
            type={type}
            ref={ref}
            className={`
              w-full h-9 text-base bg-bg-surface text-text-primary border rounded-sm outline-none transition-interactive 
              ${error ? "border-danger focus:ring-danger/20" : "border-border-default focus:border-border-strong focus:ring-accent/20"}
              ${prefixIcon ? "pl-9" : "pl-3"}
              ${suffixIcon ? "pr-9" : "pr-3"}
              placeholder:text-text-muted
              focus:ring-2
              ${className}
            `}
            {...props}
          />
          {suffixIcon && (
            <span className="absolute right-3 text-text-muted flex items-center justify-center">
              {suffixIcon}
            </span>
          )}
        </div>
        {error ? (
          <span className="text-xs text-danger font-medium">{error}</span>
        ) : helperText ? (
          <span className="text-xs text-text-secondary">{helperText}</span>
        ) : null}
      </div>
    );
  }
);
Input.displayName = "Input";
export default Input;
