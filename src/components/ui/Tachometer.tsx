import { cn } from "@/lib/cn";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";

interface TachometerProps {
  /** 0-100 progress value, or undefined for indeterminate "revving" */
  progress?: number;
  /** Size variant */
  size?: "sm" | "md" | "lg";
  /** Show the RPM text */
  showRpm?: boolean;
  /** Custom label below */
  label?: string;
}

export function Tachometer({
  progress,
  size = "md",
  showRpm = true,
  label,
}: TachometerProps) {
  const [rpm, setRpm] = useState(0);
  const isIndeterminate = progress === undefined;

  const sizes = {
    sm: { width: 48, height: 48, strokeWidth: 3, fontSize: "text-[8px]", labelSize: "text-[6px]" },
    md: { width: 72, height: 72, strokeWidth: 4, fontSize: "text-[10px]", labelSize: "text-[8px]" },
    lg: { width: 140, height: 140, strokeWidth: 6, fontSize: "text-[16px]", labelSize: "text-[10px]" },
  };

  const { width, height, strokeWidth, fontSize, labelSize } = sizes[size];
  const radius = (width - strokeWidth * 2) / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.75; // 270 degree sweep

  const needleRotation = isIndeterminate
    ? -135 + (rpm / 100) * 270
    : -135 + ((progress ?? 0) / 100) * 270;

  useEffect(() => {
    if (isIndeterminate) {
      const interval = setInterval(() => {
        const newRpm = 40 + Math.random() * 50;
        setRpm(newRpm);
      }, 300);
      return () => clearInterval(interval);
    } else {
      setRpm(progress ?? 0);
    }
  }, [isIndeterminate, progress]);

  const inRedline = (isIndeterminate ? rpm : progress ?? 0) > 80;

  return (
    <motion.div
      className={cn("relative flex flex-col items-center")}
      animate={inRedline ? { x: [0, -1, 1, -1, 0] } : {}}
      transition={{ duration: 0.1, repeat: inRedline ? Infinity : 0 }}
    >
      <div className="relative" style={{ width, height }}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          <circle
            cx={width / 2}
            cy={height / 2}
            r={radius}
            fill="none"
            stroke="#1a1b1e"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
            transform={`rotate(135 ${width / 2} ${height / 2})`}
          />

          <circle
            cx={width / 2}
            cy={height / 2}
            r={radius}
            fill="none"
            stroke="#22c55e"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${arcLength * 0.6} ${circumference}`}
            strokeDashoffset={0}
            transform={`rotate(135 ${width / 2} ${height / 2})`}
            opacity={0.3}
          />

          <circle
            cx={width / 2}
            cy={height / 2}
            r={radius}
            fill="none"
            stroke="#eab308"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${arcLength * 0.2} ${circumference}`}
            strokeDashoffset={-arcLength * 0.6}
            transform={`rotate(135 ${width / 2} ${height / 2})`}
            opacity={0.4}
          />

          <circle
            cx={width / 2}
            cy={height / 2}
            r={radius}
            fill="none"
            stroke="#ef4444"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${arcLength * 0.2} ${circumference}`}
            strokeDashoffset={-arcLength * 0.8}
            transform={`rotate(135 ${width / 2} ${height / 2})`}
            opacity={0.5}
          />

          <motion.circle
            cx={width / 2}
            cy={height / 2}
            r={radius}
            fill="none"
            stroke={inRedline ? "#ef4444" : rpm > 60 ? "#eab308" : "#22c55e"}
            strokeWidth={strokeWidth + 1}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
            transform={`rotate(135 ${width / 2} ${height / 2})`}
            initial={{ strokeDashoffset: arcLength }}
            animate={{
              strokeDashoffset: arcLength - (arcLength * (isIndeterminate ? rpm : progress ?? 0)) / 100,
            }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            style={{
              filter: inRedline
                ? "drop-shadow(0 0 8px rgba(239, 68, 68, 0.8))"
                : "drop-shadow(0 0 4px rgba(34, 197, 94, 0.5))",
            }}
          />

          {[0, 20, 40, 60, 80, 100].map((tick) => {
            const angle = 135 + (tick / 100) * 270;
            const rads = (angle * Math.PI) / 180;
            const innerR = radius - 6;
            const outerR = radius - 2;
            const x1 = width / 2 + innerR * Math.cos(rads);
            const y1 = height / 2 + innerR * Math.sin(rads);
            const x2 = width / 2 + outerR * Math.cos(rads);
            const y2 = height / 2 + outerR * Math.sin(rads);
            return (
              <line
                key={tick}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={tick >= 80 ? "#ef4444" : "#4a4a4a"}
                strokeWidth={tick % 40 === 0 ? 2 : 1}
              />
            );
          })}
        </svg>

        <motion.div
          className="absolute top-1/2 left-1/2"
          style={{
            width: 2,
            height: radius - 4,
            marginLeft: -1,
            marginTop: -(radius - 4),
            transformOrigin: "bottom center",
            background: `linear-gradient(to top, ${inRedline ? "#ef4444" : "#f97316"}, transparent)`,
            borderRadius: 2,
            filter: inRedline
              ? "drop-shadow(0 0 4px rgba(239, 68, 68, 0.8))"
              : "drop-shadow(0 0 2px rgba(249, 115, 22, 0.6))",
          }}
          animate={{ rotate: needleRotation }}
          transition={{ type: "spring", stiffness: 100, damping: 15 }}
        />

        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: size === "lg" ? 12 : size === "md" ? 10 : 8,
            height: size === "lg" ? 12 : size === "md" ? 10 : 8,
            background: "linear-gradient(145deg, #3a3a3a, #1a1a1a)",
            boxShadow: "inset 0 1px 2px rgba(255,255,255,0.1), 0 1px 3px rgba(0,0,0,0.5)",
          }}
        />

        {showRpm && (
          <div className="absolute bottom-1 left-1/2 -translate-x-1/2">
            <span className={cn(fontSize, "font-bold mono", inRedline ? "text-error" : "text-text-primary")}>
              {Math.round(isIndeterminate ? rpm : progress ?? 0)}
            </span>
          </div>
        )}
      </div>

      {label && (
        <p className={cn(labelSize, "text-text-muted uppercase tracking-widest mt-1 font-semibold")}>
          {label}
        </p>
      )}
    </motion.div>
  );
}
