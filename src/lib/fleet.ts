import type { DeliveryPartner } from "@/services/delivery.service";
import type { DriverPerson, ReviewStatus, Vehicle } from "@/services/drivers.service";

/** One thing the team has to check: an owner, a driver, an owner's later licence, or a vehicle. */
export interface FleetCase {
  key: string;
  kind: "OWNER" | "DRIVER" | "LICENCE" | "VEHICLE";
  status: ReviewStatus;
  title: string;
  submittedAt: number;
  owner: DeliveryPartner;
  person?: DriverPerson;
  vehicle?: Vehicle;
}

export const CASE_LABEL: Record<FleetCase["kind"], string> = { OWNER: "Owner", DRIVER: "Driver", LICENCE: "Owner's licence", VEHICLE: "Vehicle" };

export function fleetCases(partners: DeliveryPartner[], drivers: DriverPerson[], vehicles: Vehicle[]): FleetCase[] {
  const owners = new Map(partners.map((p) => [p.id, p]));
  const list: FleetCase[] = [];
  for (const person of drivers) {
    const owner = owners.get(person.ownerId);
    if (!owner) continue;
    const base = { title: person.name || owner.name, submittedAt: person.submittedAt, owner, person };
    if (person.status !== "NEW") list.push({ ...base, key: person.id, kind: person.hired ? "DRIVER" : "OWNER", status: person.status });
    if (person.licenceStatus && person.licenceStatus !== "NEW") list.push({ ...base, key: `${person.id}/licence`, kind: "LICENCE", status: person.licenceStatus });
  }
  for (const vehicle of vehicles) {
    const owner = owners.get(vehicle.ownerId);
    if (owner && vehicle.status !== "NEW") {
      list.push({ key: `${vehicle.ownerId}/${vehicle.id}`, kind: "VEHICLE", status: vehicle.status, title: vehicle.vehicleNo, submittedAt: vehicle.submittedAt, owner, vehicle });
    }
  }
  return list;
}

/** Checked, and with a driver who is checked too: it can leave today. */
export function vehicleReady(v: Vehicle, drivers: DriverPerson[]): boolean {
  const d = v.status === "VERIFIED" && v.driverId ? drivers.find((x) => x.id === v.driverId) : undefined;
  return Boolean(d?.active) && (d!.licenceStatus || d!.status) === "VERIFIED";
}

/** "05/2027" is good until the end of that month. */
export function licenceExpired(expiry: string): boolean {
  const m = /^(\d{2})\/(\d{4})$/.exec(expiry);
  return Boolean(m) && Date.parse(`${m![2]}-${m![1]}-01T00:00:00+05:30`) < new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
}
