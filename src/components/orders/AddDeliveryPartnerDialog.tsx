import { useState } from "react";
import { UserPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { addDeliveryPartner, type DeliveryPartner } from "@/services/delivery.service";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (partner: DeliveryPartner) => void;
  existingPartners: DeliveryPartner[];
}

export default function AddDeliveryPartnerDialog({
  open,
  onOpenChange,
  onSave,
  existingPartners,
}: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSave = async () => {
    const validationErrors: string[] = [];

    if (!name.trim()) validationErrors.push("Partner name is required");
    if (!/^\d{10}$/.test(phone)) validationErrors.push("Mobile number must be exactly 10 digits");

    const exists = existingPartners.some((partner) => partner.phone === phone);
    if (exists) validationErrors.push("Partner with this mobile number already exists");

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    
    // Push to Firebase
    const newPartner = await addDeliveryPartner(name.trim(), phone.trim());
    
    setIsSubmitting(false);

    if (newPartner) {
      onSave(newPartner);
      setName("");
      setPhone("");
      onOpenChange(false);
      toast.success("Delivery partner added to database!");
    } else {
      toast.error("Failed to add partner to database.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={!isSubmitting ? onOpenChange : undefined}>
      <DialogContent className="max-w-md bg-white border border-slate-200/80 shadow-2xl rounded-[24px] p-6 sm:p-8 font-sans transition-all duration-300 animate-in zoom-in-95">
        
        <DialogHeader className="mb-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-500 border border-orange-100 shadow-sm">
              <UserPlus size={20} strokeWidth={2.5} />
            </div>
            <div>
              <DialogTitle className="text-xl font-black tracking-tight text-slate-900">
                Add Delivery Partner
              </DialogTitle>
              <p className="text-[13px] font-bold text-slate-400 mt-0.5">
                Create a new profile for order dispatching.
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <div className="group flex flex-col gap-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 transition-colors group-focus-within:text-orange-500">
              Partner Name
            </label>
            <input
              type="text"
              disabled={isSubmitting}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors([]);
              }}
              placeholder="Enter partner name"
              className="w-full h-12 rounded-xl border border-slate-200 px-4 text-[14px] font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all duration-300 shadow-sm hover:shadow-md disabled:opacity-50"
            />
          </div>

          <div className="group flex flex-col gap-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 transition-colors group-focus-within:text-orange-500">
              Mobile Number
            </label>
            <input
              type="tel"
              maxLength={10}
              disabled={isSubmitting}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value.replace(/\D/g, ""));
                setErrors([]);
              }}
              placeholder="Enter 10 digit mobile number"
              className="w-full h-12 rounded-xl border border-slate-200 px-4 text-[14px] font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all duration-300 shadow-sm hover:shadow-md disabled:opacity-50"
            />
          </div>

          {errors.length > 0 && (
            <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-4 space-y-1.5 shadow-sm animate-in slide-in-from-top-2 duration-300">
              {errors.map((error, index) => (
                <p key={index} className="text-[12px] font-black tracking-tight text-rose-600 flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
                  {error}
                </p>
              ))}
            </div>
          )}

          <div className="pt-2 flex gap-3">
            <button
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
              className="flex-1 border border-slate-200 text-slate-600 font-black h-12 rounded-xl transition-all duration-300 ease-out hover:bg-slate-50 hover:shadow-md active:scale-[0.97] text-[14px] shadow-sm disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              disabled={isSubmitting}
              onClick={handleSave}
              className="flex-1 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-orange-300 disabled:to-orange-400 text-white font-black h-12 rounded-xl shadow-md transition-all duration-300 ease-out text-[14px] hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] disabled:hover:translate-y-0 flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Saving...
                </>
              ) : (
                "Create Partner"
              )}
            </button>
          </div>

        </div>
      </DialogContent>
    </Dialog>
  );
}