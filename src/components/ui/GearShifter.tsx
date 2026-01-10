import { cn } from "@/lib/cn";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";

interface GearPosition {
  id: string;
  label: string;
  icon?: string;
}

interface GearShifterProps {
  positions: GearPosition[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  className?: string;
}

export function GearShifter({
  positions,
  selectedId,
  onSelect,
  className,
}: GearShifterProps) {
  const [isShifting, setIsShifting] = useState(false);

  const currentIndex = positions.findIndex((p) => p.id === selectedId);
  const maxPositions = Math.min(positions.length, 6); // Max 6 gears

  const getGearPosition = (index: number) => {
    const col = Math.floor(index / 2);
    const row = index % 2;
    return {
      x: col * 36, // 36px spacing
      y: row * 28, // 28px spacing
    };
  };

  const handleGearSelect = async (id: string) => {
    if (id === selectedId || isShifting) return;
    setIsShifting(true);

    await new Promise((r) => setTimeout(r, 150));
    onSelect(id);

    setTimeout(() => setIsShifting(false), 100);
  };

  const knobPosition = currentIndex >= 0 ? getGearPosition(currentIndex) : { x: 36, y: 40 };

  return (
    <div className={cn("relative", className)}>
      <div
        className="relative rounded-lg p-4"
        style={{
          background: "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
          boxShadow:
            "inset 0 2px 6px rgba(0,0,0,0.8), 0 1px 0 rgba(255,255,255,0.05)",
          border: "1px solid #2a2a2a",
        }}
      >
        <div className="relative" style={{ width: 108, height: 80 }}>
          <svg
            className="absolute inset-0"
            width="108"
            height="80"
            viewBox="0 0 108 80"
          >
            {[0, 1, 2].map((col) => (
              <rect
                key={`v-${col}`}
                x={col * 36 + 10}
                y={8}
                width={16}
                height={44}
                rx={4}
                fill="#0a0a0a"
                stroke="#222"
                strokeWidth={1}
              />
            ))}
            <rect
              x={10}
              y={22}
              width={88}
              height={16}
              rx={4}
              fill="#0a0a0a"
              stroke="#222"
              strokeWidth={1}
            />
          </svg>

          {positions.slice(0, maxPositions).map((pos, index) => {
            const { x, y } = getGearPosition(index);
            const isSelected = pos.id === selectedId;
            return (
              <button
                key={pos.id}
                onClick={() => handleGearSelect(pos.id)}
                className={cn(
                  "absolute w-8 h-8 flex items-center justify-center rounded-md",
                  "transition-all duration-150",
                  isSelected
                    ? "text-accent-500"
                    : "text-text-muted hover:text-text-tertiary"
                )}
                style={{
                  left: x + 2,
                  top: y,
                }}
              >
                <span
                  className={cn(
                    "text-xs font-bold mono",
                    isSelected && "drop-shadow-[0_0_4px_rgba(249,115,22,0.6)]"
                  )}
                >
                  {pos.icon || (index + 1).toString()}
                </span>
              </button>
            );
          })}

          <div
            className="absolute text-[8px] text-text-muted uppercase tracking-wider font-semibold"
            style={{ left: 42, top: 60 }}
          >
            N
          </div>

          <motion.div
            className="absolute z-10 pointer-events-none"
            animate={{
              x: knobPosition.x + 4,
              y: knobPosition.y - 2,
            }}
            transition={{
              type: "spring",
              stiffness: 400,
              damping: 25,
            }}
          >
            <div
              className={cn(
                "w-7 h-7 rounded-full relative",
                isShifting && "scale-95"
              )}
              style={{
                background:
                  "radial-gradient(circle at 30% 30%, #4a4a4a 0%, #1a1a1a 100%)",
                boxShadow:
                  "0 4px 8px rgba(0,0,0,0.6), inset 0 2px 4px rgba(255,255,255,0.1), inset 0 -2px 4px rgba(0,0,0,0.3)",
                border: "1px solid #333",
              }}
            >
              <div className="absolute inset-1 rounded-full border border-white/5" />
              <svg
                className="absolute inset-0"
                width="28"
                height="28"
                viewBox="0 0 28 28"
              >
                <path
                  d="M8 10 L8 18 M14 10 L14 18 M20 10 L20 18 M8 14 L20 14"
                  stroke="rgba(255,255,255,0.15)"
                  strokeWidth={1}
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
            </div>
            <div
              className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-2 rounded-full"
              style={{
                background: "rgba(0,0,0,0.4)",
                filter: "blur(2px)",
              }}
            />
          </motion.div>
        </div>

        <AnimatePresence mode="wait">
          {selectedId && (
            <motion.div
              key={selectedId}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="mt-3 pt-3 border-t border-white/5 text-center"
            >
              <p className="text-[10px] text-text-muted uppercase tracking-widest">
                Active
              </p>
              <p className="text-[12px] text-text-primary font-semibold mt-0.5 truncate max-w-[100px]">
                {positions.find((p) => p.id === selectedId)?.label || "---"}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div
        className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-20 h-3 rounded-b-lg"
        style={{
          background: "linear-gradient(180deg, #1a1a1a 0%, #0f0f0f 100%)",
          boxShadow: "0 2px 4px rgba(0,0,0,0.5)",
        }}
      />
    </div>
  );
}
