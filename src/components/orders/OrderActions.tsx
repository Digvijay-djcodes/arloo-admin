interface Props {
  status: string;
  onAssignPartner?: () => void;
  onConfirmOrder?: () => void;
  onRejectOrder?: () => void;
  onMarkOutForDelivery?: () => void;
  onMarkDelivered?: () => void;
}

export default function OrderActions({
  status,
  onAssignPartner,
  onConfirmOrder,
  onRejectOrder,
  onMarkOutForDelivery,
  onMarkDelivered,
}: Props) {
  const normalizedStatus = String(status || "PLACED").toUpperCase().replace(/\s+/g, '_');

  switch (normalizedStatus) {
    case "PLACED":
      return (
        <div className="flex flex-col sm:flex-row gap-3">
          <button onClick={onConfirmOrder} className="flex-1 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-black h-12 rounded-xl shadow-md transition-all duration-300 ease-out text-[14px] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] flex items-center justify-center">
            Confirm Order
          </button>
          <button onClick={onRejectOrder} className="flex-1 bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-black h-12 rounded-xl shadow-md transition-all duration-300 ease-out text-[14px] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] flex items-center justify-center">
            Reject Order
          </button>
        </div>
      );

    case "CONFIRMED":
    case "PACKING": // Admin takes over from restaurant at packing
      return (
        <button onClick={onAssignPartner} className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-black h-12 rounded-xl shadow-md transition-all duration-300 ease-out text-[14px] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] flex items-center justify-center">
          Assign Delivery Partner
        </button>
      );

    case "ASSIGNED":
      return (
        <button onClick={onMarkOutForDelivery} className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-black h-12 rounded-xl shadow-md transition-all duration-300 ease-out text-[14px] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] flex items-center justify-center">
          Mark Out For Delivery
        </button>
      );

    case "OUT_FOR_DELIVERY":
    case "DISPATCH": // Restaurant equivalent to out for delivery
      return (
        <button onClick={onMarkDelivered} className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-black h-12 rounded-xl shadow-md transition-all duration-300 ease-out text-[14px] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] flex items-center justify-center">
          Mark Delivered
        </button>
      );

    case "SUPPLIER_ACCEPTED":
    case "PREPARING":
      return (
        <div className="flex items-center justify-center text-[12px] font-black uppercase tracking-widest text-amber-500 bg-amber-50 border border-amber-100 h-12 rounded-xl shadow-inner cursor-default px-4 text-center leading-snug">
          Waiting for Restaurant to Finish Preparing
        </div>
      );

    default:
      return (
        <div className="flex items-center justify-center text-[12px] font-black uppercase tracking-widest text-slate-400 bg-slate-50 border border-slate-100 h-12 rounded-xl shadow-inner cursor-default">
          No Actions Available
        </div>
      );
  }
}