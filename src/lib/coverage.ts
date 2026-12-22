import type { AdminRecord } from "@/services/admins.service";
import { adminScope, type Directory } from "@/services/territory.service";
import type { Territory } from "@/types/territory";

export interface CoverageGap { key: string; kind: "District" | "Zone"; name: string; under: string; shops: number; handledBy: string }

/** Districts and zones with shops but no admin of their own, and who has to handle them until then. */
export function coverageGaps(dir: Directory, admins: AdminRecord[], shops: { territory: Territory }[]): CoverageGap[] {
  const active = admins.filter((a) => a.isActive).map((a) => adminScope(dir, a)).filter((s) => s.assigned);
  const zoneAdmin = new Set(active.filter((s) => s.role === "ZONE_ADMIN").map((s) => s.zoneId));
  const districtAdmin = new Set(active.filter((s) => s.role === "DISTRICT_ADMIN").flatMap((s) => s.districtIds));
  const regional = new Set(active.filter((s) => s.role === "REGIONAL_ADMIN").flatMap((s) => s.districtIds));
  const stateAdmin = new Set(active.filter((s) => s.role === "STATE_ADMIN").map((s) => s.stateId));
  const above = (districtId: string, stateId: string) =>
    regional.has(districtId) ? "Regional Admin" : stateAdmin.has(stateId) ? "State Admin" : "Super Admin";

  const inDistrict = new Map<string, number>(), inZone = new Map<string, number>();
  for (const { territory: t } of shops) {
    if (t.districtId) inDistrict.set(t.districtId, (inDistrict.get(t.districtId) || 0) + 1);
    if (t.zoneId) inZone.set(t.zoneId, (inZone.get(t.zoneId) || 0) + 1);
  }
  const gaps: CoverageGap[] = [];
  for (const [id, count] of inDistrict) {
    const d = dir.district.get(id);
    if (d && !districtAdmin.has(id)) {
      gaps.push({ key: `d${id}`, kind: "District", name: d.name, under: d.stateName, shops: count, handledBy: above(id, d.stateId) });
    }
  }
  for (const [id, count] of inZone) {
    const z = dir.zone.get(id);
    if (z && !zoneAdmin.has(id)) {
      gaps.push({
        key: `z${id}`, kind: "Zone", name: z.name, under: z.districtName, shops: count,
        handledBy: districtAdmin.has(z.districtId) ? "District Admin" : above(z.districtId, z.stateId),
      });
    }
  }
  return gaps.sort((a, b) => a.kind.localeCompare(b.kind) || b.shops - a.shops);
}
