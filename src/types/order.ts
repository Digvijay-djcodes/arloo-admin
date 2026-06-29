

export type OrderStatus =
  | "PLACED"
  | "CONFIRMED"
  | "ASSIGNED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export type OrderType =
  | "WEIGHT"
  | "CAGE";
  
export interface Order {
  id: string;
  orderNo: string;

  status: OrderStatus;

  ownerName: string;
  ownerPhone: string;

  shopName: string;
  shopAddress: string;

  userId: string;
  firebaseUid: string;

  chicken_type: string;

  price_per_kg: string;

  total_weight: string;
  split_weight: string;

  total_cost: string;

  delivery_date: string;
  delivery_time: string;

  payment_method: string;

  order_type: OrderType;

  cage_count: number;
  cage_range: string;
  birds_per_cage: number;
  total_birds: number;

  points_gained: number;

  orderPlaced: boolean;

  assignedPartner?: string;

assignedPartnerPhone?: string;

assignedBy?: string;

assignedAt?: number;

  createdAt: number;
  updatedAt: number;

  rejectionReason?: string;

cancelledBy?: string;

cancelledAt?: number;

}
