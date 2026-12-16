import { Star } from "lucide-react";

import { cn, compactNumber } from "@/lib/utils";

export function Rating({
  value,
  count,
  className
}: {
  value: number;
  count?: number;
  className?: string;
}) {
  const displayValue = Number(value).toFixed(1);
  const label = `${displayValue} out of 5 stars`;
  const accessibleName =
    typeof count === "number"
      ? `${label}, ${count.toLocaleString("en-US")} ${count === 1 ? "rating" : "ratings"}`
      : label;

  return (
    <div className={cn("flex items-center gap-1 text-sm", className)} role="img" aria-label={accessibleName}>
      <div className="flex items-center" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, index) => (
          <Star
            key={index}
            className={cn(
              "h-4 w-4",
              index + 1 <= Math.round(value) ? "fill-amber-400 text-amber-400" : "fill-slate-200 text-slate-200"
            )}
          />
        ))}
      </div>
      <span className="font-semibold text-slate-700 dark:text-slate-200">
        {displayValue}
      </span>
      {typeof count === "number" && <span className="text-amazon-teal">({compactNumber(count)})</span>}
    </div>
  );
}
