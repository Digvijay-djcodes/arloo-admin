import { useState } from "react";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { toast } from "sonner";
import { Btn, Field, inputClass, Page, Panel, Pill } from "@/components/common/ui";
import { useAuth } from "@/context/AuthContext";
import { useLive } from "@/context/DataContext";
import { dayKey, dayLabel } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/permissions";

const ERRORS: Record<string, string> = {
  "auth/invalid-credential": "The present password is not right.",
  "auth/wrong-password": "The present password is not right.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
  "auth/weak-password": "This password is too easy. Use at least 8 characters.",
  "auth/network-request-failed": "No connection. Check the internet and try again.",
};

export default function Profile() {
  const { user, adminData } = useAuth();
  const { scope } = useLive();
  if (!adminData) return null;
  const facts: [string, React.ReactNode][] = [
    ["Name", adminData.employeeName], ["Employee ID", adminData.employeeId], ["Email", adminData.email || user?.email], ["Phone", adminData.phone],
    ["Role", <Pill key="role" tone="orange">{ROLE_LABEL[adminData.role]}</Pill>], ["Area", scope?.label || "No area assigned"],
    ["Admin since", adminData.createdAt ? dayLabel(dayKey(adminData.createdAt)) : ""],
  ];
  return (
    <Page title="My Profile" subtitle="To change your name, area or role, ask the admin above you.">
      <div className="grid items-start gap-5 xl:grid-cols-3">
        <Panel title="Account" className="xl:col-span-2">
          <dl className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0"><dt className="text-xs font-semibold text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-bold text-slate-900">{value || "-"}</dd></div>
            ))}
          </dl>
        </Panel>
        <PasswordForm />
      </div>
    </Page>
  );
}

function PasswordForm() {
  const { user } = useAuth();
  const [old, setOld] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    if (next.length < 8) return setError("Use at least 8 characters.");
    if (next !== again) return setError("The two new passwords are not the same.");
    if (next === old) return setError("Choose a password that is different from the present one.");
    setBusy(true);
    setError("");
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, old));
      await updatePassword(user, next);
      setOld(""); setNext(""); setAgain("");
      toast.success("Password changed.");
    } catch (err) {
      setError(ERRORS[(err as { code?: string }).code || ""] || "The password could not be changed. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title="Change password">
      <form onSubmit={save} className="space-y-4 p-5">
        <input type="text" autoComplete="username" value={user?.email || ""} readOnly hidden />
        <Field label="Present password"><input type="password" autoComplete="current-password" value={old} onChange={(e) => setOld(e.target.value)} className={inputClass} /></Field>
        <Field label="New password"><input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={inputClass} /></Field>
        <Field label="New password again"><input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={inputClass} /></Field>
        {error && <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>}
        <Btn type="submit" variant="primary" className="w-full" busy={busy} disabled={!old || !next || !again}>Change password</Btn>
      </form>
    </Panel>
  );
}
