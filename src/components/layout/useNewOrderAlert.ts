import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useLive } from "@/context/DataContext";
import { orderLink, productName, quantity } from "@/lib/orders";

let audio: AudioContext | null = null;

/** Browsers allow sound only after the first click or key on the page. */
function unlock() {
  audio ??= new AudioContext();
  void audio.resume();
}

/** Two short notes, made here so that no other website is needed. */
function chime() {
  if (audio?.state !== "running") return;
  [880, 1175].forEach((pitch, i) => {
    const start = audio!.currentTime + i * 0.18;
    const note = audio!.createOscillator(), volume = audio!.createGain();
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
    note.connect(volume).connect(audio!.destination);
    note.start(start);
    note.stop(start + 0.42);
  });
}

/** A message and a sound for every new order of the admin's own area. */
export function useNewOrderAlert() {
  const { loading, orders } = useLive();
  const navigate = useNavigate();
  const opened = useRef(0);
  const told = useRef(new Set<string>());

  useEffect(() => {
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);

  useEffect(() => {
    if (loading) return;
    // Not for orders that were there already, or that only came into view because a zone changed
    if (!opened.current) opened.current = Date.now() - 60_000;
    const first = told.current.size === 0;
    const fresh = orders.filter((o) => o.status === "PLACED" && !told.current.has(o.path));
    fresh.forEach((o) => told.current.add(o.path));
    if (first) { told.current.add("-"); return; }

    const news = fresh.filter((o) => (o.createdAt || 0) >= opened.current);
    if (news.length === 0) return;
    news.slice(0, 3).forEach((o) => toast.success(`New order ${o.orderNo}`, {
      description: `${o.shopName}: ${quantity(o)} ${productName(o)}`, duration: 8000,
      action: { label: "Open", onClick: () => navigate(orderLink(o)) },
    }));
    if (news.length > 3) toast.success(`${news.length - 3} more new orders`);
    chime();
  }, [loading, orders, navigate]);
}
