import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = "md",
}: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current) onClose();
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="absolute inset-0 bg-black/80 backdrop-blur-[2px]" />

      <div
        className={cn(
          "relative z-10 w-full overflow-hidden rounded-2xl",
          "bg-bg-surface border border-border-subtle",
          "animate-in fade-in-0 zoom-in-95 duration-200",
          {
            sm: "max-w-sm",
            md: "max-w-md",
            lg: "max-w-lg",
          }[size]
        )}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
          <h2 className="text-[14px] font-semibold text-text-primary">{title}</h2>
          <button
            onClick={onClose}
            className={cn(
              "p-1.5 rounded-lg text-text-tertiary",
              "hover:text-text-primary hover:bg-bg-elevated",
              "transition-colors duration-150"
            )}
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="px-5 py-4 max-h-[60vh] overflow-y-auto">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-border-subtle bg-bg-base/50">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
