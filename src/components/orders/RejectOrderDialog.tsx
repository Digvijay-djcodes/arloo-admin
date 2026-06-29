import { useState, useRef, useEffect } from "react";
import { XCircle, AlertTriangle, ChevronDown } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReject: (reason: string) => void;
}

const reasons = [
  "Out Of Stock",
  "Delivery Not Available",
  "Duplicate Order",
  "Payment Issue",
  "Other",
];

export default function RejectOrderDialog({
  open,
  onOpenChange,
  onReject,
}: Props) {
  const [reason, setReason] = useState("");
  const [otherReason, setOtherReason] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const handleReject = () => {
    if (!reason) return;

    if (reason === "Other" && !otherReason.trim()) {
      return;
    }

    onReject(reason === "Other" ? otherReason : reason);
    onOpenChange(false);
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] bg-white border border-slate-200/80 shadow-2xl rounded-[24px] p-6 sm:p-8 font-sans transition-all duration-300 animate-in zoom-in-95">
        <DialogHeader className="mb-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 shadow-sm">
              <XCircle size={20} strokeWidth={2.5} />
            </div>
            <div>
              <DialogTitle className="text-xl font-black tracking-tight text-slate-900">
                Reject Order
              </DialogTitle>
              <p className="text-[13px] font-bold text-slate-400 mt-0.5">
                Provide a reason for order cancellation.
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-4 shadow-sm">
            <AlertTriangle className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" strokeWidth={2.5} />
            <div>
              <p className="text-[14px] font-black text-amber-950">Destructive Action</p>
              <p className="text-[12px] font-bold text-amber-700 mt-1 leading-snug">
                This process will permanently cancel this order.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 relative" ref={dropdownRef}>
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Rejection Reason
            </label>
            
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="w-full h-12 border border-slate-200 rounded-xl px-4 text-[14px] font-bold text-slate-800 bg-slate-50/60 transition-all duration-300 ease-out hover:bg-slate-50 hover:shadow-sm active:scale-[0.98] flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 shadow-sm text-left"
            >
              <span className={reason ? "text-slate-800 font-black" : "text-slate-400 font-bold"}>
                {reason || "Select official reason category"}
              </span>
              <ChevronDown size={18} strokeWidth={2.5} className={`text-slate-400 transition-transform duration-200 ${isDropdownOpen ? "rotate-180" : ""}`} />
            </button>

            {isDropdownOpen && (
              <div className="absolute top-[72px] left-0 w-full bg-white border border-slate-200/80 shadow-2xl rounded-xl overflow-hidden z-50 py-1.5 animate-in fade-in zoom-in-95">
                {reasons.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setReason(item);
                      setIsDropdownOpen(false);
                    }}
                    className={`w-full h-11 px-4 text-left text-[13px] font-bold transition-all duration-200 ease-out active:scale-[0.98] flex items-center ${
                      reason === item 
                        ? "bg-rose-50 text-rose-700 font-black translate-x-1" 
                        : "text-slate-700 hover:bg-slate-50 hover:translate-x-1"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>

          {reason === "Other" && (
            <div className="flex flex-col gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Custom Explanation
              </label>
              <textarea
                value={otherReason}
                onChange={(e) => setOtherReason(e.target.value)}
                placeholder="Elaborate details for manual cancellation..."
                className="w-full border border-slate-200 rounded-xl p-4 text-[14px] font-bold text-slate-800 placeholder-slate-400 min-h-[120px] focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all duration-300 hover:shadow-sm shadow-sm resize-none"
              />
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3">
            <button
              onClick={() => onOpenChange(false)}
              className="flex-1 border border-slate-200 text-slate-600 font-black h-12 rounded-xl transition-all duration-300 ease-out hover:bg-slate-50 hover:shadow-md active:scale-[0.97] text-[14px] shadow-sm flex items-center justify-center"
            >
              Cancel
            </button>
            <button
              onClick={handleReject}
              disabled={!reason || (reason === "Other" && !otherReason.trim())}
              className="flex-1 bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 disabled:from-slate-100 disabled:to-slate-100 disabled:text-slate-400 text-white font-black h-12 rounded-xl shadow-md disabled:shadow-none transition-all duration-300 ease-out text-[14px] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] disabled:hover:translate-y-0 disabled:cursor-not-allowed flex items-center justify-center"
            >
              Reject Order
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}