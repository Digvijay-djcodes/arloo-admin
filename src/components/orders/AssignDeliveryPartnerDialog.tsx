import { useState, useEffect, useRef } from "react";
import { UserPlus, Truck, Search, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import AddDeliveryPartnerDialog from "./AddDeliveryPartnerDialog";
import { getDeliveryPartners, type DeliveryPartner } from "@/services/delivery.service";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAssign: (partnerId: string, partnerName: string, partnerPhone: string) => void;
}

export default function AssignDeliveryPartnerDialog({
  open,
  onOpenChange,
  onAssign,
}: Props) {
  const [partners, setPartners] = useState<DeliveryPartner[]>([]);
  const [isLoadingPartners, setIsLoadingPartners] = useState(true);
  
  const [selectedPartner, setSelectedPartner] = useState("");
  const [addPartnerOpen, setAddPartnerOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const selectedPartnerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setIsLoadingPartners(true);
      getDeliveryPartners().then((data) => {
        setPartners(data);
        setIsLoadingPartners(false);
      });
    } else {
      setSearchTerm("");
      setSelectedPartner("");
    }
  }, [open]);

  const filteredPartners = partners.filter(
    (partner) =>
      partner.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      partner.phone.includes(searchTerm)
  );

  const handleAssign = () => {
    const partner = partners.find((p) => p.id === selectedPartner);
    if (!partner) return;

    onAssign(partner.id, partner.name, partner.phone);
    onOpenChange(false);
  };

  useEffect(() => {
    if (selectedPartnerRef.current) {
      selectedPartnerRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [selectedPartner]);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[520px] bg-white border border-slate-200/80 shadow-2xl rounded-[24px] p-6 sm:p-8 font-sans transition-all duration-300 animate-in zoom-in-95">
          
          <DialogHeader className="mb-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 shadow-sm">
                <Truck size={20} strokeWidth={2.5} />
              </div>
              <div>
                <DialogTitle className="text-xl font-black tracking-tight text-slate-900">
                  Assign Delivery Partner
                </DialogTitle>
                <p className="text-[13px] font-bold text-slate-400 mt-0.5">
                  Select an existing partner or create a new one.
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-6">
            <div>
              <div className="mb-3 flex items-center justify-between px-1">
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  Available Partners
                </h3>
                <span className="text-[11px] font-black uppercase tracking-widest text-indigo-600 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-lg shadow-sm">
                  {partners.filter(p => p.active).length} Active
                </span>
              </div>

              <div className="relative mb-4 group">
                <Search size={18} strokeWidth={2.5} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors duration-300 group-focus-within:text-orange-500" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name or mobile number"
                  disabled={isLoadingPartners}
                  className="w-full h-12 border border-slate-200 rounded-xl pl-12 pr-4 text-[14px] font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all duration-300 shadow-sm hover:shadow-md disabled:opacity-50"
                />
              </div>

              <div className="space-y-2 max-h-[260px] overflow-y-auto px-1 -mx-1 py-1 stylish-scrollbar">
                {isLoadingPartners ? (
                  <div className="flex flex-col items-center justify-center py-10 gap-3 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    <Loader2 size={24} className="animate-spin text-orange-500" />
                    <p className="text-[13px] font-black uppercase tracking-widest">Loading Partners...</p>
                  </div>
                ) : filteredPartners.length === 0 ? (
                  <div className="text-center py-10 text-[13px] font-black uppercase tracking-widest text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    No delivery partner found
                  </div>
                ) : (
                  filteredPartners.map((partner) => {
                    const isSelected = selectedPartner === partner.id;
                    return (
                      <div
                        key={partner.id}
                        ref={isSelected ? selectedPartnerRef : null}
                        onClick={() => setSelectedPartner(partner.id)}
                        className={`group cursor-pointer rounded-xl border p-4 transition-all duration-300 ease-out active:scale-[0.98] flex items-center justify-between hover:-translate-y-0.5 ${
                          isSelected
                            ? "border-orange-500 ring-1 ring-orange-500 bg-orange-50 shadow-md"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 shadow-sm hover:shadow-md"
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className={`text-[15px] font-black truncate transition-colors duration-300 ${isSelected ? 'text-orange-950' : 'text-slate-800 group-hover:text-orange-600'}`}>
                            {partner.name}
                          </div>
                          <div className={`text-[13px] font-bold ${isSelected ? 'text-orange-700/70' : 'text-slate-400'} flex items-center gap-1`}>
                            {partner.phone}
                          </div>
                        </div>
                        <div className={`h-5 w-5 rounded-full border-2 flex shrink-0 items-center justify-center transition-all duration-300 ${
                          isSelected ? 'border-orange-500 bg-orange-500 text-white scale-110' : 'border-slate-300 bg-white group-hover:border-orange-300'
                        }`}>
                          {isSelected && <span className="h-2 w-2 rounded-full bg-white animate-in zoom-in" />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5 flex flex-col gap-3">
              <button
                onClick={() => setAddPartnerOpen(true)}
                className="group w-full h-12 border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-600 font-black rounded-xl flex items-center justify-center gap-2 transition-all duration-300 ease-out active:scale-[0.97] text-[14px] shadow-sm hover:shadow-md hover:-translate-y-0.5"
              >
                <UserPlus size={18} strokeWidth={2.5} className="transition-transform duration-300 group-hover:scale-110" />
                Add New Delivery Partner
              </button>

              <button
                onClick={handleAssign}
                disabled={!selectedPartner}
                className="w-full h-12 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-slate-100 disabled:to-slate-100 disabled:text-slate-400 text-white font-black rounded-xl transition-all duration-300 ease-out shadow-md disabled:shadow-none disabled:cursor-not-allowed disabled:hover:translate-y-0 hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] text-[14px] flex items-center justify-center"
              >
                Assign Selected Partner
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AddDeliveryPartnerDialog
        open={addPartnerOpen}
        onOpenChange={setAddPartnerOpen}
        existingPartners={partners}
        onSave={(newPartner) => {
          setPartners((prev) => [...prev, newPartner]);
          setSelectedPartner(newPartner.id);
        }}
      />
    </>
  );
}