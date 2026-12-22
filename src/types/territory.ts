export interface StateItem {
  /** The shop app's state code, e.g. "24". */
  id: string;
  name: string;
  isActive: boolean;
}

export interface DistrictItem {
  /** State code + district code, e.g. "2406": also the id of the district's rate. */
  id: string;
  code: string;
  name: string;
  stateId: string;
  stateName: string;
  isActive: boolean;
  /** False when rates/{id} does not exist yet. */
  hasRate: boolean;
}

export interface ZoneItem {
  id: string;
  name: string;
  districtId: string;
  districtName: string;
  stateId: string;
  stateName: string;
  pincodes: string[];
  isActive: boolean;
  updatedAt?: number;
  updatedByName?: string;
}

export interface Territory {
  stateId: string;
  districtId: string;
  zoneId: string;
}

/** One pincode from the official India Post directory. */
export interface PincodeEntry {
  pincode: string;
  /** Names as India Post writes them. More than one: the pincode crosses a district border. */
  districts: string[];
  areas: string[];
}

export interface PincodeDirectory {
  stateId: string;
  source: string;
  sourceDate: string;
  importedAt: number;
  importedByName: string;
  /** India Post district name -> our district id, confirmed by the Super Admin. */
  districtMap: Record<string, string>;
  entries: PincodeEntry[];
}
