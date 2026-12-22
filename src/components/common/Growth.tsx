import { TrendingDown, TrendingUp } from "lucide-react";
import { Pill } from "@/components/common/ui";
import { percentChange } from "@/lib/format";

/** Change against the period before. "New" when there was nothing to compare with. */
export default function Growth({ now, before }: { now: number; before: number }) {
  const change = percentChange(now, before);
  if (change === null) return now > 0 ? <Pill tone="blue">New</Pill> : null;
  if (change === 0) return <Pill>0%</Pill>;
  const Icon = change > 0 ? TrendingUp : TrendingDown;
  return <Pill tone={change > 0 ? "green" : "rose"}><Icon className="h-3 w-3" />{change > 0 ? "+" : ""}{change}%</Pill>;
}
