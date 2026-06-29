interface Props {
  status: string;
}

const statuses = [
  "PLACED",
  "CONFIRMED",
  "ASSIGNED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export default function OrderTimeline({ status }: Props) {
  const currentIndex = statuses.indexOf(status);

  if (status === "CANCELLED") {
    return (
      <div className="flex items-center justify-center gap-8 py-4">
        <div className="flex flex-col items-center">
          <div className="h-10 w-10 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 font-black">
            ✓
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest mt-3 text-slate-500">
            PLACED
          </span>
        </div>

        <div className="h-[2px] w-20 bg-rose-200" />

        <div className="flex flex-col items-center">
          <div className="h-10 w-10 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-md shadow-rose-500/20 font-black">
            ✕
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest mt-3 text-rose-600">
            CANCELLED
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto stylish-scrollbar pb-2 hidden-scrollbar">
      <div className="flex items-center justify-between w-full min-w-[500px] px-2">
        {statuses.map((step, index) => {
          const completed = index <= currentIndex;
          const current = index === currentIndex;

          return (
            <div key={step} className="flex-1 flex flex-col items-center relative">
              
              {/* Left Connector Segment */}
              {index > 0 && (
                <div 
                  className={`absolute top-5 left-0 right-1/2 -translate-y-1/2 h-[3px] z-0 transition-all duration-300
                    ${index <= currentIndex ? "bg-emerald-500" : "bg-slate-100"}`}
                />
              )}

              {/* Right Connector Segment */}
              {index < statuses.length - 1 && (
                <div 
                  className={`absolute top-5 left-1/2 right-0 -translate-y-1/2 h-[3px] z-0 transition-all duration-300
                    ${index < currentIndex ? "bg-emerald-500" : "bg-slate-100"}`}
                />
              )}

              {/* Status Badge Pin Indicator Node */}
              <div className="relative z-10 bg-white px-3 flex flex-col items-center">
                <div
                  className={`
                    h-10 w-10 rounded-full flex items-center justify-center text-[13px] font-black transition-all duration-300
                    ${
                      completed
                        ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/20"
                        : "bg-slate-50 text-slate-400 border border-slate-200/60"
                    }
                    ${
                      current
                        ? "ring-4 ring-emerald-50 scale-110"
                        : ""
                    }
                  `}
                >
                  {completed ? "✓" : index + 1}
                </div>

                <span
                  className={`
                    mt-3 text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-colors
                    ${
                      completed
                        ? "text-slate-900"
                        : "text-slate-400"
                    }
                  `}
                >
                  {step.replaceAll("_", " ")}
                </span>
              </div>

            </div>
          );
        })}
      </div>
    </div>
  );
}