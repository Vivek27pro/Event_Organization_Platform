"use client";

import { useId } from "react";
import { DailyBucket } from "@/features/analytics/calculations";

interface AccessibleBarChartProps {
  data: DailyBucket[];
  title: string;
  metricLabel: string;
  color?: string; // Tailwind color class or hex
}

export function AccessibleBarChart({
  data,
  title,
  metricLabel,
  color = "bg-primary",
}: AccessibleBarChartProps) {
  const chartId = useId();
  const maxVal = Math.max(1, ...data.map((d) => d.count));
  const totalCount = data.reduce((acc, d) => acc + d.count, 0);

  if (totalCount === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border/80 p-8 text-center bg-muted/20">
        <p className="text-sm font-medium text-foreground">No data yet</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Activity for {title.toLowerCase()} will appear here once recorded.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Visual Chart */}
      <div
        className="w-full overflow-x-auto pb-2"
        role="img"
        aria-labelledby={`chart-title-${chartId}`}
        aria-describedby={`table-${chartId}`}
      >
        <div className="min-w-[420px] h-44 flex items-end gap-1.5 pt-6 px-1">
          {data.map((bucket) => {
            const heightPercent = Math.max(4, Math.round((bucket.count / maxVal) * 100));
            return (
              <div
                key={bucket.dateStr}
                className="flex-1 flex flex-col items-center justify-end h-full group relative"
              >
                {/* Tooltip on hover/focus */}
                <div className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-events-none absolute -top-8 bg-popover text-popover-foreground text-[11px] font-medium px-2 py-0.5 rounded shadow-md border border-border transition-opacity z-10 whitespace-nowrap">
                  {bucket.label}: {bucket.count} {metricLabel}
                </div>

                {/* Bar */}
                <div
                  style={{ height: `${heightPercent}%` }}
                  className={`w-full max-w-[28px] rounded-t-sm transition-all duration-300 ${color} group-hover:brightness-110 opacity-85 group-hover:opacity-100`}
                />

                {/* X-axis label */}
                <span className="text-[10px] text-muted-foreground/80 mt-1 truncate max-w-[32px] text-center select-none">
                  {bucket.label.split(" ")[1] || bucket.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Accessible Text Alternative (Collapsible Summary Table for Screen Readers & Clarity) */}
      <details className="text-xs text-muted-foreground group">
        <summary className="cursor-pointer hover:text-foreground font-medium select-none list-none flex items-center gap-1.5 py-1">
          <span className="underline underline-offset-2">View data table</span>
          <span className="text-[10px] opacity-70">({totalCount} total)</span>
        </summary>
        <div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-border">
          <table id={`table-${chartId}`} className="w-full text-left text-xs">
            <thead className="bg-muted/50 border-b border-border sticky top-0">
              <tr>
                <th className="py-1.5 px-3 font-semibold">Date</th>
                <th className="py-1.5 px-3 font-semibold text-right">{metricLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((d) => (
                <tr key={d.dateStr} className="hover:bg-muted/20">
                  <td className="py-1 px-3 text-muted-foreground">{d.label}</td>
                  <td className="py-1 px-3 text-right font-medium text-foreground">{d.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
