import { CheckCircle, Flag } from "lucide-react";
import { PitStopAnimation } from "@/components/ui";
import { motion } from "framer-motion";

interface ModDropZoneProps {
  isImporting?: boolean;
  importStage?: string;
  importComplete?: boolean;
  importedCount?: number;
  onAcknowledge?: () => void;
}

export function ModDropZone({
  isImporting,
  importStage,
  importComplete,
  importedCount,
  onAcknowledge,
}: ModDropZoneProps) {
  if (importComplete && isImporting) {
    return (
      <div className="absolute inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center"
        >
          <div
            className="w-20 h-20 rounded-full flex items-center justify-center mb-4"
            style={{
              background: "linear-gradient(180deg, #22c55e 0%, #16a34a 100%)",
              boxShadow: "0 0 30px rgba(34, 197, 94, 0.5), inset 0 2px 4px rgba(255,255,255,0.2)",
            }}
          >
            <CheckCircle className="w-10 h-10 text-white" strokeWidth={2} />
          </div>

          <h3 className="text-[20px] font-bold text-text-primary mb-1">PIT COMPLETE</h3>
          <p className="text-[12px] text-text-tertiary mb-6">
            {importedCount === 1
              ? "1 part installed"
              : `${importedCount} parts installed`}
          </p>

          <motion.button
            onClick={onAcknowledge}
            className="relative px-12 py-4 rounded-lg font-bold text-[18px] uppercase tracking-widest text-white"
            style={{
              background: "linear-gradient(180deg, #22c55e 0%, #16a34a 100%)",
              boxShadow: "0 0 30px rgba(34, 197, 94, 0.4), 0 4px 12px rgba(0,0,0,0.3), inset 0 2px 0 rgba(255,255,255,0.2)",
              border: "2px solid #4ade80",
            }}
          >
            <div className="flex items-center gap-3">
              <Flag className="w-5 h-5" strokeWidth={2} />
              <span>GO</span>
            </div>
          </motion.button>

          <p className="text-[9px] text-text-muted mt-4 uppercase tracking-widest">
            Press to return to garage
          </p>
        </motion.div>
      </div>
    );
  }

  if (isImporting && !importComplete) {
    return (
      <div className="absolute inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center pointer-events-none">
        <PitStopAnimation
          progress={undefined}
          stage={importStage || "Installing mod..."}
          size="lg"
          showTimer={true}
        />
      </div>
    );
  }

  return null;
}
