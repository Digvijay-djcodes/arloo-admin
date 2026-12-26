import { ChevronDown } from "lucide-react";
import { Panel } from "@/components/common/ui";
import { cn } from "@/lib/utils";

/** One thing to check: a line that opens to show the details. */
export default function ReviewCard({ title, lines, pills, open, onToggle, children }: {
  title: React.ReactNode; lines: React.ReactNode[]; pills: React.ReactNode; open: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  return (
    <Panel>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center justify-between gap-4 rounded-[24px] px-5 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-orange-500">
        <span className="min-w-0">
          <span className="block break-words text-base font-black text-slate-900">{title}</span>
          {lines.map((l, i) => <span key={i} className={cn("block break-words font-medium", i ? "text-xs text-slate-400" : "text-sm text-slate-500")}>{l}</span>)}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2">
          {pills}<ChevronDown className={cn("h-5 w-5 text-slate-400 transition-transform", open && "rotate-180")} />
        </span>
      </button>
      {open && <div className="border-t border-slate-100">{children}</div>}
    </Panel>
  );
}
