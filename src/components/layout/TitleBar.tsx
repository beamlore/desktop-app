import { useState, useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Minus, Square, X, Copy } from "lucide-react";

export function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(false);
  const appWindow = getCurrentWindow();

  useEffect(() => {
    const checkMaximized = async () => {
      const maximized = await appWindow.isMaximized();
      setIsMaximized(maximized);
    };
    checkMaximized();

    const unlisten = appWindow.onResized(async () => {
      const maximized = await appWindow.isMaximized();
      setIsMaximized(maximized);
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [appWindow]);

  const handleMouseDown = async (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    await appWindow.startDragging();
  };

  const handleDoubleClick = async (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    await appWindow.toggleMaximize();
  };

  return (
    <header
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
      className="h-10 bg-bg-base flex items-center justify-between select-none shrink-0 border-b border-border-subtle"
    >
      <div className="flex items-center h-full pl-4">
        <div className="flex items-center gap-3">
          <div
            className="relative w-6 h-6 rounded-md flex items-center justify-center"
            style={{
              background: 'linear-gradient(145deg, #f97316 0%, #c2410c 100%)',
              boxShadow: '0 2px 8px rgba(249, 115, 22, 0.4), inset 0 1px 0 rgba(255,255,255,0.3)',
            }}
          >
            <span className="text-[11px] font-black text-white tracking-tight">B</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[13px] font-bold text-text-primary tracking-tight">
              BEAMLORE
            </span>
            <div className="h-3 w-px bg-border-default" />
            <span className="text-[9px] text-text-muted font-semibold tracking-[0.15em] uppercase">
              Mod Manager
            </span>
          </div>
        </div>
      </div>

      <div className="flex h-full">
        <button
          onClick={() => appWindow.minimize()}
          className="w-12 h-full flex items-center justify-center text-text-muted hover:bg-bg-surface hover:text-text-secondary transition-colors duration-100"
        >
          <Minus className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
        <button
          onClick={() => appWindow.toggleMaximize()}
          className="w-12 h-full flex items-center justify-center text-text-muted hover:bg-bg-surface hover:text-text-secondary transition-colors duration-100"
        >
          {isMaximized ? (
            <Copy className="w-3 h-3" strokeWidth={2} />
          ) : (
            <Square className="w-2.5 h-2.5" strokeWidth={2} />
          )}
        </button>
        <button
          onClick={() => appWindow.close()}
          className="w-12 h-full flex items-center justify-center text-text-muted hover:bg-error hover:text-white transition-colors duration-100"
        >
          <X className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
      </div>
    </header>
  );
}
