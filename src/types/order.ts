export type OrderStatus =
  | "PLACED"
  | "CONFIRMED"
  | "ASSIGNED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export type OrderType = "WEIGHT" | "CAGE" | "EQUIPMENT" | string;

export interface OrderItem {
  itemId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNo: string;
  status: OrderStatus;
  ownerName: string;
  ownerPhone?: string;
  shopName: string;
  shopAddress: string;
  userId?: string;
  firebaseUid?: string;

  // Normalized / Shared Fields
  total_cost: string | number;
  payment_method: string;
  order_type: OrderType;
  createdAt: number;
  updatedAt: number;
  isEquipment?: boolean;

  // Poultry Specific
  chicken_type?: string;
  egg_type?: string;
  price_per_kg?: string;
  total_weight?: string;
  split_weight?: string;
  delivery_date?: string;
  delivery_time?: string;
  cage_count?: number;
  cage_range?: string;
  birds_per_cage?: number;
  total_birds?: number;
  points_gained?: number;

  // Equipment Specific
  orderId?: string;
  totalAmount?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentSettled?: boolean;
  items?: OrderItem[];

  // Operational
  orderPlaced?: boolean;
  assignedPartner?: string;
  assignedPartnerPhone?: string;
  assignedBy?: string;
  assignedAt?: number;
  rejectionReason?: string;
  cancelledBy?: string;
  cancelledAt?: number;
  deliveryPartnerName?: string;
  deliveryPartnerPhone?: string;
  updatedByName?: string;
}