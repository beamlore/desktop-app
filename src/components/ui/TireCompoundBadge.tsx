import { cn } from "@/lib/cn";

export type TireCompound = "soft" | "medium" | "hard" | "inter" | "wet";

interface TireCompoundBadgeProps {
  compound: TireCompound;
  label?: string;
  size?: "xs" | "sm" | "md";
  showLabel?: boolean;
  className?: string;
}

const compoundConfig: Record<
  TireCompound,
  { color: string; glow: string; name: string; abbrev: string }
> = {
  soft: {
    color: "#ef4444",
    glow: "rgba(239, 68, 68, 0.4)",
    name: "Soft",
    abbrev: "S",
  },
  medium: {
    color: "#eab308",
    glow: "rgba(234, 179, 8, 0.4)",
    name: "Medium",
    abbrev: "M",
  },
  hard: {
    color: "#f0f0f0",
    glow: "rgba(240, 240, 240, 0.3)",
    name: "Hard",
    abbrev: "H",
  },
  inter: {
    color: "#22c55e",
    glow: "rgba(34, 197, 94, 0.4)",
    name: "Inter",
    abbrev: "I",
  },
  wet: {
    color: "#3b82f6",
    glow: "rgba(59, 130, 246, 0.4)",
    name: "Wet",
    abbrev: "W",
  },
};

export function TireCompoundBadge({
  compound,
  label,
  size = "sm",
  showLabel = true,
  className,
}: TireCompoundBadgeProps) {
  const config = compoundConfig[compound];

  const sizes = {
    xs: { tire: 14, text: "text-[7px]", labelText: "text-[8px]", gap: "gap-1" },
    sm: { tire: 18, text: "text-[8px]", labelText: "text-[9px]", gap: "gap-1.5" },
    md: { tire: 24, text: "text-[10px]", labelText: "text-[11px]", gap: "gap-2" },
  };

  const { tire, text, labelText, gap } = sizes[size];

  return (
    <div className={cn("flex items-center", gap, className)}>
      <div
        className="relative flex items-center justify-center rounded-full"
        style={{
          width: tire,
          height: tire,
          background: "radial-gradient(circle at 30% 30%, #3a3a3a 0%, #1a1a1a 70%, #0a0a0a 100%)",
          boxShadow: `inset 0 1px 2px rgba(255,255,255,0.1), 0 0 8px ${config.glow}`,
        }}
      >
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background: `conic-gradient(
              from 0deg,
              ${config.color} 0deg,
              ${config.color} 90deg,
              transparent 90deg,
              transparent 270deg,
              ${config.color} 270deg,
              ${config.color} 360deg
            )`,
            opacity: 0.8,
            maskImage: `radial-gradient(circle, transparent ${tire * 0.35}px, black ${tire * 0.35}px, black ${tire * 0.5}px, transparent ${tire * 0.5}px)`,
            WebkitMaskImage: `radial-gradient(circle, transparent ${tire * 0.35}px, black ${tire * 0.35}px, black ${tire * 0.5}px, transparent ${tire * 0.5}px)`,
          }}
        />
        <div
          className="rounded-full flex items-center justify-center"
          style={{
            width: tire * 0.55,
            height: tire * 0.55,
            background: "radial-gradient(circle at 40% 40%, #2a2a2a 0%, #0f0f0f 100%)",
            boxShadow: "inset 0 1px 2px rgba(0,0,0,0.5)",
          }}
        >
          <span
            className={cn(text, "font-bold mono")}
            style={{ color: config.color, textShadow: `0 0 4px ${config.glow}` }}
          >
            {config.abbrev}
          </span>
        </div>
      </div>

      {showLabel && (
        <span className={cn(labelText, "text-text-tertiary font-medium uppercase tracking-wider")}>
          {label || config.name}
        </span>
      )}
    </div>
  );
}

export function modTypeToCompound(type: string): TireCompound {
  const typeMap: Record<string, TireCompound> = {
    vehicle: "soft",
    car: "soft",
    map: "medium",
    terrain: "medium",
    part: "hard",
    ui: "inter",
    skin: "inter",
    other: "wet",
    misc: "wet",
  };
  return typeMap[type.toLowerCase()] || "wet";
}

export function TireCompoundLegend({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {(Object.keys(compoundConfig) as TireCompound[]).map((compound) => (
        <TireCompoundBadge key={compound} compound={compound} size="xs" />
      ))}
    </div>
  );
}
