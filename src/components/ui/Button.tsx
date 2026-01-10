import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: cn(
    "bg-accent-500 text-white",
    "hover:bg-accent-600",
    "active:scale-[0.98]"
  ),
  secondary: cn(
    "bg-transparent text-text-primary",
    "border border-border-default",
    "hover:bg-bg-elevated hover:border-border-default",
    "active:scale-[0.98]"
  ),
  ghost: cn(
    "text-text-secondary",
    "hover:text-text-primary hover:bg-bg-elevated",
    "active:scale-[0.98]"
  ),
  danger: cn(
    "bg-error text-white",
    "hover:bg-red-600",
    "active:scale-[0.98]"
  ),
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "text-[12px] h-8 px-3 gap-1.5",
  md: "text-[13px] h-9 px-4 gap-2",
  lg: "text-[13px] h-10 px-5 gap-2",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          "inline-flex items-center justify-center font-medium",
          "rounded-lg transition-all duration-150",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-glow focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base",
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100",
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {isLoading && <Spinner size="sm" />}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
