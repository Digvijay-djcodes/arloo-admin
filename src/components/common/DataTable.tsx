import { useState } from "react";
import { cn } from "@/lib/utils";
import { Empty } from "@/components/common/ui";

export interface Column<T> {
  header: string;
  cell: (row: T) => React.ReactNode;
  /** On phones the first column is the card's title; "corner" goes next to it. "hide" is left out. */
  phone?: "corner" | "hide";
}

/**
 * The one table of the portal. Each column is as wide as its longest text and starts at the left, and the space
 * that is left is shared out equally between the columns, so all gaps are the same. Text that does not fit goes on to the next line; nothing is cut off.
 * On tablets and phones each row becomes a card, so nothing ever scrolls sideways.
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

  // The rows use the columns of the table itself (subgrid). A grid is no table to a screen reader, so the roles say it.
  const rowGrid = "col-span-full grid grid-cols-subgrid items-center border-b px-5";
  const tracks = columns.map((c) => (c.header === "Action" ? "max-content" : "minmax(0, max-content)")).join(" ");

  return (
    <div>
      <table role="table" className="hidden w-full justify-between gap-x-6 text-sm xl:grid" style={{ gridTemplateColumns: tracks }}>
        <thead role="rowgroup" className="contents">
          <tr role="row" className={cn(rowGrid, "h-11 border-slate-200 bg-slate-50/80")}>
            {columns.map((c) => (
              <th
                key={c.header} role="columnheader" scope="col"
                className={cn("truncate text-[11px] font-black uppercase tracking-wider text-slate-500", c.header === "Action" ? "text-right" : "text-left")}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="contents">
          {shown.map((row) => (
            <tr key={rowKey(row)} role="row" {...clickable(row)} className={cn(rowGrid, "min-h-16 border-slate-100 last:border-0 transition-colors", rowClass)}>
              {columns.map((c) => (
                <td
                  key={c.header} role="cell"
                  className={cn("min-w-0 py-2.5 font-semibold text-slate-600 tabular-nums", c.header === "Action" && "flex justify-end")}
                >
                  <div className={c.header === "Action" ? undefined : "break-words"}>{c.cell(row)}</div>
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
                  <dd className="min-w-0 break-words text-right font-semibold text-slate-700">{c.cell(row)}</dd>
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
