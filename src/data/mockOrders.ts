import type { Order } from "@/types/order";

export const mockOrders: (Partial<Order> & { assignedPartner?: string; assignedPartnerPhone?: string })[] = [
  {
    orderNo: "ORD485372",
    status: "PLACED",

    ownerName: "Rajesh Kumar",
    ownerPhone: "9876543210",

    shopName: "Fresh Poultry Mart",
    shopAddress: "Main Road, Ranchi",

    userId: "USR1001",
    firebaseUid: "uid_1001",

    chicken_type: "Broiler Chicken",

    price_per_kg: "130",

    total_weight: "30",
    split_weight: "",

    total_cost: "3900",

    delivery_date: "09 Jun 2026",
    delivery_time: "6:00 PM",

    payment_method: "COD",

    order_type: "WEIGHT",

    cage_count: 0,
    cage_range: "",
    birds_per_cage: 0,
    total_birds: 21,

    points_gained: 30,

    orderPlaced: true,

    createdAt: Date.now(),
    updatedAt: Date.now(),

    assignedPartner: "",
assignedPartnerPhone: "",
assignedBy: "",
assignedAt: 0,
  },

  {
    orderNo: "ORD485373",
    status: "CONFIRMED",

    ownerName: "Amit Singh",
    ownerPhone: "9988776655",

    shopName: "Chicken Point",
    shopAddress: "Hinoo, Ranchi",

    userId: "USR1002",
    firebaseUid: "uid_1002",

    chicken_type: "Broiler Chicken",

    price_per_kg: "130",

    total_weight: "~75",
    split_weight: "",

    total_cost: "9750",

    delivery_date: "09 Jun 2026",
    delivery_time: "7:00 PM",

    payment_method: "PAY_LATER",

    order_type: "CAGE",

    cage_count: 3,
    cage_range: "1.2 - 1.6 kg",
    birds_per_cage: 18,
    total_birds: 54,

    points_gained: 75,

    orderPlaced: true,

    createdAt: Date.now(),
    updatedAt: Date.now(),

    assignedPartner: "",
assignedPartnerPhone: "",
assignedBy: "",
assignedAt: 0,
  },
];