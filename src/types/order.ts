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

  // Restaurant orders
  category?: string;
  qty?: number;
  unit?: string;
  pricePerKg?: number;
}

export interface Order {
  id: string;
  /** Full path of the document. Order numbers can repeat between shops, so writes go by this. */
  path: string;
  /** The buyer: the document the order is stored under. */
  uid: string;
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
  total_tray?: string;
  price_per_tray?: string;
  goat_count?: number;

  // Equipment Specific
  orderId?: string;
  totalAmount?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentSettled?: boolean;
  items?: OrderItem[];

  // How the bill was settled
  settledVia?: string;
  paymentSettledAt?: number;
  cashAmount?: number;
  cashByDriverId?: string;
  cashByDriverName?: string;

  // Set when an order that was already paid is cancelled
  refundStatus?: "PENDING" | "DONE";
  refundAmount?: number;
  refundKind?: "MONEY" | "CREDIT";
  refundReference?: string;
  refundedAt?: number;
  refundedByName?: string;

  // Operational
  orderPlaced?: boolean;
  assignedBy?: string;
  assignedByName?: string;
  assignedAt?: number;
  rejectionReason?: string;
  cancelledBy?: string;
  cancelledAt?: number;
  deliveryPartnerId?: string;
  deliveryPartnerName?: string;
  deliveryPartnerPhone?: string;
  /** The driver app's trip that carries this order: its live place is liveLocation/{driverTripId}. */
  driverTripId?: string;
  /** The owner's driver and vehicle the team chose. Only this driver sees the order. Empty on older orders. */
  assignedDriverId?: string;
  assignedDriverName?: string;
  assignedDriverPhone?: string;
  assignedVehicleId?: string;
  assignedVehicleNo?: string;
  /** Written by the driver app at trip start: who drives it (the order is assigned to the owner). */
  driverName?: string;
  driverPhone?: string;
  vehicleNo?: string;
  deliveryFailReason?: string;
  /** Written by the driver app when a delivery did not happen. */
  deliveryIssue?: string;
  updatedByName?: string;

  // Territory when an admin first handled the order; it does not follow later zone changes
  stateId?: string;
  districtId?: string;
  zoneId?: string;

  // Restaurant orders
  isRestaurant?: boolean;
  deliveryDate?: string;
  deliveryAddress?: string;
  deliveryTimeSlot?: string;
  etaMinutes?: number;
  totalKg?: number;
  subtotal?: number;
  gstAmount?: number;
  gstPercent?: number;
}
