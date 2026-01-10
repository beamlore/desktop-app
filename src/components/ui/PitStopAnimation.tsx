import { motion } from "framer-motion";
import { useEffect, useState } from "react";

interface PitStopAnimationProps {
  /** Progress 0-100, or undefined for indeterminate */
  progress?: number;
  /** Current stage label */
  stage?: string;
  /** Size variant */
  size?: "sm" | "md" | "lg";
  /** Show timing display */
  showTimer?: boolean;
}

export function PitStopAnimation({
  progress,
  stage = "Installing...",
  size = "md",
  showTimer = true,
}: PitStopAnimationProps) {
  const [elapsed, setElapsed] = useState(0);
  const isIndeterminate = progress === undefined;

  useEffect(() => {
    if (!showTimer) return;
    const interval = setInterval(() => {
      setElapsed((prev) => prev + 100);
    }, 100);
    return () => clearInterval(interval);
  }, [showTimer]);

  const formatTime = (ms: number) => {
    const secs = Math.floor(ms / 1000);
    const tenths = Math.floor((ms % 1000) / 100);
    return `${secs}.${tenths}`;
  };

  const sizes = {
    sm: { width: 200, height: 100, scale: 0.6 },
    md: { width: 280, height: 140, scale: 0.8 },
    lg: { width: 360, height: 180, scale: 1 },
  };

  const { width, height, scale } = sizes[size];

  return (
    <div
      className="relative flex flex-col items-center"
      style={{ width, height: height + 60 }}
    >
      <div
        className="relative overflow-hidden rounded-lg"
        style={{
          width,
          height,
          background: "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
          boxShadow: "inset 0 2px 8px rgba(0,0,0,0.6)",
          border: "1px solid #2a2a2a",
        }}
      >
        <div
          className="absolute bottom-0 left-0 right-0 h-6"
          style={{
            background: `repeating-linear-gradient(
              90deg,
              #1a1a1a 0px,
              #1a1a1a 20px,
              #2a2a2a 20px,
              #2a2a2a 40px
            )`,
          }}
        />

        <div className="absolute left-4 top-4 bottom-8 w-px bg-accent-500/30" />
        <div className="absolute right-4 top-4 bottom-8 w-px bg-accent-500/30" />

        <motion.div
          className="absolute"
          style={{
            left: "50%",
            bottom: 24,
            transform: `translateX(-50%) scale(${scale})`,
          }}
          initial={{ x: -100, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <svg width="120" height="40" viewBox="0 0 120 40">
            <path
              d="M15 30 L20 20 L35 15 L50 12 L70 12 L90 15 L105 25 L105 30 L100 32 L85 32 L80 30 L40 30 L35 32 L20 32 L15 30"
              fill="#2a2a2a"
              stroke="#444"
              strokeWidth={1}
            />
            <path
              d="M38 18 L48 14 L68 14 L78 18 L75 22 L40 22 L38 18"
              fill="#1a1a1a"
              stroke="#333"
              strokeWidth={0.5}
            />
            <circle cx="30" cy="30" r="8" fill="#1a1a1a" stroke="#444" />
            <circle cx="30" cy="30" r="5" fill="#0a0a0a" />
            <circle cx="90" cy="30" r="8" fill="#1a1a1a" stroke="#444" />
            <circle cx="90" cy="30" r="5" fill="#0a0a0a" />
            <line
              x1="25"
              y1="22"
              x2="95"
              y2="22"
              stroke="#f97316"
              strokeWidth={2}
              opacity={0.6}
            />
          </svg>
        </motion.div>

        <motion.div
          className="absolute"
          style={{ left: 20, bottom: 32, transform: `scale(${scale})` }}
          animate={{
            y: isIndeterminate ? [0, -3, 0] : 0,
            rotate: isIndeterminate ? [-5, 5, -5] : 0,
          }}
          transition={{ duration: 0.4, repeat: Infinity }}
        >
          <svg width="20" height="30" viewBox="0 0 20 30">
            <circle cx="10" cy="5" r="4" fill="#444" />
            <rect x="6" y="10" width="8" height="12" rx="2" fill="#f97316" />
            <rect x="4" y="22" width="4" height="8" rx="1" fill="#333" />
            <rect x="12" y="22" width="4" height="8" rx="1" fill="#333" />
          </svg>
        </motion.div>

        <motion.div
          className="absolute"
          style={{ right: 20, bottom: 32, transform: `scale(${scale})` }}
          animate={{
            y: isIndeterminate ? [0, -3, 0] : 0,
            rotate: isIndeterminate ? [5, -5, 5] : 0,
          }}
          transition={{ duration: 0.4, repeat: Infinity, delay: 0.2 }}
        >
          <svg width="20" height="30" viewBox="0 0 20 30">
            <circle cx="10" cy="5" r="4" fill="#444" />
            <rect x="6" y="10" width="8" height="12" rx="2" fill="#f97316" />
            <rect x="4" y="22" width="4" height="8" rx="1" fill="#333" />
            <rect x="12" y="22" width="4" height="8" rx="1" fill="#333" />
          </svg>
        </motion.div>

        {isIndeterminate && (
          <motion.div
            className="absolute"
            style={{ left: 45, bottom: 50, transform: `scale(${scale})` }}
            animate={{
              x: [0, 30, 30, 0],
              y: [0, 0, -10, -10, 0],
              opacity: [1, 1, 0.5, 0.5, 1],
            }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16">
              <circle cx="8" cy="8" r="7" fill="#1a1a1a" stroke="#444" />
              <circle cx="8" cy="8" r="4" fill="#0a0a0a" />
            </svg>
          </motion.div>
        )}

        <motion.div
          className="absolute"
          style={{ left: 26, bottom: 28, transform: `scale(${scale})` }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 0.2, repeat: Infinity, repeatDelay: 0.3 }}
        >
          <svg width="10" height="10" viewBox="0 0 10 10">
            <circle cx="5" cy="5" r="2" fill="#fbbf24" />
            <circle cx="5" cy="5" r="4" fill="#fbbf24" opacity={0.3} />
          </svg>
        </motion.div>

        <motion.div
          className="absolute"
          style={{ right: 26, bottom: 28, transform: `scale(${scale})` }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 0.2, repeat: Infinity, repeatDelay: 0.4, delay: 0.15 }}
        >
          <svg width="10" height="10" viewBox="0 0 10 10">
            <circle cx="5" cy="5" r="2" fill="#fbbf24" />
            <circle cx="5" cy="5" r="4" fill="#fbbf24" opacity={0.3} />
          </svg>
        </motion.div>

        <div
          className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded"
          style={{
            background: "#000",
            border: "1px solid #f97316",
          }}
        >
          <span className="text-[10px] mono font-bold text-accent-500 uppercase tracking-wider">
            PIT
          </span>
        </div>
      </div>

      <div
        className="mt-3 w-full px-2 py-2 rounded-md"
        style={{
          background: "linear-gradient(180deg, #1a1a1a 0%, #0f0f0f 100%)",
          border: "1px solid #2a2a2a",
        }}
      >
        <div className="relative h-2 rounded-full overflow-hidden bg-bg-base mb-2">
          {isIndeterminate ? (
            <motion.div
              className="absolute inset-y-0 w-1/3 rounded-full"
              style={{
                background: "linear-gradient(90deg, #f97316 0%, #ea580c 100%)",
                boxShadow: "0 0 10px rgba(249,115,22,0.5)",
              }}
              animate={{ x: ["-100%", "400%"] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            />
          ) : (
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{
                background: "linear-gradient(90deg, #f97316 0%, #ea580c 100%)",
                boxShadow: "0 0 10px rgba(249,115,22,0.5)",
              }}
              initial={{ width: "0%" }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.3 }}
            />
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[10px] text-text-tertiary uppercase tracking-wider truncate max-w-[60%]">
            {stage}
          </span>
          {showTimer && (
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-text-muted">PIT:</span>
              <span
                className="text-[11px] mono font-bold"
                style={{ color: "#f97316" }}
              >
                {formatTime(elapsed)}s
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
