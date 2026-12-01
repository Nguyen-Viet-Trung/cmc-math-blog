"use client";

import { memo, useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { MonthlyMetricBucket } from "@/lib/admin-metrics-rules";
import { cn } from "@/lib/utils";

type ChartGroupKey = "activity" | "academic" | "growth";

interface SeriesConfig {
  key: keyof Pick<
    MonthlyMetricBucket,
    | "newThreads"
    | "newReplies"
    | "solvedThreads"
    | "researchCount"
    | "newsCount"
    | "newUsers"
    | "awardsGranted"
    | "redemptionsCount"
  >;
  label: string;
  colorVar: string;
  dotClass: string;
}

const CHART_GROUPS: Record<
  ChartGroupKey,
  { label: string; subtitle: string; series: SeriesConfig[] }
> = {
  activity: {
    label: "Thảo luận",
    subtitle: "Số thread và bình luận / lời giải theo từng tháng",
    series: [
      {
        key: "newThreads",
        label: "Thread mới",
        colorVar: "hsl(var(--primary))",
        dotClass: "bg-primary",
      },
      {
        key: "newReplies",
        label: "Bình luận & Lời giải",
        colorVar: "hsl(var(--success))",
        dotClass: "bg-success",
      },
    ],
  },
  academic: {
    label: "Học thuật",
    subtitle: "Bài toán đã có lời giải, bài Research và bài News theo tháng",
    series: [
      {
        key: "solvedThreads",
        label: "Bài toán đã giải",
        colorVar: "hsl(var(--success))",
        dotClass: "bg-success",
      },
      {
        key: "researchCount",
        label: "Research",
        colorVar: "hsl(var(--primary))",
        dotClass: "bg-primary",
      },
      {
        key: "newsCount",
        label: "News",
        colorVar: "hsl(var(--bounty))",
        dotClass: "bg-bounty",
      },
    ],
  },
  growth: {
    label: "Tăng trưởng",
    subtitle: "Người dùng mới, Huy hiệu Award đã trao và Đơn đổi quà theo tháng",
    series: [
      {
        key: "newUsers",
        label: "Người dùng mới",
        colorVar: "hsl(var(--primary))",
        dotClass: "bg-primary",
      },
      {
        key: "awardsGranted",
        label: "Huy hiệu Award",
        colorVar: "hsl(var(--bounty))",
        dotClass: "bg-bounty",
      },
      {
        key: "redemptionsCount",
        label: "Đơn đổi quà",
        colorVar: "hsl(var(--success))",
        dotClass: "bg-success",
      },
    ],
  },
};

const GROUP_KEYS: ChartGroupKey[] = ["activity", "academic", "growth"];

export const AdminMonthlyChart = memo(function AdminMonthlyChart({
  series,
}: {
  series: MonthlyMetricBucket[];
}) {
  const [groupKey, setGroupKey] = useState<ChartGroupKey>("activity");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);

  const config = CHART_GROUPS[groupKey];
  const matchedIdx = selectedMonthKey
    ? series.findIndex((b) => b.monthKey === selectedMonthKey)
    : -1;
  const activeIdx =
    matchedIdx >= 0 ? matchedIdx : Math.max(0, series.length - 1);
  const activeBucket = series[activeIdx];

  const maxValue = useMemo(() => {
    let max = 0;
    for (const bucket of series) {
      for (const s of config.series) {
        if (bucket[s.key] > max) max = bucket[s.key];
      }
    }
    return Math.max(4, max);
  }, [series, config.series]);

  const yTicks = useMemo(() => {
    const step = Math.ceil(maxValue / 4);
    const top = step * 4;
    return {
      top,
      ticks: [0, step, step * 2, step * 3, top],
    };
  }, [maxValue]);

  const svgWidth = 680;
  const svgHeight = 230;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 32;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const slotW = series.length > 0 ? plotW / series.length : plotW;
  const barCount = config.series.length;
  const groupBarArea = Math.min(slotW * 0.68, barCount * 22);
  const barGap = 4;
  const barW = Math.max(
    6,
    (groupBarArea - barGap * (barCount - 1)) / barCount
  );

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
            Biểu đồ tăng trưởng theo tháng
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {config.subtitle}
          </p>
        </div>

        <div
          role="group"
          aria-label="Chọn nhóm chỉ số biểu đồ"
          className="inline-flex rounded-md border border-border bg-muted/40 p-0.5"
        >
          {GROUP_KEYS.map((key) => {
            const active = groupKey === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setGroupKey(key)}
                className={cn(
                  "rounded px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {CHART_GROUPS[key].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Thanh chi tiết tháng đang chọn / di chuột */}
      {activeBucket && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/70 bg-muted/30 px-3 py-2 text-xs">
          <span className="font-semibold text-foreground">
            {activeBucket.fullLabel}
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
            {config.series.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span
                  className={cn("h-2.5 w-2.5 rounded-sm", s.dotClass)}
                  aria-hidden="true"
                />
                <span className="text-muted-foreground">{s.label}:</span>
                <strong className="font-semibold text-foreground">
                  {activeBucket[s.key].toLocaleString("vi-VN")}
                </strong>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Biểu đồ cột nhóm bằng SVG thuần (0 KB thư viện chart, tự theo Light/Dark theme) */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          role="img"
          aria-label={`Biểu đồ ${config.label} theo ${series.length} tháng gần nhất`}
          className="h-[220px] w-full min-w-[420px] select-none"
        >
          {/* Lưới ngang & nhãn trục Y */}
          {yTicks.ticks.map((tick) => {
            const y = padTop + plotH - (tick / yTicks.top) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="hsl(var(--border))"
                  strokeDasharray={tick === 0 ? undefined : "3 3"}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize={10}
                  fill="hsl(var(--muted-foreground))"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Các cụm cột theo từng tháng */}
          {series.map((bucket, idx) => {
            const centerX = padLeft + slotW * idx + slotW / 2;
            const startX = centerX - groupBarArea / 2;
            const isSelected = idx === activeIdx;

            return (
              <g
                key={bucket.monthKey}
                className="cursor-pointer"
                onMouseEnter={() => setSelectedMonthKey(bucket.monthKey)}
                onClick={() => setSelectedMonthKey(bucket.monthKey)}
              >
                <rect
                  x={padLeft + slotW * idx + 2}
                  y={padTop}
                  width={Math.max(0, slotW - 4)}
                  height={plotH}
                  rx={6}
                  fill={isSelected ? "hsl(var(--muted) / 0.55)" : "transparent"}
                />

                {config.series.map((s, sIdx) => {
                  const val = bucket[s.key];
                  const barH =
                    val > 0 ? Math.max(3, (val / yTicks.top) * plotH) : 0;
                  const x = startX + sIdx * (barW + barGap);
                  const y = padTop + plotH - barH;
                  return (
                    <rect
                      key={s.key}
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={3}
                      fill={s.colorVar}
                      opacity={isSelected ? 1 : 0.82}
                    >
                      <title>{`${bucket.fullLabel} · ${s.label}: ${val}`}</title>
                    </rect>
                  );
                })}

                <text
                  x={centerX}
                  y={svgHeight - 10}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={isSelected ? 700 : 500}
                  fill={
                    isSelected
                      ? "hsl(var(--foreground))"
                      : "hsl(var(--muted-foreground))"
                  }
                >
                  {bucket.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Thanh chọn tháng hỗ trợ đầy đủ bàn phím / screen-reader */}
      {series.length > 0 && (
        <div
          role="group"
          aria-label="Chọn tháng xem chi tiết trên biểu đồ"
          className="flex flex-wrap items-center gap-1 border-t border-border/60 pt-2.5"
        >
          {series.map((bucket, idx) => {
            const selected = idx === activeIdx;
            return (
              <button
                key={bucket.monthKey}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedMonthKey(bucket.monthKey)}
                onFocus={() => setSelectedMonthKey(bucket.monthKey)}
                className={cn(
                  "rounded px-2 py-1 text-[11px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "bg-primary/10 font-semibold text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {bucket.label}
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
});
