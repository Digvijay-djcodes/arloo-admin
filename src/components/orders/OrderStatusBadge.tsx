interface Props {
  status: string;
}

interface StatusConfig {
  label: string;
  dot: string;
  text: string;
  bg: string;
  border: string;
}

const statusConfig: Record<string, StatusConfig> = {
  PLACED: {
    label: "Placed",
    dot: "bg-amber-500",
    text: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
  },
  CONFIRMED: {
    label: "Confirmed",
    dot: "bg-blue-500",
    text: "text-blue-700",
    bg: "bg-blue-50",
    border: "border-blue-200",
  },
  CANCELLED: {
    label: "Cancelled",
    dot: "bg-rose-500",
    text: "text-rose-700",
    bg: "bg-rose-50",
    border: "border-rose-200",
  },
  ASSIGNED: {
    label: "Assigned",
    dot: "bg-indigo-500",
    text: "text-indigo-700",
    bg: "bg-indigo-50",
    border: "border-indigo-200",
  },
  OUT_FOR_DELIVERY: {
    label: "Out For Delivery",
    dot: "bg-orange-500",
    text: "text-orange-700",
    bg: "bg-orange-50",
    border: "border-orange-200",
  },
  DELIVERED: {
    label: "Delivered",
    dot: "bg-emerald-500",
    text: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
  },
};

const defaultConfig: StatusConfig = {
  label: "",
  dot: "bg-slate-400",
  text: "text-slate-700",
  bg: "bg-slate-50",
  border: "border-slate-200",
};

export default function OrderStatusBadge({ status }: Props) {
  const config = statusConfig[status] ?? { ...defaultConfig, label: status };

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[10px] font-black uppercase tracking-widest shadow-sm transition-all duration-300 hover:scale-105 hover:shadow-md cursor-default ${config.bg} ${config.text} ${config.border}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}