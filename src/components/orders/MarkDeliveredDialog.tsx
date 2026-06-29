import { CheckSquare } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export default function MarkDeliveredDialog({
  open,
  onOpenChange,
  onConfirm,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] bg-white border border-slate-200/80 shadow-2xl rounded-[24px] p-6 sm:p-8 font-sans transition-all duration-300 animate-in zoom-in-95">
        
        <DialogHeader className="mb-2">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 shadow-sm">
              <CheckSquare size={20} strokeWidth={2.5} />
            </div>
            <div>
              <DialogTitle className="text-xl font-black tracking-tight text-slate-900">
                Mark Delivered
              </DialogTitle>
              <p className="text-[13px] font-bold text-slate-400 mt-0.5">
                Confirm that the order has been delivered successfully.
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="pt-6 flex justify-end gap-3">
          <button
            onClick={() => onOpenChange(false)}
            className="flex-1 h-12 border border-slate-200 text-slate-600 font-black rounded-xl transition-all duration-300 ease-out hover:bg-slate-50 hover:shadow-md active:scale-[0.97] text-[14px] shadow-sm flex items-center justify-center"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 h-12 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-black rounded-xl shadow-md transition-all duration-300 ease-out text-[14px] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] flex items-center justify-center"
          >
            Mark Delivered
          </button>
        </div>

      </DialogContent>
    </Dialog>
  );
}