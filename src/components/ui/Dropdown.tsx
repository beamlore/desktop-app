import { useState, useRef, useEffect, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { LucideIcon } from "lucide-react";

interface DropdownItem {
  icon?: LucideIcon;
  label: string;
  onClick: () => void;
  variant?: "default" | "danger";
  disabled?: boolean;
}

interface DropdownProps {
  trigger: ReactNode;
  items: DropdownItem[];
  align?: "left" | "right";
}

export function Dropdown({ trigger, items, align = "right" }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleItemClick = (item: DropdownItem) => {
    if (item.disabled) return;
    item.onClick();
    setIsOpen(false);
  };

  return (
    <div ref={dropdownRef} className="relative">
      <div onClick={() => setIsOpen(!isOpen)}>{trigger}</div>

      {isOpen && (
        <div
          className={cn(
            "absolute z-50 mt-1.5 min-w-[160px] py-1",
            "bg-bg-elevated border border-border-default rounded-lg",
            "shadow-xl shadow-black/50",
            "animate-in fade-in-0 zoom-in-95 duration-150",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          {items.map((item, i) => {
            const Icon = item.icon;
            return (
              <button
                key={i}
                onClick={() => handleItemClick(item)}
                disabled={item.disabled}
                className={cn(
                  "flex items-center gap-2.5 w-full px-3 py-2 text-[13px] text-left",
                  "transition-colors duration-150",
                  "disabled:opacity-50 disabled:cursor-not-allowed",
                  item.variant === "danger"
                    ? "text-error hover:bg-error/10"
                    : "text-text-secondary hover:bg-bg-muted/50 hover:text-text-primary"
                )}
              >
                {Icon && <Icon className="w-4 h-4" strokeWidth={1.5} />}
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
