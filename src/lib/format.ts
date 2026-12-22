// Money, dates and CSV. Every "day" is the calendar day in India, written "2026-12-22".

const IST_OFFSET = 5.5 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function dayKey(ms: number): string {
  return new Date(ms + IST_OFFSET).toISOString().slice(0, 10);
}

export const todayKey = () => dayKey(Date.now());

/** True once a moment has come. 0 or nothing means there is no such moment. */
export const isPast = (ms: number | undefined) => Boolean(ms) && ms! <= Date.now();

export function istHour(ms = Date.now()): number {
  return new Date(ms + IST_OFFSET).getUTCHours();
}

export function addDays(key: string, days: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Midnight in India at the start of the day. */
export const dayStart = (key: string) => Date.parse(`${key}T00:00:00+05:30`);

/** "22 Dec 2026", as the shop app saves its delivery dates. */
export function dayLabel(key: string): string {
  const [y, m, d] = key.split("-");
  return m ? `${d} ${MONTHS[Number(m) - 1]} ${y}` : "-";
}

/** Reads "22 Dec 2026", "22/12/2026" and "2026-12-22". Empty when there is no readable date. */
export function parseDay(text: string | undefined): string {
  const s = String(text || "").trim();
  const pad = (v: string) => v.padStart(2, "0");
  let m = s.match(/^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -,]+(\d{4})/);
  if (m) {
    const month = MONTHS.findIndex((x) => x.toLowerCase() === m![2].toLowerCase());
    return month < 0 ? "" : `${m[3]}-${pad(String(month + 1))}-${pad(m[1])}`;
  }
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? `${m[1]}-${pad(m[2])}-${pad(m[3])}` : "";
}

export function dateTime(ms: number | undefined): string {
  if (!ms) return "-";
  return new Date(ms).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export function parseAmount(value: unknown): number {
  const n = Number(String(value ?? "").replace(/[^0-9.-]+/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/** False while the bill is still "PENDING". */
export const hasAmount = (value: unknown) => /\d/.test(String(value ?? ""));

export const money = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const moneyOrPending = (value: unknown) => (hasAmount(value) ? money(parseAmount(value)) : "Pending");

export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function downloadCsv(fileName: string, headers: string[], rows: (string | number)[][]) {
  // A leading = + - @ would run as a formula when the file is opened in Excel
  const cell = (v: string | number) => {
    const s = typeof v === "string" && /^[=+\-@]/.test(v) ? `'${v}` : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const text = [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${fileName}_${todayKey()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
