import { cn } from "@/lib/cn";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: "sm" | "md";
}

export function Toggle({
  checked,
  onChange,
  disabled = false,
  size = "md",
}: ToggleProps) {
  const sizes = {
    sm: {
      track: "h-5 w-9",
      thumb: "h-3.5 w-3.5",
      translate: checked ? "translate-x-4" : "translate-x-0.5",
    },
    md: {
      track: "h-5 w-9",
      thumb: "h-4 w-4",
      translate: checked ? "translate-x-[18px]" : "translate-x-0.5",
    },
  };

  const { track, thumb, translate } = sizes[size];

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer rounded-full",
        "transition-colors duration-150",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-glow focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        track,
        checked ? "bg-accent-500" : "bg-bg-muted"
      )}
    >
      <span
        className={cn(
          "pointer-events-none inline-block rounded-full",
          "bg-white",
          "transform transition-transform duration-150",
          "mt-0.5",
          thumb,
          translate
        )}
      />
    </button>
  );
}
