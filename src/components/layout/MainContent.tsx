import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface MainContentProps {
  children: ReactNode;
  className?: string;
}

export function MainContent({ children, className }: MainContentProps) {
  return (
    <main
      className={cn(
        "flex-1 h-full overflow-hidden bg-surface-900",
        className
      )}
    >
      {children}
    </main>
  );
}
