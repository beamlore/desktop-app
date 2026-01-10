import {
  Home,
  Compass,
  Package,
  Users,
  Globe,
  FileText,
  Settings,
  LogIn,
  LogOut,
  User,
  ChevronUp,
  ExternalLink,
  X,
  Loader2,
} from "lucide-react";
import { useUIStore, useAuthStore } from "@/stores";
import { Logo } from "@/components/ui";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useRef, useEffect } from "react";

export function Sidebar() {
  const { currentPage, setPage } = useUIStore();
  const { user, isAuthenticated, isLoading, login, logout, deviceAuth, cancelLogin } = useAuthStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const navItems = [
    { id: "home" as const, icon: Home },
    { id: "explore" as const, icon: Compass },
    { id: "library" as const, icon: Package },
    { id: "profiles" as const, icon: Users },
    { id: "multiplayer" as const, icon: Globe },
    { id: "logs" as const, icon: FileText },
    { id: "settings" as const, icon: Settings },
  ];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        // Don't close if we're showing the device code
        if (!deviceAuth.isPolling) {
          setMenuOpen(false);
        }
      }
    };

    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen, deviceAuth.isPolling]);

  useEffect(() => {
    if (deviceAuth.isPolling && deviceAuth.userCode) {
      setMenuOpen(true);
    }
  }, [deviceAuth.isPolling, deviceAuth.userCode]);

  const handleLogin = async () => {
    console.log("[Sidebar] Login button clicked");
    await login();
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <aside className="w-16 h-full flex flex-col bg-bg-base border-r border-border-subtle">
      <nav className="flex-1 py-3 flex flex-col items-center gap-1">
        <div className="w-10 h-10 flex items-center justify-center mb-2">
          <Logo size={28} className="text-accent-500" />
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentPage === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className="relative w-11 h-11 rounded-lg flex items-center justify-center transition-all duration-150"
              style={{
                background: isActive
                  ? "linear-gradient(180deg, #1f1f1f 0%, #161616 100%)"
                  : "transparent",
                boxShadow: isActive
                  ? "inset 0 2px 4px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.03)"
                  : "none",
              }}
            >
              {isActive && (
                <motion.div
                  layoutId="navIndicator"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-accent-500"
                  style={{ boxShadow: "0 0 8px rgba(249, 115, 22, 0.5)" }}
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <Icon
                className={`w-[18px] h-[18px] transition-colors duration-150 ${
                  isActive
                    ? "text-accent-500"
                    : "text-text-muted hover:text-text-tertiary"
                }`}
                strokeWidth={isActive ? 2 : 1.5}
              />
            </button>
          );
        })}
      </nav>

      <div className="py-3 flex flex-col items-center gap-2 border-t border-border-subtle relative" ref={menuRef}>
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="w-10 h-10 rounded-lg flex items-center justify-center transition-colors relative group"
          style={{
            background: "linear-gradient(180deg, #1a1a1a 0%, #111111 100%)",
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.04), 0 1px 2px rgba(0,0,0,0.3)",
            border: "1px solid #2a2a2a",
          }}
          title={isAuthenticated ? user?.name : "Sign in"}
        >
          {isLoading ? (
            <div className="w-4 h-4 border-2 border-text-muted border-t-transparent rounded-full animate-spin" />
          ) : isAuthenticated && user ? (
            user.image ? (
              <img
                src={user.image}
                alt={user.name}
                className="w-7 h-7 rounded-md object-cover"
              />
            ) : (
              <div className="w-7 h-7 rounded-md bg-accent-muted flex items-center justify-center">
                <span className="text-[10px] font-bold text-accent-500">
                  {getInitials(user.name)}
                </span>
              </div>
            )
          ) : (
            <User className="w-4 h-4 text-text-muted group-hover:text-text-tertiary" strokeWidth={1.5} />
          )}

          <ChevronUp
            className={`absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-3 text-text-muted transition-all duration-200 ${
              menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-50"
            }`}
          />
        </button>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute bottom-14 left-2 w-48 rounded-lg overflow-hidden shadow-xl z-50"
              style={{
                background: "linear-gradient(180deg, #1f1f1f 0%, #161616 100%)",
                border: "1px solid #333",
              }}
            >
              {isAuthenticated && user ? (
                <>
                  <div className="px-3 py-3 border-b border-border-subtle">
                    <p className="text-[12px] font-semibold text-text-primary truncate">
                      {user.name}
                    </p>
                    <p className="text-[10px] text-text-muted truncate">
                      {user.displayUsername || user.username || user.email}
                    </p>
                  </div>

                  <div className="py-1">
                    <a
                      href={`${import.meta.env.VITE_API_URL || "http://localhost:9999"}`.replace(":9999", ":3000") + "/mods"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-3 py-2 text-[11px] text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors"
                      onClick={() => setMenuOpen(false)}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Dashboard
                    </a>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 text-[11px] text-error hover:bg-error-muted transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </>
              ) : deviceAuth.isPolling ? (
                <div className="py-3 px-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] text-text-secondary">Waiting for authorization...</span>
                    <button
                      onClick={() => {
                        cancelLogin();
                        setMenuOpen(false);
                      }}
                      className="p-1 hover:bg-bg-elevated rounded transition-colors"
                    >
                      <X className="w-3 h-3 text-text-muted" />
                    </button>
                  </div>
                  {deviceAuth.userCode && (
                    <div className="bg-bg-elevated rounded-lg p-3 text-center">
                      <p className="text-[10px] text-text-muted mb-1">Your code</p>
                      <p className="text-lg font-mono font-bold text-accent-500 tracking-widest">
                        {deviceAuth.userCode}
                      </p>
                    </div>
                  )}
                  <div className="flex items-center justify-center gap-2 mt-3">
                    <Loader2 className="w-3 h-3 animate-spin text-text-muted" />
                    <span className="text-[10px] text-text-muted">
                      Enter code in browser
                    </span>
                  </div>
                </div>
              ) : (
                <div className="py-1">
                  <button
                    onClick={handleLogin}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-[11px] font-medium text-accent-500 hover:bg-accent-muted transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Sign In
                  </button>
                  <div className="px-3 py-2 border-t border-border-subtle">
                    <p className="text-[10px] text-text-muted">
                      Sign in to sync favorites and access your uploaded mods
                    </p>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
}
