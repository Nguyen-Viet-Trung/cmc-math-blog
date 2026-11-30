"use client";

import { useId, useState } from "react";
import { ChevronDown, ChevronUp, Compass, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  APPROACH_LABEL_MAX_LENGTH,
  MATH_APPROACH_PRESETS,
  sanitizeApproachLabel,
} from "@/lib/collaborative-rules";
import { cn } from "@/lib/utils";

interface ApproachSelectorProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1";

export function ApproachSelector({
  value,
  onChange,
  disabled = false,
}: ApproachSelectorProps) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const sanitized = sanitizeApproachLabel(value);
  const isPresetSelected = (preset: string) =>
    sanitized.toLocaleLowerCase("vi-VN") === preset.toLocaleLowerCase("vi-VN");

  return (
    <div className="rounded-lg border border-border bg-muted/25 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-controls={panelId}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50",
            FOCUS_RING
          )}
        >
          <Compass className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>Hướng tiếp cận / Phương pháp</span>
          <span className="font-normal opacity-80">(tùy chọn)</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
        </button>

        {sanitized && (
          <div
            title={sanitized}
            className="inline-flex max-w-full min-w-0 items-center gap-1 rounded border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary"
          >
            <span className="truncate">{sanitized}</span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange("")}
              aria-label="Xóa nhãn hướng tiếp cận"
              className={cn("shrink-0 rounded-sm p-0.5 hover:bg-primary/15", FOCUS_RING)}
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {expanded && (
        <div
          id={panelId}
          className="mt-2.5 space-y-2 border-t border-border pt-2.5"
        >
          <div className="flex flex-wrap gap-1.5">
            {MATH_APPROACH_PRESETS.map((preset) => {
              const active = isPresetSelected(preset);
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => onChange(active ? "" : preset)}
                  className={cn(
                    "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-50",
                    FOCUS_RING,
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  {preset}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <Input
              type="text"
              value={value}
              disabled={disabled}
              maxLength={APPROACH_LABEL_MAX_LENGTH}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Hoặc nhập ngắn gọn phương pháp khác (VD: Quy về tam thức bậc hai)..."
              aria-label="Nhập hướng tiếp cận tùy chỉnh"
              className="h-8 bg-card text-xs"
            />
            <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
              {value.trim().length}/{APPROACH_LABEL_MAX_LENGTH}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
