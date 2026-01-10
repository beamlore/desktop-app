import { cn } from "@/lib/cn";
import { motion } from "framer-motion";

interface GaugeProps {
  value: number;
  max: number;
  label: string;
  size?: "sm" | "md" | "lg";
  color?: "accent" | "blue" | "success";
}

export function Gauge({
  value,
  max,
  label,
  size = "md",
  color = "accent",
}: GaugeProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  const sizes = {
    sm: { wrapper: "w-16", svgSize: 64, radius: 24, stroke: 4, valueSize: "text-sm", labelSize: "text-[8px]" },
    md: { wrapper: "w-20", svgSize: 80, radius: 30, stroke: 5, valueSize: "text-base", labelSize: "text-[9px]" },
    lg: { wrapper: "w-28", svgSize: 112, radius: 44, stroke: 6, valueSize: "text-xl", labelSize: "text-[10px]" },
  };

  const colors = {
    accent: { stroke: "#f97316", glow: "rgba(249, 115, 22, 0.5)", text: "text-accent-400" },
    blue: { stroke: "#3b82f6", glow: "rgba(59, 130, 246, 0.5)", text: "text-dash-400" },
    success: { stroke: "#22c55e", glow: "rgba(34, 197, 94, 0.5)", text: "text-success" },
  };

  const { wrapper, svgSize, radius, stroke, valueSize, labelSize } = sizes[size];
  const { stroke: strokeColor, glow, text } = colors[color];

  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.75; // 270 degree arc
  const progress = (percentage / 100) * arcLength;

  return (
    <div className={cn("flex flex-col items-center", wrapper)}>
      <div className="relative" style={{ width: svgSize, height: svgSize }}>
        <svg
          width={svgSize}
          height={svgSize}
          viewBox={`0 0 ${svgSize} ${svgSize}`}
          className="transform rotate-[135deg]"
        >
          <circle
            cx={svgSize / 2}
            cy={svgSize / 2}
            r={radius}
            fill="none"
            stroke="#1a1b1e"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
          />

          <motion.circle
            cx={svgSize / 2}
            cy={svgSize / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
            initial={{ strokeDashoffset: arcLength }}
            animate={{ strokeDashoffset: arcLength - progress }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            style={{ filter: `drop-shadow(0 0 4px ${glow})` }}
          />
        </svg>

        <div className="absolute inset-0 flex items-center justify-center">
          <span className={cn(valueSize, "font-bold mono", text)}>{value}</span>
        </div>
      </div>

      <p className={cn(labelSize, "font-semibold uppercase tracking-widest text-text-muted mt-2")}>
        {label}
      </p>
    </div>
  );
}
