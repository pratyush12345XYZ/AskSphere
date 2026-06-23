import React from "react";
import { Spinner } from "./Spinner";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className = "",
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  type = "button",
  ...props
}) => {
  const baseStyle = 
    "inline-flex items-center justify-center font-medium transition-interactive cursor-pointer select-none outline-none focus:ring-2 focus:ring-accent/20";
  
  const variants = {
    primary: "bg-accent text-white hover:bg-accent-hover active:bg-accent border border-accent",
    secondary: "bg-bg-surface text-text-primary border border-border-default hover:bg-bg-hover hover:border-border-strong active:bg-bg-elevated",
    ghost: "bg-transparent text-text-secondary hover:bg-bg-hover hover:text-text-primary active:bg-bg-elevated",
    danger: "bg-danger text-white hover:bg-red-600 active:bg-red-700 border border-danger",
  };

  const sizes = {
    sm: "px-3 py-1 text-xs rounded-xs h-7",
    md: "px-4 py-2 text-base rounded-sm h-9",
    lg: "px-5 py-3 text-lg rounded-md h-11",
  };

  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`
        ${baseStyle} 
        ${variants[variant]} 
        ${sizes[size]} 
        ${isDisabled ? "opacity-50 cursor-not-allowed pointer-events-none" : ""} 
        ${className}
      `}
      {...props}
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <Spinner size="sm" />
          <span>Processing...</span>
        </span>
      ) : (
        children
      )}
    </button>
  );
};
export default Button;
