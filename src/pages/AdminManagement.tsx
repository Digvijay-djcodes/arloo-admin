import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Copy, KeyRound, Pencil, Power, ShieldAlert, ShieldCheck, UserMinus, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import DataTable, { type Column } from "@/components/common/DataTable";
import { Btn, Field, Filters, inputClass, Modal, Note, Page, Panel, Pill, SearchBox, Select, Spinner, StatCard, Tabs, TwoLine } from "@/components/common/ui";
import { errorText, run } from "@/components/common/run";
import { ALL } from "@/components/common/useOrderFilters";
import { ConfirmDialog } from "@/components/orders/OrderDialogs";
import { useLive, useMyDistricts, useMyZones } from "@/context/DataContext";
import { coverageGaps, type CoverageGap } from "@/lib/coverage";
import { ROLE_LABEL, ROLES, rolesBelow } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { logActivity } from "@/services/activity.service";
import { createAdmin, sendAdminPasswordReset, setAdminActive, subscribeToAdmins, updateAdminPost, type AdminPost, type AdminRecord, type AdminRole } from "@/services/admins.service";
import { adminScope, type AdminScope } from "@/services/territory.service";

/** Is the whole area of this admin inside mine? */
function manages(me: AdminScope, other: AdminScope): boolean {
  if (me.role === "SUPER_ADMIN") return true;
  if (!me.assigned || !rolesBelow(me.role).includes(other.role)) return false;
  if (me.role === "STATE_ADMIN") return other.stateId === me.stateId;
  return other.districtIds.length > 0 && other.districtIds.every((d) => me.districtIds.includes(d));
}

const whereOf = (s: AdminScope, a: AdminRecord) => ({
  stateId: s.stateId || a.stateId || "", districtId: s.districtIds.length === 1 ? s.districtIds[0] : "", zoneId: s.zoneId,
});

export default function AdminManagement() {
  const { directory, scope, actor, shops } = useLive();
  const [params, setParams] = useSearchParams();
  const [admins, setAdmins] = useState<AdminRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState(ALL);
  const [form, setForm] = useState<AdminRecord | "new" | null>(null);
  const [ask, setAsk] = useState<{ kind: "reset" | "power"; admin: AdminRecord } | null>(null);
  const [created, setCreated] = useState<{ name: string; employeeId: string; password: string } | null>(null);
  useEffect(() => subscribeToAdmins(setAdmins, () => setFailed(true)), []);

  const mine = useMemo(() => (admins || []).map((admin) => ({ admin, area: adminScope(directory, admin) }))
    .filter(({ area }) => scope && manages(scope, area)), [admins, directory, scope]);
  const gaps = useMemo(() => coverageGaps(directory, admins || [], shops), [directory, admins, shops]);
  if (!admins && !failed) return <Spinner label="Loading admins..." />;

  const tab = params.get("tab") === "gaps" ? "gaps" : "admins";
  const q = search.trim().toLowerCase();
  type Row = (typeof mine)[number];
  const rows = mine
    .filter(({ admin: a }) => (role === ALL || a.role === role) && (!q || `${a.employeeName} ${a.employeeId} ${a.email} ${a.phone}`.toLowerCase().includes(q)))
    .sort((a, b) => ROLES.indexOf(a.admin.role) - ROLES.indexOf(b.admin.role) || a.admin.employeeName.localeCompare(b.admin.employeeName));

  const columns: Column<Row>[] = [
    { header: "Admin", width: "21%", cell: ({ admin: a }) => <TwoLine main={a.employeeName || "-"} sub={`ID ${a.employeeId}`} /> },
    { header: "Role", width: "14%", phone: "corner", cell: ({ admin: a }) => <Pill tone="orange">{ROLE_LABEL[a.role]}</Pill> },
    { header: "Area", width: "22%", cell: ({ area }) => (area.assigned ? <span title={area.districtIds.map((d) => directory.district.get(d)?.name).join(", ")}>{area.label}</span> : <Pill tone="amber">No area</Pill>) },
    { header: "Contact", width: "19%", cell: ({ admin: a }) => <TwoLine main={a.email} sub={a.phone} /> },
    { header: "Status", width: "10%", cell: ({ admin: a }) => <Pill tone={a.isActive ? "green" : "rose"}>{a.isActive ? "Active" : "Stopped"}</Pill> },
    {
      header: "Action", width: "17%", align: "right",
      cell: ({ admin: a }) => (a.uid === actor.uid ? <span className="text-xs font-bold text-slate-400">You</span> : (
        <span className="inline-flex gap-1.5">
          <Btn size="sm" icon={Pencil} aria-label={`Change role or area of ${a.employeeName}`} title="Role and area" onClick={() => setForm(a)} />
          <Btn size="sm" icon={KeyRound} aria-label={`Reset password of ${a.employeeName}`} title="Reset password" onClick={() => setAsk({ kind: "reset", admin: a })} />
          <Btn size="sm" icon={Power} variant={a.isActive ? "softDanger" : "outline"} aria-label={`${a.isActive ? "Stop" : "Restore"} access of ${a.employeeName}`} title={a.isActive ? "Stop access" : "Restore access"} onClick={() => setAsk({ kind: "power", admin: a })} />
        </span>
      )),
    },
  ];
  const gapColumns: Column<CoverageGap>[] = [
    { header: "Area", width: "36%", cell: (g) => <TwoLine main={g.name} sub={g.under} /> },
    { header: "Type", width: "18%", phone: "corner", cell: (g) => <Pill>{g.kind}</Pill> },
    { header: "Shops", width: "16%", align: "right", cell: (g) => g.shops },
    { header: "Handled now by", width: "30%", cell: (g) => g.handledBy },
  ];

  const where = (a: AdminRecord) => whereOf(adminScope(directory, a), a);
  return (
    <Page title="Admins" subtitle="Admins below you, and the areas they look after."
      actions={<Btn variant="primary" icon={UserPlus} onClick={() => setForm("new")} disabled={!scope?.assigned}>Add admin</Btn>}>
      {failed && <Note tone="rose" title="The admins could not be loaded">Reload the page to try again.</Note>}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Admins" value={mine.length} hint="in your area" icon={Users} tone="blue" />
        <StatCard label="Active" value={mine.filter((m) => m.admin.isActive).length} hint="can log in" icon={ShieldCheck} tone="green" />
        <StatCard label="Stopped" value={mine.filter((m) => !m.admin.isActive).length} hint="cannot log in" icon={UserMinus} tone="slate" />
        <StatCard label="Areas without admin" value={gaps.length} hint="have shops" icon={ShieldAlert} tone="amber" onClick={() => setParams({ tab: "gaps" })} />
      </div>
      <Tabs value={tab} onChange={(v) => setParams(v === "gaps" ? { tab: v } : {}, { replace: true })} options={[{ value: "admins", label: "Admins" }, { value: "gaps", label: `Areas without admin (${gaps.length})` }]} />
      {tab === "gaps" ? (
        <Panel title="Areas without their own admin" count={gaps.length}><DataTable columns={gapColumns} rows={gaps} rowKey={(g) => g.key} empty="Every area with shops has its admin" /></Panel>
      ) : <>
        <Filters active={Boolean(q) || role !== ALL} onClear={() => { setSearch(""); setRole(ALL); }}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search name, ID, email or phone" />
          <Select label="Role" value={role} onChange={setRole} className="sm:w-52" options={[{ label: "All roles", value: ALL }, ...ROLES.map((r) => ({ label: ROLE_LABEL[r], value: r }))]} />
        </Filters>
        <Panel title="Admins" count={rows.length}><DataTable columns={columns} rows={rows} rowKey={(r) => r.admin.uid} empty="No admins found" resetKey={`${q}|${role}`} /></Panel>
      </>}

      {form && <AdminForm admin={form === "new" ? undefined : form} onClose={() => setForm(null)} onCreated={setCreated} />}
      {created && <NewLogin {...created} onClose={() => setCreated(null)} />}
      {ask?.kind === "reset" && <ConfirmDialog title="Reset the password?" confirm="Send link" onClose={() => setAsk(null)}
        text={<>A link to choose a new password goes to <b>{ask.admin.email}</b>. The old password works until then.</>}
        onConfirm={() => run(async () => { await sendAdminPasswordReset(ask.admin.email); logActivity(actor, "ADMIN", `Sent a password reset to ${ask.admin.employeeName}`, where(ask.admin)); }, `Link sent to ${ask.admin.email}.`)} />}
      {ask?.kind === "power" && <ConfirmDialog title={ask.admin.isActive ? "Stop this admin's access?" : "Restore this admin's access?"} danger={ask.admin.isActive}
        confirm={ask.admin.isActive ? "Stop access" : "Restore access"} onClose={() => setAsk(null)}
        text={<><b>{ask.admin.employeeName}</b> {ask.admin.isActive ? "is logged out at once and cannot log in again." : "can log in again."}</>}
        onConfirm={() => run(async () => { await setAdminActive(ask.admin.uid, !ask.admin.isActive); logActivity(actor, "ADMIN", `${ask.admin.isActive ? "Stopped" : "Restored"} the access of ${ask.admin.employeeName}`, where(ask.admin)); }, ask.admin.isActive ? "Access stopped." : "Access restored.")} />}
    </Page>
  );
}

function newPassword(): string {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return [...crypto.getRandomValues(new Uint32Array(12))].map((n) => letters[n % letters.length]).join("");
}

function AdminForm({ admin, onClose, onCreated }: { admin?: AdminRecord; onClose: () => void; onCreated: (c: { name: string; employeeId: string; password: string }) => void }) {
  const { directory, scope, actor } = useLive();
  const districts = useMyDistricts();
  const zones = useMyZones();
  const old = admin && adminScope(directory, admin);
  const roles = scope?.role === "SUPER_ADMIN" ? ROLES : rolesBelow(scope?.role);
  const states = directory.states.filter((s) => s.isActive && (scope?.role === "SUPER_ADMIN" || s.id === scope?.stateId || districts.some((d) => d.stateId === s.id)));

  const [text, setText] = useState({ employeeName: "", employeeId: "", email: "", phone: "" });
  const [role, setRole] = useState<AdminRole>(admin?.role || (roles.includes("DISTRICT_ADMIN") ? "DISTRICT_ADMIN" : "ZONE_ADMIN"));
  const [stateId, setStateId] = useState(old?.stateId || (states.length === 1 ? states[0].id : ""));
  const [chosen, setChosen] = useState<string[]>(old?.districtIds || (districts.length === 1 ? [districts[0].id] : []));
  const [zoneId, setZoneId] = useState(old?.zoneId || "");
  const [find, setFind] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const inState = districts.filter((d) => d.stateId === stateId);
  const single = role === "DISTRICT_ADMIN" || role === "ZONE_ADMIN";
  const zonesHere = zones.filter((z) => z.districtId === chosen[0]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const state = role === "SUPER_ADMIN" ? undefined : directory.state.get(stateId);
    const picked = role === "SUPER_ADMIN" || role === "STATE_ADMIN" ? [] : (single ? chosen.slice(0, 1) : chosen).map((id) => directory.district.get(id)!).filter((d) => d?.stateId === stateId);
    const zone = role === "ZONE_ADMIN" ? directory.zone.get(zoneId) : undefined;
    if (!admin) {
      if (Object.values(text).some((v) => !v.trim())) return setError("Fill in name, employee ID, email and phone.");
      if (!/^[6-9]\d{9}$/.test(text.phone.replace(/\D/g, "").slice(-10))) return setError("Enter a 10-digit mobile number.");
    }
    if (role !== "SUPER_ADMIN" && !state) return setError("Choose a state.");
    if (!["SUPER_ADMIN", "STATE_ADMIN"].includes(role) && picked.length === 0) return setError("Choose a district.");
    if (role === "ZONE_ADMIN" && (!zone || zone.districtId !== picked[0]?.id)) return setError("Choose a zone.");

    const post: AdminPost = {
      role, stateId: state?.id || "", stateName: state?.name || "",
      districtIds: picked.map((d) => d.id), districtNames: picked.map((d) => d.name), zoneId: zone?.id || "", zoneName: zone?.name || "",
    };
    const area = zone?.name || picked.map((d) => d.name).join(", ") || state?.name || "All India";
    const where = { stateId: post.stateId, districtId: picked.length === 1 ? picked[0].id : "", zoneId: post.zoneId };
    setBusy(true);
    setError("");
    try {
      if (admin) {
        await updateAdminPost(admin.uid, post);
        logActivity(actor, "ADMIN", `${admin.employeeName} is now ${ROLE_LABEL[role]} of ${area}`, where);
        toast.success("Role and area saved.");
      } else {
        const password = newPassword();
        await createAdmin({ ...text, ...post, password, createdBy: actor.name });
        logActivity(actor, "ADMIN", `Added ${text.employeeName.trim()} as ${ROLE_LABEL[role]} of ${area}`, where);
        onCreated({ name: text.employeeName.trim(), employeeId: text.employeeId.trim(), password });
      }
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const input = (key: keyof typeof text, label: string, type = "text") => (
    <Field label={label}><input type={type} value={text[key]} onChange={(e) => setText({ ...text, [key]: e.target.value })} className={inputClass} /></Field>
  );
  return (
    <Modal title={admin ? "Role and Area" : "Add Admin"} subtitle={admin?.employeeName} onClose={onClose} busy={busy}>
      <form onSubmit={save} className="space-y-4">
        {!admin && <div className="grid gap-4 sm:grid-cols-2">{input("employeeName", "Name")}{input("employeeId", "Employee ID")}{input("email", "Email", "email")}{input("phone", "Phone", "tel")}</div>}
        <Field label="Role"><Select value={role} onChange={(v) => setRole(v as AdminRole)} options={roles.map((r) => ({ label: ROLE_LABEL[r], value: r }))} /></Field>
        {role !== "SUPER_ADMIN" && states.length !== 1 && (
          <Field label="State"><Select value={stateId} onChange={(v) => { setStateId(v); setChosen([]); setZoneId(""); }} placeholder="Choose a state" options={states.map((s) => ({ label: s.name, value: s.id }))} /></Field>
        )}
        {single && stateId && districts.length !== 1 && (
          <Field label="District"><Select value={chosen[0] || ""} onChange={(v) => { setChosen([v]); setZoneId(""); }} placeholder="Choose a district" options={inState.map((d) => ({ label: d.name, value: d.id }))} /></Field>
        )}
        {role === "REGIONAL_ADMIN" && stateId && (
          <fieldset className="space-y-2">
            <legend className="px-1 text-xs font-semibold text-slate-500">Districts ({chosen.length} chosen)</legend>
            {inState.length > 8 && <SearchBox value={find} onChange={setFind} placeholder="Find a district" />}
            <div className="stylish-scrollbar grid max-h-52 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {inState.filter((d) => d.name.toLowerCase().includes(find.trim().toLowerCase())).map((d) => {
                const on = chosen.includes(d.id);
                return (
                  <button key={d.id} type="button" role="checkbox" aria-checked={on} onClick={() => setChosen(on ? chosen.filter((c) => c !== d.id) : [...chosen, d.id])}
                    className={cn("flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold", on ? "border-orange-400 bg-orange-50 text-orange-700" : "border-slate-200 text-slate-600 hover:border-orange-300")}>
                    <span className="truncate">{d.name}</span>{on && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
        {role === "ZONE_ADMIN" && chosen[0] && (zonesHere.length > 0
          ? <Field label="Zone"><Select value={zoneId} onChange={setZoneId} placeholder="Choose a zone" options={zonesHere.map((z) => ({ label: z.name, value: z.id }))} /></Field>
          : <Note>This district has no zones yet. Make one on the Zones page first.</Note>)}
        {error && <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>}
        <div className="flex justify-end gap-3 pt-2"><Btn onClick={onClose} disabled={busy}>Cancel</Btn><Btn type="submit" variant="primary" busy={busy}>{admin ? "Save" : "Add admin"}</Btn></div>
      </form>
    </Modal>
  );
}

function NewLogin({ name, employeeId, password, onClose }: { name: string; employeeId: string; password: string; onClose: () => void }) {
  const copy = () => navigator.clipboard.writeText(`Arloo Admin login\nEmployee ID: ${employeeId}\nPassword: ${password}`).then(() => toast.success("Copied."), () => toast.error("Could not copy. Write it down."));
  return (
    <Modal title="Admin added" subtitle={`Give this login to ${name}.`} onClose={onClose} footer={<><Btn icon={Copy} onClick={copy}>Copy</Btn><Btn variant="primary" onClick={onClose}>Done</Btn></>}>
      <Note title="This password is shown only now">{name} can change it on the My Profile page after the first login.</Note>
      <dl className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div><dt className="text-xs font-semibold text-slate-500">Employee ID</dt><dd className="mt-1 break-all font-black text-slate-900">{employeeId}</dd></div>
        <div><dt className="text-xs font-semibold text-slate-500">Password</dt><dd className="mt-1 break-all font-mono font-bold text-slate-900">{password}</dd></div>
      </dl>
    </Modal>
  );
}
