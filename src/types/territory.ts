export interface StateItem {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  createdAt?: number;
}

export interface DistrictItem {
  id: string;
  name: string;
  stateId: string;
  stateName: string;
  isActive: boolean;
  createdAt?: number;
}

export interface ZoneItem {
  id: string;
  name: string;
  districtId: string;
  districtName: string;
  stateId: string;
  stateName: string;
  isActive: boolean;
  createdAt?: number;
}