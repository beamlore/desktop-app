import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, MoreHorizontal, Search, X } from "lucide-react";
import clsx from "clsx";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "primary" | "plain" | "light" | "quiet" | "danger"; big?: boolean };

export function Button({ kind = "plain", big, className, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={clsx(
        "press inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold disabled:opacity-45",
        big ? "h-12 px-6 text-base" : "h-10 px-4",
        kind === "primary" && "bg-xenon text-night hover:bg-[#70b6ff]",
        kind === "plain" && "bg-raised text-ice hover:bg-line",
        kind === "light" && "bg-ice text-night hover:bg-white",
        kind === "quiet" && "text-mist hover:bg-raised hover:text-ice",
        kind === "danger" && "bg-ember text-night hover:bg-[#ff8472]",
        className,
      )}
      {...rest}
    />
  );
}

/** A plain word that does something */
export function Text({ tone = "quiet", className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "quiet" | "soft" | "strong" | "bad" }) {
  const color = { quiet: "text-mist hover:text-ice", soft: "text-[#c0cfe4] hover:text-ice", strong: "text-ice hover:text-xenon", bad: "text-ember hover:text-ice" }[tone];
  return <button type="button" className={clsx("press inline-flex min-h-9 items-center gap-1.5 rounded-sm text-left font-medium disabled:opacity-45", color, className)} {...rest} />;
}

/** Words to filter by, with how many there are */
export function Filter<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { id: T; text: string; count?: number; bad?: boolean }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-wrap items-center gap-x-5">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={clsx("press h-10 rounded-sm font-semibold whitespace-nowrap", value === o.id ? "text-ice" : o.bad ? "text-ember" : "text-mist hover:text-ice")}>
          {o.text}
          {o.count !== undefined && <span className={clsx("ml-1.5 font-medium", value === o.id ? "text-xenon" : "opacity-70")}>{o.count.toLocaleString("en")}</span>}
        </button>
      ))}
    </div>
  );
}

export function IconButton({ label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={clsx("press grid size-10 shrink-0 place-items-center rounded-md text-mist hover:bg-raised hover:text-ice disabled:opacity-45", className)}
      {...rest}
    />
  );
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="group grid h-10 w-14 shrink-0 place-items-center rounded-md disabled:opacity-40"
    >
      <span className={clsx("block h-6 w-11 rounded-full p-[3px] transition-colors duration-150", on ? "bg-xenon" : "bg-line group-hover:bg-[#2c3a52]")}>
        <span className={clsx("block size-[18px] rounded-full transition-transform duration-150 ease-out", on ? "translate-x-5 bg-night" : "bg-mist")} />
      </span>
    </button>
  );
}

export function Checkbox({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="grid size-10 shrink-0 place-items-center rounded-md">
      <span className={clsx("grid size-5 place-items-center rounded-sm transition-colors duration-150", on ? "bg-xenon text-night" : "bg-line hover:bg-[#2c3a52]")}>
        {on && <Check size={15} strokeWidth={3} />}
      </span>
    </button>
  );
}

export function TextField({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input spellCheck={false} className={clsx("h-10 w-full rounded-md bg-raised px-3 text-ice select-text placeholder:text-mist", className)} {...rest} />;
}

export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative w-64 shrink-0 max-[900px]:w-48">
      <Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mist" />
      <TextField
        data-search
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onChange("")}
        className="pl-10"
      />
      {value && (
        <IconButton label="Clear search" className="absolute top-0 right-0" onClick={() => onChange("")}>
          <X size={16} />
        </IconButton>
      )}
    </div>
  );
}

export function Select<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div className="relative shrink-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-10 appearance-none rounded-md bg-raised pr-9 pl-3 font-medium text-ice hover:bg-line [&>option]:bg-raised"
      >
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute top-3 right-3 text-mist" />
    </div>
  );
}

export interface MenuItem {
  text: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  checked?: boolean;
}

export function Menu({ items, label, children, className }: { items: MenuItem[]; label: string; children?: ReactNode; className?: string }) {
  const [at, setAt] = useState<{ top?: number; bottom?: number; left?: number; right?: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const open = () => {
    const r = button.current!.getBoundingClientRect();
    const up = r.bottom + Math.min(320, items.length * 42 + 24) > innerHeight && r.top > innerHeight / 2;
    setAt({
      ...(up ? { bottom: innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
      ...(children ? { left: r.left } : { right: innerWidth - r.right }),
    });
  };
  const close = () => {
    setAt(null);
    button.current?.focus();
  };

  useEffect(() => {
    if (!at) return;
    list.current?.querySelector("button")?.focus();
    const away = (e: Event) => !list.current?.contains(e.target as Node) && setAt(null);
    addEventListener("pointerdown", away);
    addEventListener("wheel", away);
    addEventListener("resize", away);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("wheel", away);
      removeEventListener("resize", away);
    };
  }, [at]);

  const move = (e: React.KeyboardEvent) => {
    const all = [...list.current!.querySelectorAll("button")];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") all[(i + 1) % all.length].focus();
    else if (e.key === "ArrowUp") all[(i - 1 + all.length) % all.length].focus();
    else if (e.key === "Escape" || e.key === "Tab") close();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const props = { ref: button, "aria-haspopup": "menu" as const, "aria-expanded": !!at, onClick: open };
  return (
    <>
      {children ? (
        <button type="button" aria-label={label} className={clsx("press flex h-10 max-w-full items-center gap-2 rounded-sm", className)} {...props}>
          {children}
        </button>
      ) : (
        <button type="button" aria-label={label} title={label} className={clsx("press grid size-10 shrink-0 place-items-center rounded-md text-mist hover:text-ice", className)} {...props}>
          <MoreHorizontal size={19} />
        </button>
      )}
      {at &&
        createPortal(
          <div
            ref={list}
            role="menu"
            onKeyDown={move}
            style={at}
            className="fade fixed z-50 max-h-80 min-w-52 overflow-y-auto rounded-md bg-raised p-1.5 shadow-[0_16px_48px_#020409cc]"
          >
            {items.map((item) => (
              <button
                key={item.text}
                type="button"
                role="menuitem"
                onClick={() => {
                  close();
                  item.onSelect();
                }}
                className={clsx("flex h-10 w-full items-center gap-3 rounded-sm px-3 text-left hover:bg-line focus-visible:bg-line focus-visible:outline-none", item.danger && "text-ember")}
              >
                {item.icon}
                <span className="max-w-64 truncate">{item.text}</span>
                {item.checked && <Check size={16} className="ml-auto text-xenon" />}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => e.target === ref.current && onClose()}
      className={clsx("w-[calc(100%-48px)] rounded-lg bg-panel shadow-[0_32px_96px_#020409]", wide ? "max-w-2xl" : "max-w-md")}
    >
      <div className="flex max-h-[80svh] flex-col p-6">
        <h2 className="mb-4 text-xl">{title}</h2>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

export const DialogButtons = ({ children }: { children: ReactNode }) => <div className="mt-6 flex justify-end gap-2">{children}</div>;

export function Confirm({ title, text, action, onYes, onClose }: { title: string; text: string; action: string; onYes: () => void; onClose: () => void }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="text-mist">{text}</p>
      <DialogButtons>
        <Button autoFocus onClick={onClose}>Cancel</Button>
        <Button
          kind="danger"
          onClick={() => {
            onClose();
            onYes();
          }}
        >
          {action}
        </Button>
      </DialogButtons>
    </Dialog>
  );
}

export function NameDialog({ title, start = "", action, onSave, onClose }: { title: string; start?: string; action: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(start);
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onClose();
          onSave(name.trim());
        }}
      >
        <TextField autoFocus aria-label="Name" placeholder="Name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} />
        <DialogButtons>
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" type="submit" disabled={!name.trim()}>{action}</Button>
        </DialogButtons>
      </form>
    </Dialog>
  );
}

export function Empty({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="grid flex-1 place-content-center justify-items-center px-6 py-14 text-center">
      <h2 className="text-lg">{title}</h2>
      {text && <p className="mt-1 max-w-sm text-mist">{text}</p>}
      {children && <div className="mt-5 flex gap-2">{children}</div>}
    </div>
  );
}
