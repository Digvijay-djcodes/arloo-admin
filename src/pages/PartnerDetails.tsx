import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ClipboardCheck, Eye, KeyRound, MapPin, Package, Pencil, Phone, Truck, UserCheck } from "lucide-react";
import DataTable from "@/components/common/DataTable";
import OrderList from "@/components/common/OrderList";
import { Btn, Empty, Field, Modal, Page, Panel, Pill, Select, Spinner, StatCard, TwoLine } from "@/components/common/ui";
import { run } from "@/components/common/run";
import { ReviewPill } from "@/components/fleet/FleetReview";
import { ConfirmDialog } from "@/components/orders/OrderDialogs";
import PartnerForm from "@/components/orders/PartnerForm";
import { useLive, useMyZones } from "@/context/DataContext";
import { vehicleReady } from "@/lib/fleet";
import { dateTime } from "@/lib/format";
import { isOpen } from "@/lib/orders";
import { can } from "@/lib/permissions";
import { logActivity } from "@/services/activity.service";
import {
  moveVehicle, resetDriverLogin, subscribeToLogin, subscribeToProblems, type DriverLogin, type Problem, type Vehicle,
} from "@/services/drivers.service";
import { territoryLabel } from "@/services/territory.service";

function LoginPanel({ id, name }: { id: string; name: string }) {
  const { actor, partners, scope } = useLive();
  const [login, setLogin] = useState<DriverLogin | null | undefined>(undefined);
  const [show, setShow] = useState(false);
  const [asking, setAsking] = useState(false);
  useEffect(() => subscribeToLogin(id, setLogin, () => setLogin(null)), [id]);

  return (
    <Panel title="Driver app login" actions={login && can(scope?.role, "managePartners") && <Btn size="sm" icon={KeyRound} busy={login.resetting} onClick={() => setAsking(true)}>New password</Btn>}>
      <div className="p-5 text-sm font-medium text-slate-600">
        {login === undefined ? "Loading..." : !login ? "No login yet. The server makes one a little after the partner is added." : (
          <dl className="grid grid-cols-2 gap-4">
            <div><dt className="text-xs font-semibold text-slate-500">Login ID</dt><dd className="mt-0.5 font-bold text-slate-900">{login.loginId}</dd></div>
            <div>
              <dt className="text-xs font-semibold text-slate-500">First password</dt>
              <dd className="mt-0.5 font-bold text-slate-900">
                {!login.firstPassword ? "Changed by the owner" : show ? <span className="font-mono">{login.firstPassword}</span>
                  : <button type="button" onClick={() => setShow(true)} className="inline-flex items-center gap-1.5 text-orange-600 hover:underline"><Eye className="h-4 w-4" />Show</button>}
              </dd>
            </div>
          </dl>
        )}
      </div>
      {asking && <ConfirmDialog title="Make a new password?" confirm="New password" onClose={() => setAsking(false)}
        text={<><b>{name}</b> is logged out of the driver app and needs the new password from you.</>}
        onConfirm={() => run(async () => {
          await resetDriverLogin(id);
          setShow(false);
          logActivity(actor, "PARTNER", `Asked for a new driver app password for ${name}`, partners.find((p) => p.id === id));
        }, "The new password shows here in a moment.")} />}
    </Panel>
  );
}

function MoveDialog({ vehicle, onClose }: { vehicle: Vehicle; onClose: () => void }) {
  const { actor } = useLive();
  const zones = useMyZones();
  const [id, setId] = useState(vehicle.zoneId);
  const [busy, setBusy] = useState(false);
  const zone = zones.find((z) => z.id === id);
  const save = async () => {
    setBusy(true);
    const ok = await run(async () => {
      await moveVehicle(vehicle, zone!);
      logActivity(actor, "PARTNER", `Moved vehicle ${vehicle.vehicleNo} to ${zone!.name}`, { stateId: zone!.stateId, districtId: zone!.districtId, zoneId: zone!.id });
    }, "Vehicle moved.");
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <Modal title="Vehicle's Zone" subtitle={vehicle.vehicleNo} onClose={onClose} busy={busy}
      footer={<><Btn onClick={onClose} disabled={busy}>Cancel</Btn><Btn variant="primary" busy={busy} disabled={!zone || id === vehicle.zoneId} onClick={save}>Save</Btn></>}>
      <Field label="Zone"><Select value={id} onChange={setId} placeholder="Choose a zone" options={zones.map((z) => ({ label: `${z.name} · ${z.districtName}`, value: z.id }))} /></Field>
    </Modal>
  );
}

/** One delivery partner: login, vehicles, drivers, orders and failed deliveries. */
export default function PartnerDetails() {
  const { id = "" } = useParams();
  const { loading, partners, drivers, vehicles, orders, directory, scope } = useLive();
  const [problems, setProblems] = useState<Problem[]>([]);
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState<Vehicle | null>(null);
  useEffect(() => subscribeToProblems(id, setProblems, () => setProblems([])), [id]);

  if (loading) return <Spinner />;
  const partner = partners.find((p) => p.id === id);
  const back = <Link to="/delivery-partners" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-orange-600"><ArrowLeft className="h-4 w-4" /> Delivery Partners</Link>;
  if (!partner) return <Page title="Delivery partner">{back}<Panel><Empty title="Partner not found" hint="It is not in your area, or it does not exist." /></Panel></Page>;

  const me = drivers.find((d) => d.id === id);
  const hired = drivers.filter((d) => d.hired && d.ownerId === id);
  const fleet = vehicles.filter((v) => v.ownerId === id);
  const nameOf = (driverId: string) => (driverId === id ? `${partner.name} (owner)` : hired.find((h) => h.id === driverId)?.name);
  const mine = orders.filter((o) => o.deliveryPartnerId === id);
  const manages = can(scope?.role, "reviewKyc");

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {back}
      <Page title={partner.name} subtitle={territoryLabel(directory, partner) || "No area"} actions={<>
        {partner.phone && <a href={`tel:${partner.phone}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 hover:border-orange-300 hover:text-orange-600"><Phone className="h-4 w-4" />{partner.phone}</a>}
        {manages && me && me.status !== "NEW" && <Link to={`/driver-kyc?search=${encodeURIComponent(partner.phone || partner.name)}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 hover:border-orange-300 hover:text-orange-600"><ClipboardCheck className="h-4 w-4" />KYC</Link>}
        {can(scope?.role, "managePartners") && <Btn variant="primary" icon={Pencil} onClick={() => setEditing(true)}>Edit</Btn>}
      </>}>
        <div className="flex flex-wrap gap-2">
          {partner.active ? <Pill tone="green">On duty</Pill> : <Pill>Off duty</Pill>}
          {me ? <ReviewPill status={me.status} /> : <Pill>Not in the driver app yet</Pill>}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard label="Open orders" value={mine.filter(isOpen).length} hint="given to this partner" icon={Package} tone="blue" />
          <StatCard label="Delivered" value={mine.filter((o) => o.status === "DELIVERED").length} hint="all time, in your area" icon={UserCheck} tone="green" />
          <StatCard label="Vehicles ready" value={`${fleet.filter((v) => vehicleReady(v, drivers)).length} of ${fleet.length}`} hint="approved, with a driver" icon={Truck} tone="orange" />
          <StatCard label="Failed" value={problems.length} hint="last 100 at most" icon={AlertTriangle} tone="rose" />
        </div>
        {manages && <LoginPanel key={id} id={id} name={partner.name} />}
        <Panel title="Vehicles" count={fleet.length}>
          <DataTable rows={fleet} rowKey={(v) => v.id} empty="No vehicles" emptyHint="The owner adds vehicles in the driver app." columns={[
            { header: "Vehicle", width: "22%", cell: (v) => <TwoLine main={v.vehicleNo} sub={v.vehicleType} /> },
            { header: "Carries", width: "12%", align: "right", cell: (v) => `${v.capacityKg.toLocaleString("en-IN")} kg` },
            { header: "Zone", width: "20%", cell: (v) => directory.zone.get(v.zoneId || partner.zoneId)?.name || "-" },
            { header: "Driver", width: "20%", cell: (v) => (v.driverId ? nameOf(v.driverId) || "-" : "No driver") },
            { header: "KYC", width: "13%", phone: "corner", cell: (v) => <ReviewPill status={v.status} /> },
            { header: "Action", width: "13%", align: "right", cell: (v) => (manages && v.status === "VERIFIED" ? <Btn size="sm" icon={MapPin} onClick={() => setMoving(v)}>Zone</Btn> : "-") },
          ]} />
        </Panel>
        <Panel title="Drivers" count={hired.length}>
          <DataTable rows={hired} rowKey={(d) => d.id} empty="No drivers" emptyHint="The owner adds drivers in the driver app." columns={[
            { header: "Driver", width: "30%", cell: (d) => <TwoLine main={d.name} sub={<a href={`tel:${d.phone}`}>{d.phone}</a>} /> },
            { header: "Vehicle", width: "20%", cell: (d) => fleet.find((v) => v.id === d.vehicleId)?.vehicleNo || "-" },
            { header: "Licence until", width: "15%", cell: (d) => d.licenceExpiry || "-" },
            { header: "Now", width: "15%", cell: (d) => (!d.active ? <Pill>Switched off</Pill> : d.status !== "VERIFIED" ? <Pill>Not ready</Pill> : d.onTrip ? <Pill tone="blue">On a trip</Pill> : <Pill tone="green">Free</Pill>) },
            { header: "KYC", width: "20%", phone: "corner", cell: (d) => <ReviewPill status={d.status} /> },
          ]} />
        </Panel>
        <Panel title="Open orders" count={mine.filter(isOpen).length}><OrderList orders={mine.filter(isOpen)} empty="No open orders" /></Panel>
        {problems.length > 0 && (
          <Panel title="Failed deliveries" count={problems.length}>
            <DataTable rows={problems} rowKey={(p) => p.id} empty="" columns={[
              { header: "Order", width: "18%", cell: (p) => p.orderNo }, { header: "Shop", width: "24%", cell: (p) => p.shopName },
              { header: "Reason", width: "22%", cell: (p) => p.reason }, { header: "Driver", width: "18%", cell: (p) => <TwoLine main={p.driverName} sub={p.vehicleNo} /> },
              { header: "When", width: "18%", cell: (p) => dateTime(p.at) },
            ]} />
          </Panel>
        )}
      </Page>
      {editing && <PartnerForm partner={partner} onClose={() => setEditing(false)} />}
      {moving && <MoveDialog vehicle={moving} onClose={() => setMoving(null)} />}
    </div>
  );
}
