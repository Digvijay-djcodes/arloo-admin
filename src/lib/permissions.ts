import type { AdminRole } from "@/services/admins.service";

/** From the top of the hierarchy to the bottom. */
export const ROLES: AdminRole[] = ["SUPER_ADMIN", "STATE_ADMIN", "REGIONAL_ADMIN", "DISTRICT_ADMIN", "ZONE_ADMIN"];

export const ROLE_LABEL: Record<AdminRole, string> = {
  SUPER_ADMIN: "Super Admin",
  STATE_ADMIN: "State Admin",
  REGIONAL_ADMIN: "Regional Admin",
  DISTRICT_ADMIN: "District Admin",
  ZONE_ADMIN: "Zone Admin",
};

const DISTRICT_AND_UP: AdminRole[] = ROLES.slice(0, 4);
const STATE_AND_UP: AdminRole[] = ROLES.slice(0, 2);

export const PERMISSIONS = {
  editRates: DISTRICT_AND_UP,
  manageZones: DISTRICT_AND_UP,
  /** Move a pincode from one district to another, which changes the shop's rate. */
  movePincodeAcrossDistricts: STATE_AND_UP,
  reviewKyc: DISTRICT_AND_UP,
  /** Add, change, switch off or reset the login of a delivery partner. A Zone Admin only gives orders a driver. */
  managePartners: DISTRICT_AND_UP,
  manageAdmins: DISTRICT_AND_UP,
  settleRefunds: DISTRICT_AND_UP,
  viewActivity: DISTRICT_AND_UP,
  manageTerritoryData: ["SUPER_ADMIN"] as AdminRole[],
} satisfies Record<string, AdminRole[]>;

export function can(role: AdminRole | undefined, permission: keyof typeof PERMISSIONS): boolean {
  return Boolean(role) && PERMISSIONS[permission].includes(role!);
}

/** The roles an admin may create, change, suspend and reset: only those below their own. */
export function rolesBelow(role: AdminRole | undefined): AdminRole[] {
  return role ? ROLES.slice(ROLES.indexOf(role) + 1) : [];
}
