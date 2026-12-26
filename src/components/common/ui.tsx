import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, ChevronDown, Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Page ────────────────────────────────────────────────────────────────────

export function Page({ title, subtitle, actions, children }: {
  title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 lg:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 lg:text-[28px]">{title}</h2>
          {subtitle && <p className="mt-1 text-sm font-medium text-slate-500">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Panel({ title, count, actions, children, className }: {
  title?: React.ReactNode; count?: number; actions?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={cn("rounded-[24px] border border-slate-200/80 bg-white shadow-sm", className)}>
      {title && (
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="flex items-center gap-2.5 text-lg font-black text-slate-900">
            {title}
            {count !== undefined && (
              <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-500">{count}</span>
            )}
          </h3>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Spinner({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
      <p className="text-sm font-bold text-slate-400">{label}</p>
    </div>
  );
}

export function Empty({ title, hint, children }: { title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 px-6 py-14 text-center">
      <p className="text-sm font-bold text-slate-600">{title}</p>
      {hint && <p className="max-w-md text-sm font-medium text-slate-400">{hint}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

// ── Small parts ─────────────────────────────────────────────────────────────

const TONES = {
  orange: { card: "border-orange-200 bg-orange-100/70", icon: "bg-orange-500", pill: "border-orange-200 bg-orange-50 text-orange-700" },
  blue: { card: "border-blue-200 bg-blue-100/70", icon: "bg-blue-500", pill: "border-blue-200 bg-blue-50 text-blue-700" },
  green: { card: "border-emerald-200 bg-emerald-100/70", icon: "bg-emerald-500", pill: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  purple: { card: "border-violet-200 bg-violet-100/70", icon: "bg-violet-500", pill: "border-violet-200 bg-violet-50 text-violet-700" },
  rose: { card: "border-rose-200 bg-rose-100/70", icon: "bg-rose-500", pill: "border-rose-200 bg-rose-50 text-rose-700" },
  amber: { card: "border-amber-200 bg-amber-100/70", icon: "bg-amber-500", pill: "border-amber-200 bg-amber-50 text-amber-700" },
  slate: { card: "border-slate-200 bg-white", icon: "bg-slate-400", pill: "border-slate-200 bg-slate-100 text-slate-600" },
};
export type Tone = keyof typeof TONES;

export function StatCard({ label, value, hint, icon: Icon, tone, onClick, extra }: {
  label: string; value: React.ReactNode; hint?: React.ReactNode; icon: React.ElementType; tone: Tone;
  onClick?: () => void; extra?: React.ReactNode;
}) {
  const Box = onClick ? "button" : "div";
  return (
    <Box
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        "group flex h-full w-full items-center justify-between gap-3 rounded-[24px] border p-4 text-left shadow-sm transition-all sm:p-5 duration-200",
        TONES[tone].card,
        onClick && "cursor-pointer hover:-translate-y-0.5 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-orange-500",
      )}
    >
      <span className="min-w-0">
        <span className="block text-[11px] font-black uppercase tracking-widest text-slate-500">{label}</span>
        <span className="mt-1 block break-words text-xl font-black tracking-tight 2xl:text-2xl text-slate-900 tabular-nums">{value}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">{extra}{hint}</span>
      </span>
      <span className={cn("hidden shrink-0 rounded-xl p-3 shadow-sm sm:block", TONES[tone].icon)}>
        <Icon className="h-5 w-5 text-white" />
      </span>
    </Box>
  );
}

export function Pill({ tone = "slate", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={cn(
      "inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-bold", TONES[tone].pill)}>
      {children}
    </span>
  );
}

export function Note({ tone = "amber", title, children }: { tone?: Tone; title?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-2xl border p-4 text-sm font-medium", TONES[tone].pill)}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">
        {title && <p className="font-black">{title}</p>}
        {children}
      </div>
    </div>
  );
}

/** The main fact, and below it a smaller one. Long names go on to the next line, so they can always be read in full. */
export function TwoLine({ main, sub }: { main: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="break-words font-bold leading-snug text-slate-900">{main}</div>
      {sub && <div className="break-words text-xs font-medium text-slate-500">{sub}</div>}
    </div>
  );
}

const BUTTONS = {
  primary: "bg-orange-500 text-white shadow-sm hover:bg-orange-600",
  outline: "border border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:text-orange-600",
  success: "bg-emerald-500 text-white shadow-sm hover:bg-emerald-600",
  danger: "bg-rose-500 text-white shadow-sm hover:bg-rose-600",
  softDanger: "border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100",
};

export function Btn({ variant = "outline", size = "md", icon: Icon, busy, className, children, ...rest }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: keyof typeof BUTTONS; size?: "sm" | "md"; icon?: React.ElementType; busy?: boolean;
  }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || busy}
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-bold outline-none transition-all duration-150",
        "focus-visible:ring-2 focus-visible:ring-orange-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? cn("h-9 text-xs", children ? "px-3" : "w-9") : "h-11 px-5 text-sm", BUTTONS[variant], className,
      )}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon && <Icon className="h-4 w-4 shrink-0" />}
      {children}
    </button>
  );
}

// ── Form ────────────────────────────────────────────────────────────────────

export const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm font-semibold text-slate-800 outline-none transition-colors "
  + "placeholder:font-medium placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:ring-2 focus:ring-orange-500/20 "
  + "disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

export function Field({ label, hint, children, className }: {
  label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <label className={cn("block min-w-0 space-y-1.5", className)}>
      <span className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-500">{label}</span>
      {children}
      {hint && <span className="block px-1 text-xs font-medium text-slate-400">{hint}</span>}
    </label>
  );
}

export function SearchBox({ value, onChange, placeholder, className }: {
  value: string; onChange: (v: string) => void; placeholder: string; className?: string;
}) {
  return (
    <div className={cn("relative min-w-0 flex-1", className)}>
      <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder} className={cn(inputClass, "pl-11")}
      />
    </div>
  );
}

export interface Option { label: string; value: string }

export function Select({ value, onChange, options, placeholder = "Select...", disabled, label, className }: {
  value: string; onChange: (v: string) => void; options: Option[];
  placeholder?: string; disabled?: boolean; label?: string; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  /** What the open list is drawn in: the dialog it belongs to, or the page. */
  const [host, setHost] = useState<Element | null>(null);
  const [place, setPlace] = useState<React.CSSProperties>({});

  // The list floats above everything, so a scrolling dialog cannot cut it. It opens upwards when there is no room below.
  useLayoutEffect(() => {
    if (!open) return;
    const put = () => {
      const r = box.current!.getBoundingClientRect(), width = Math.max(r.width, 200);
      const below = window.innerHeight - r.bottom, upwards = below < 320 && r.top > below;
      setPlace({
        width, left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
        maxHeight: Math.min(310, (upwards ? r.top : below) - 14),
        ...(upwards ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
      });
    };
    put();
    window.addEventListener("resize", put);
    document.addEventListener("scroll", put, true);
    return () => { window.removeEventListener("resize", put); document.removeEventListener("scroll", put, true); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node) && !menu.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", key, true); };
  }, [open]);

  const long = options.length > 8;
  const shown = long && find ? options.filter((o) => o.label.toLowerCase().includes(find.toLowerCase())) : options;
  return (
    <div className={cn("relative min-w-0", className)} ref={box}>
      <button
        type="button" disabled={disabled} aria-label={label || placeholder} aria-expanded={open}
        onClick={(e) => { setFind(""); setHost(e.currentTarget.closest("[role=dialog]") || document.body); setOpen(!open); }}
        className={cn(inputClass, "flex items-center justify-between gap-2 text-left", open && "border-orange-400 bg-white")}
      >
        <span className="truncate">{options.find((o) => o.value === value)?.label || placeholder}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform", open && "rotate-180 text-orange-500")} />
      </button>
      {open && host && createPortal(
        <div ref={menu} style={place} className="fixed z-[110] flex flex-col rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {long && (
            <input
              autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder="Type to find..."
              className="mb-1 h-9 w-full shrink-0 rounded-lg border border-slate-200 px-3 text-sm font-medium outline-none focus:border-orange-400"
            />
          )}
          <div className="stylish-scrollbar min-h-0 overflow-y-auto">
            {shown.length === 0 && <p className="px-3 py-2.5 text-sm font-medium text-slate-400">Nothing found</p>}
            {shown.map((o) => (
              <button
                key={o.value} type="button" onClick={() => { onChange(o.value); setOpen(false); }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm",
                  o.value === value ? "bg-orange-50 font-bold text-orange-700" : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                )}
              >
                <span className="truncate">{o.label}</span>
                {o.value === value && <Check className="h-4 w-4 shrink-0 text-orange-500" />}
              </button>
            ))}
          </div>
        </div>,
        host,
      )}
    </div>
  );
}

export function Tabs({ value, onChange, options }: {
  value: string; onChange: (v: string) => void; options: { label: React.ReactNode; value: string }[];
}) {
  return (
    <div className="stylish-scrollbar flex max-w-full overflow-x-auto rounded-xl border border-slate-200/60 bg-slate-200/60 p-1">
      {options.map((o) => (
        <button
          key={o.value} type="button" onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold transition-colors sm:flex-none",
            o.value === value ? "bg-white text-orange-600 shadow-sm" : "text-slate-500 hover:text-slate-800",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Search and filters above a table. "Clear" shows as soon as something is chosen. */
export function Filters({ children, active, onClear }: { children: React.ReactNode; active: boolean; onClear: () => void }) {
  return (
    <div className="relative z-20 flex flex-col gap-3 rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:flex-wrap sm:items-center">
      {children}
      {active && <Btn variant="softDanger" icon={X} onClick={onClear}>Clear</Btn>}
    </div>
  );
}

// ── Dialog ──────────────────────────────────────────────────────────────────

/** The title and the buttons always stay on the screen; only the part between them scrolls. */
export function Modal({ title, subtitle, onClose, busy, top, children, footer, wide, onSubmit }: {
  title: string; subtitle?: React.ReactNode; onClose: () => void; busy?: boolean;
  /** Stays above the scrolling part, e.g. a search box. */
  top?: React.ReactNode;
  children: React.ReactNode; footer?: React.ReactNode; wide?: boolean;
  /** Makes the dialog a form: Enter and the submit button in the footer call this. */
  onSubmit?: (e: React.FormEvent) => void;
}) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [busy, onClose]);

  const Box = onSubmit ? "form" : "div";
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <Box {...(onSubmit && { onSubmit })} className={cn("animate-in flex max-h-full w-full flex-col overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-2xl", wide ? "max-w-3xl" : "max-w-lg")}>
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div className="min-w-0">
            <h3 className="text-xl font-black tracking-tight text-slate-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-sm font-medium text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button" aria-label="Close" disabled={busy} onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {top && <div className="shrink-0 px-6 pt-5">{top}</div>}
        <div className="stylish-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-slate-100 px-6 py-4">{footer}</div>}
      </Box>
    </div>
  );
}
