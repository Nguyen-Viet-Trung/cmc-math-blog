"use client";

import { ArrowUpDown, Compass, Sparkles } from "lucide-react";
import type { ReplySortMode } from "@/lib/collaborative-rules";
import { cn } from "@/lib/utils";

interface ReplySortBarProps {
  sortMode: ReplySortMode;
  onChangeSortMode: (mode: ReplySortMode) => void;
  approaches: Array<{ label: string; count: number }>;
  selectedApproach: string | null;
  onSelectApproach: (approach: string | null) => void;
}

const SORT_OPTIONS: Array<{
  id: ReplySortMode;
  label: string;
}> = [
  { id: "default", label: "Mặc định" },
  { id: "best_explanation", label: "Dễ hiểu nhất" },
  { id: "compare_approaches", label: "So sánh các hướng giải" },
];

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1";

export function ReplySortBar({
  sortMode,
  onChangeSortMode,
  approaches,
  selectedApproach,
  onSelectApproach,
}: ReplySortBarProps) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <ArrowUpDown className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Sắp xếp lời giải:
        </span>
        <div
          role="group"
          aria-label="Chế độ sắp xếp lời giải"
          className="flex flex-wrap items-center gap-1.5"
        >
          {SORT_OPTIONS.map((opt) => {
            const active = sortMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeSortMode(opt.id)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                  FOCUS_RING,
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                {opt.id === "best_explanation" && (
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                )}
                {opt.id === "compare_approaches" && (
                  <Compass className="h-3 w-3" aria-hidden="true" />
                )}
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {approaches.length > 0 && (
        <div
          role="group"
          aria-label="Lọc theo hướng tiếp cận"
          className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2"
        >
          <span className="text-[11px] font-medium text-muted-foreground">
            Hướng giải:
          </span>
          <button
            type="button"
            aria-pressed={selectedApproach === null}
            onClick={() => onSelectApproach(null)}
            className={cn(
              "rounded border px-2 py-0.5 text-[11px] font-medium transition-colors",
              FOCUS_RING,
              selectedApproach === null
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            Tất cả
          </button>
          {approaches.map((item) => {
            const active = selectedApproach === item.label;
            return (
              <button
                key={item.label}
                type="button"
                aria-pressed={active}
                title={item.label}
                onClick={() =>
                  onSelectApproach(active ? null : item.label)
                }
                className={cn(
                  "max-w-full truncate rounded border px-2 py-0.5 text-[11px] font-medium tabular-nums transition-colors",
                  FOCUS_RING,
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label} ({item.count})
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
