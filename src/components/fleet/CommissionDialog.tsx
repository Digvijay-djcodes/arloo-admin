import { useEffect, useState } from "react";
import { Btn, Field, inputClass, Modal, Note } from "@/components/common/ui";
import { run } from "@/components/common/run";
import { useLive } from "@/context/DataContext";
import { logActivity } from "@/services/activity.service";
import { saveCommission, subscribeToCommission, type Commission } from "@/services/drivers.service";

const FIELDS: [keyof Commission, string][] = [["perKg", "Per kg (₹)"], ["perTray", "Per egg tray (₹)"], ["perDrop", "Per delivery (₹)"]];

/** Super Admin: what vehicle owners earn. The driver app's server uses it for each new delivery. */
export default function CommissionDialog({ onClose }: { onClose: () => void }) {
  const { actor } = useLive();
  const [now, setNow] = useState<Commission | null>(null);
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useState<Partial<Record<keyof Commission, string>>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => subscribeToCommission(setNow, () => setFailed(true)), []);

  const value = (k: keyof Commission) => form[k] ?? (now ? String(now[k]) : "");
  const next = Object.fromEntries(FIELDS.map(([k]) => [k, Number(value(k))])) as unknown as Commission;
  const ok = now && FIELDS.every(([k]) => value(k) !== "" && next[k] >= 0 && Number.isFinite(next[k]));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const saved = await run(async () => {
      await saveCommission(next, actor);
      logActivity(actor, "PARTNER", `Owner commission: ₹${next.perKg} per kg, ₹${next.perTray} per tray, ₹${next.perDrop} per delivery`);
    }, "Commission saved.");
    setBusy(false);
    if (saved) onClose();
  };
  return (
    <Modal title="Owner Commission" subtitle="One commission for all owners, in all areas" onClose={onClose} busy={busy}>
      <form onSubmit={save} className="space-y-4">
        {failed && <Note tone="rose">The present commission could not be loaded.</Note>}
        {now && FIELDS.every(([k]) => now[k] === 0) && <Note>No commission is set, so owners see no income in the driver app.</Note>}
        <div className="grid gap-4 sm:grid-cols-3">
          {FIELDS.map(([k, label]) => <Field key={k} label={label}><input type="number" min="0" step="0.01" aria-label={label} value={value(k)} disabled={!now} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={inputClass} /></Field>)}
        </div>
        <p className="text-sm font-medium text-slate-500">It counts from the next delivery. Past deliveries do not change.</p>
        <div className="flex justify-end gap-3"><Btn onClick={onClose} disabled={busy}>Cancel</Btn><Btn type="submit" variant="primary" busy={busy} disabled={!ok}>Save</Btn></div>
      </form>
    </Modal>
  );
}
