import { cn } from "@/lib/cn";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Square } from "lucide-react";
import { useState } from "react";
import { Tachometer } from "./Tachometer";

interface EngineStartButtonProps {
  onClick: () => void;
  disabled?: boolean;
  isLaunching?: boolean;
  isRunning?: boolean;
  size?: "sm" | "md" | "lg";
}

export function EngineStartButton({
  onClick,
  disabled = false,
  isLaunching = false,
  isRunning = false,
  size = "lg",
}: EngineStartButtonProps) {
  const [isHovered, setIsHovered] = useState(false);

  const sizes = {
    sm: { button: 64, icon: "w-5 h-5", ring: 80, tachSize: "sm" as const },
    md: { button: 96, icon: "w-7 h-7", ring: 112, tachSize: "md" as const },
    lg: { button: 128, icon: "w-10 h-10", ring: 144, tachSize: "md" as const },
  };

  const { button, icon, ring, tachSize } = sizes[size];

  const keyTurnRotation = isHovered && !disabled && !isLaunching && !isRunning ? 15 : 0;

  return (
    <div
      className="relative flex items-center justify-center overflow-visible"
      style={{ width: ring + 16, height: ring + 16 }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <motion.div
        className="absolute rounded-full"
        style={{
          width: ring,
          height: ring,
          background: isRunning
            ? `conic-gradient(from 0deg,
                transparent 345deg, transparent 360deg,
                transparent 0deg, transparent 15deg,
                rgba(34, 197, 94, 0.3) 30deg,
                rgba(34, 197, 94, 0.2) 90deg,
                rgba(34, 197, 94, 0.3) 165deg,
                transparent 165deg, transparent 195deg,
                rgba(34, 197, 94, 0.3) 195deg,
                rgba(34, 197, 94, 0.2) 270deg,
                rgba(34, 197, 94, 0.3) 330deg,
                transparent 345deg
              )`
            : `conic-gradient(from 0deg,
                transparent 345deg, transparent 360deg,
                transparent 0deg, transparent 15deg,
                rgba(249, 115, 22, 0.4) 30deg,
                rgba(249, 115, 22, 0.25) 90deg,
                rgba(249, 115, 22, 0.4) 165deg,
                transparent 165deg, transparent 195deg,
                rgba(249, 115, 22, 0.4) 195deg,
                rgba(249, 115, 22, 0.25) 270deg,
                rgba(249, 115, 22, 0.4) 330deg,
                transparent 345deg
              )`,
        }}
        animate={
          isLaunching
            ? {
                scale: [1, 1.1, 1],
                opacity: [0.6, 1, 0.6],
                rotate: 0,
              }
            : !disabled
            ? {
                scale: [1, 1.05, 1],
                opacity: [0.5, 0.8, 0.5],
                rotate: keyTurnRotation,
              }
            : { rotate: 0 }
        }
        transition={{
          scale: {
            duration: isLaunching ? 0.8 : 2,
            repeat: Infinity,
            ease: "easeInOut",
          },
          opacity: {
            duration: isLaunching ? 0.8 : 2,
            repeat: Infinity,
            ease: "easeInOut",
          },
          rotate: {
            type: "spring",
            stiffness: 300,
            damping: 20,
          },
        }}
      />

      <motion.div
        className="absolute rounded-full"
        style={{
          width: ring - 8,
          height: ring - 8,
          background: "linear-gradient(180deg, #52525b 0%, #3f3f46 50%, #27272a 100%)",
          boxShadow: "inset 0 2px 4px rgba(255,255,255,0.15), inset 0 -2px 4px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.4)",
        }}
        animate={{ rotate: keyTurnRotation }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
      >
        <div
          className="absolute inset-0 rounded-full opacity-30"
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,0.1) 10deg, transparent 20deg, transparent 40deg, rgba(255,255,255,0.1) 50deg, transparent 60deg, transparent 80deg, rgba(255,255,255,0.1) 90deg, transparent 100deg, transparent 120deg, rgba(255,255,255,0.1) 130deg, transparent 140deg, transparent 160deg, rgba(255,255,255,0.1) 170deg, transparent 180deg, transparent 200deg, rgba(255,255,255,0.1) 210deg, transparent 220deg, transparent 240deg, rgba(255,255,255,0.1) 250deg, transparent 260deg, transparent 280deg, rgba(255,255,255,0.1) 290deg, transparent 300deg, transparent 320deg, rgba(255,255,255,0.1) 330deg, transparent 340deg, transparent 360deg)`,
          }}
        />
      </motion.div>

      {size === "lg" && (
        <motion.div
          className="absolute"
          style={{ width: ring, height: ring }}
          animate={{ rotate: keyTurnRotation }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
        >
          <div
            className="absolute left-1/2 -translate-x-1/2 w-5 h-2 rounded-full"
            style={{
              top: -4,
              background: "linear-gradient(180deg, #27272a 0%, #18181b 100%)",
              boxShadow: "inset 0 1px 2px rgba(0,0,0,0.5), 0 1px 0 rgba(255,255,255,0.05)",
            }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2 w-5 h-2 rounded-full"
            style={{
              bottom: -4,
              background: "linear-gradient(180deg, #27272a 0%, #18181b 100%)",
              boxShadow: "inset 0 1px 2px rgba(0,0,0,0.5), 0 1px 0 rgba(255,255,255,0.05)",
            }}
          />
        </motion.div>
      )}

      <motion.div
        className="absolute rounded-full bg-bg-base"
        style={{
          boxShadow: "inset 0 4px 8px rgba(0,0,0,0.6)",
        }}
        animate={{
          width: isLaunching ? button + 16 : button,
          height: isLaunching ? button + 16 : button,
        }}
        transition={{ type: "spring", stiffness: 200, damping: 20 }}
      />

      <motion.button
        onClick={onClick}
        disabled={disabled || isLaunching}
        className={cn(
          "relative rounded-full overflow-hidden",
          "transition-colors duration-200",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:ring-offset-bg-base",
          "disabled:cursor-not-allowed",
          !isLaunching && (disabled ? "opacity-50" : "")
        )}
        style={{
          width: button,
          height: button,
          background: isLaunching
            ? "transparent"
            : isRunning
            ? "linear-gradient(180deg, #059669 0%, #047857 100%)"
            : "linear-gradient(180deg, #3f3f46 0%, #18181b 100%)",
          boxShadow: isLaunching
            ? "none"
            : isRunning
            ? `
              inset 0 2px 4px rgba(255,255,255,0.15),
              inset 0 -2px 8px rgba(0,0,0,0.4),
              0 0 0 3px rgba(34, 197, 94, 0.6),
              0 0 20px rgba(34, 197, 94, 0.4),
              0 0 40px rgba(34, 197, 94, 0.2)
            `
            : disabled
            ? `
              inset 0 2px 4px rgba(255,255,255,0.05),
              inset 0 -2px 8px rgba(0,0,0,0.4)
            `
            : `
              inset 0 2px 4px rgba(255,255,255,0.15),
              inset 0 -2px 8px rgba(0,0,0,0.4),
              0 0 0 3px rgba(249, 115, 22, 0.6),
              0 0 20px rgba(249, 115, 22, 0.3),
              0 0 40px rgba(249, 115, 22, 0.15)
            `,
        }}
      >
        <AnimatePresence mode="wait">
          {isLaunching ? (
            <motion.div
              key="tachometer"
              className="absolute inset-0 flex items-center justify-center"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
            >
              <Tachometer
                progress={undefined}
                size={tachSize}
                showRpm={true}
                label="IGNITING"
              />
            </motion.div>
          ) : (
            <motion.div
              key="button-content"
              className="absolute inset-0"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
            >
              <div
                className={cn(
                  "absolute inset-2 rounded-full",
                  isRunning
                    ? "bg-gradient-to-b from-emerald-400/30 to-transparent"
                    : "bg-gradient-to-b from-white/10 to-transparent"
                )}
              />

              <div className="absolute inset-0 flex flex-col items-center justify-center">
                {isRunning ? (
                  <div className="flex flex-col items-center">
                    <Square
                      className={cn(icon, "text-white fill-white/30")}
                      strokeWidth={2}
                    />
                    <span className="text-[9px] font-bold text-white/90 uppercase tracking-widest mt-1">
                      Running
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <Play
                      className={cn(
                        icon,
                        disabled ? "text-zinc-600" : "text-accent-400"
                      )}
                      strokeWidth={2}
                    />
                    <span
                      className={cn(
                        "text-[9px] font-bold uppercase tracking-widest mt-1",
                        disabled ? "text-zinc-600" : "text-accent-400/80"
                      )}
                    >
                      Start
                    </span>
                  </div>
                )}
              </div>

              <div className="absolute top-3 left-1/2 -translate-x-1/2 w-1/2 h-4 rounded-full bg-gradient-to-b from-white/20 to-transparent blur-sm" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {isHovered && !disabled && !isLaunching && !isRunning && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute -bottom-8 left-1/2 -translate-x-1/2"
          >
            <span className="text-[8px] text-accent-500/60 uppercase tracking-widest font-bold whitespace-nowrap">
              Turn to ignite
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
