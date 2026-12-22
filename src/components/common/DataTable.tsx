import { useState } from "react";
import { cn } from "@/lib/utils";
import { Empty } from "@/components/common/ui";

export interface Column<T> {
  header: string;
  cell: (row: T) => React.ReactNode;
  /** Share of the width, e.g. "20%". */
  width?: string;
  align?: "right";
  /** On phones the first column is the card's title; "corner" goes next to it. "hide" is left out. */
  phone?: "corner" | "hide";
}

/**
 * The one table of the portal. Columns share the width of the page, long text is cut with "…", and on
 * tablets and phones each row becomes a card, so nothing ever scrolls sideways.
 */
export default function DataTable<T>({ columns, rows, rowKey, onRowClick, empty, emptyHint, resetKey = "", pageSize = 10 }: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  empty: string;
  emptyHint?: string;
  /** Changes with the filters: goes back to the first page. */
  resetKey?: string;
  pageSize?: number;
}) {
  const [page, setPage] = useState(1);
  const [lastKey, setLastKey] = useState(resetKey);
  if (lastKey !== resetKey) {
    setLastKey(resetKey);
    setPage(1);
  }

  if (rows.length === 0) return <Empty title={empty} hint={emptyHint} />;

  const pages = Math.ceil(rows.length / pageSize);
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;
  const shown = rows.slice(start, start + pageSize);
  const [title, ...others] = columns;
  const corner = others.find((c) => c.phone === "corner");
  const lines = others.filter((c) => !c.phone);

  const clickable = (row: T) => (onRowClick ? {
    onClick: () => onRowClick(row),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.target === e.currentTarget) onRowClick(row); },
    tabIndex: 0,
  } : {});
  const rowClass = onRowClick ? "cursor-pointer outline-none hover:bg-orange-50/50 focus-visible:bg-orange-50" : "hover:bg-slate-50/60";

  return (
    <div>
      <table className="hidden w-full table-fixed text-sm xl:table">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80">
            {columns.map((c) => (
              <th
                key={c.header} scope="col" style={{ width: c.width }}
                className={cn(
                  "h-11 px-3 text-[11px] font-black uppercase tracking-wider text-slate-500 first:pl-5 last:pr-5",
                  c.align === "right" ? "text-right" : "text-left",
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={rowKey(row)} {...clickable(row)} className={cn("border-b border-slate-100 last:border-0 transition-colors", rowClass)}>
              {columns.map((c) => (
                <td
                  key={c.header}
                  className={cn(
                    "h-16 px-3 py-2 align-middle font-semibold text-slate-600 first:pl-5 last:pr-5",
                    c.align === "right" && "text-right tabular-nums",
                  )}
                >
                  <div className={c.header === "Action" ? undefined : "truncate"}>{c.cell(row)}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-slate-100 xl:hidden">
        {shown.map((row) => (
          <li key={rowKey(row)} {...clickable(row)} className={cn("px-5 py-4 transition-colors", rowClass)}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 text-sm">{title.cell(row)}</div>
              {corner && <div className="shrink-0">{corner.cell(row)}</div>}
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {lines.map((c) => (
                <div key={c.header} className="flex min-w-0 items-center justify-between gap-3">
                  <dt className="shrink-0 text-xs font-bold text-slate-400">{c.header}</dt>
                  <dd className="min-w-0 truncate text-right font-semibold text-slate-700">{c.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between gap-4 border-t border-slate-100 px-5 py-3">
        <p className="text-xs font-bold text-slate-500 tabular-nums">
          {start + 1}-{start + shown.length} of {rows.length}
        </p>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <PageButton label="Prev" disabled={current === 1} onClick={() => setPage(current - 1)} />
            <span className="text-xs font-bold text-slate-600 tabular-nums">{current} / {pages}</span>
            <PageButton label="Next" disabled={current === pages} onClick={() => setPage(current + 1)} />
          </div>
        )}
      </div>
    </div>
  );
}

function PageButton({ label, ...rest }: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button" {...rest}
      className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:border-orange-300 hover:text-orange-600 disabled:opacity-40"
    >
      {label}
    </button>
  );
}
