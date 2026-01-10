import { cn } from "@/lib/cn";
import { motion } from "framer-motion";

interface CarToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: "sm" | "md";
}

export function CarToggle({
  checked,
  onChange,
  disabled = false,
  size = "md",
}: CarToggleProps) {
  const sizes = {
    sm: {
      track: "h-5 w-10",
      thumb: "w-4 h-3.5",
      thumbX: checked ? 22 : 2,
    },
    md: {
      track: "h-6 w-12",
      thumb: "w-5 h-4",
      thumbX: checked ? 26 : 2,
    },
  };

  const { track, thumb, thumbX } = sizes[size];

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex items-center shrink-0 cursor-pointer rounded-sm",
        "transition-all duration-200",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        track,
        checked ? "focus-visible:ring-accent-500" : "focus-visible:ring-zinc-500"
      )}
      style={{
        background: checked
          ? "linear-gradient(180deg, #2a1a0a 0%, #1a0d05 100%)"
          : "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
        boxShadow: "inset 0 2px 4px rgba(0,0,0,0.6), 0 1px 0 rgba(255,255,255,0.05)",
        border: checked ? "1px solid #4a3020" : "1px solid #333",
      }}
    >
      {checked && (
        <div
          className="absolute inset-0 rounded-sm"
          style={{
            background: "linear-gradient(90deg, rgba(249,115,22,0.15) 0%, transparent 60%)",
          }}
        />
      )}

      <motion.div
        className={cn("relative rounded-sm", thumb)}
        style={{
          background: checked
            ? "linear-gradient(180deg, #f97316 0%, #c2410c 100%)"
            : "linear-gradient(180deg, #4a4a4a 0%, #2a2a2a 100%)",
          boxShadow: checked
            ? "0 0 8px rgba(249,115,22,0.5), inset 0 1px 0 rgba(255,255,255,0.3)"
            : "inset 0 1px 0 rgba(255,255,255,0.1), 0 1px 3px rgba(0,0,0,0.4)",
          border: checked ? "1px solid #ea580c" : "1px solid #555",
        }}
        animate={{ x: thumbX }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
      >
        <div className="absolute inset-x-0.5 top-1/2 -translate-y-1/2 flex flex-col gap-px">
          <div className="h-px bg-white/20" />
          <div className="h-px bg-black/20" />
        </div>
      </motion.div>
    </button>
  );
}
