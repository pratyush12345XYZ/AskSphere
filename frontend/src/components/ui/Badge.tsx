import React from "react";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "success" | "warning" | "danger" | "info" | "neutral";
  size?: "sm" | "md";
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = "neutral",
  size = "md",
  className = "",
}) => {
  const variants = {
    success: "bg-success/10 text-success border border-success/20",
    warning: "bg-warning/10 text-warning border border-warning/20",
    danger: "bg-danger/10 text-danger border border-danger/20",
    info: "bg-info/10 text-info border border-info/20",
    neutral: "bg-bg-elevated text-text-secondary border border-border-default",
  };

  const sizes = {
    sm: "px-1.5 py-0.5 text-xs rounded-xs",
    md: "px-2.5 py-1 text-xs rounded-xs font-medium",
  };

  return (
    <span
      className={`inline-flex items-center justify-center select-none ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </span>
  );
};
export default Badge;
