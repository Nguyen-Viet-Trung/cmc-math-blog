"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CalendarRange, RefreshCw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AdminDashboardCounts } from "@/lib/admin-list-service";
import {
  VALID_METRICS_RANGES,
  type AdminMetricsRange,
  type AdminOverviewMetrics,
} from "@/lib/admin-metrics-rules";
import { cn } from "@/lib/utils";
import type { AdminTabId } from "./admin-tabs";
import { AdminActionQueue } from "./overview/AdminActionQueue";
import { AdminKpiGrid } from "./overview/AdminKpiGrid";
import { AdminMonthlyChart } from "./overview/AdminMonthlyChart";
import { AdminMonthlyTable } from "./overview/AdminMonthlyTable";

async function fetchAdminMetrics(
  months: AdminMetricsRange
): Promise<AdminOverviewMetrics> {
  const res = await fetch(`/api/admin/list?resource=metrics&months=${months}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error("Không thể tải số liệu thống kê quản trị.");
  }
  return (await res.json()) as AdminOverviewMetrics;
}

export function AdminOverviewTab({
  counts,
  initialMetrics,
  onSelectTab,
}: {
  counts: AdminDashboardCounts;
  initialMetrics?: AdminOverviewMetrics;
  onSelectTab: (tab: AdminTabId) => void;
}) {
  const [months, setMonths] = useState<AdminMetricsRange>(
    initialMetrics?.months ?? 6
  );

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["admin", "overview-metrics", months],
    queryFn: () => fetchAdminMetrics(months),
    initialData:
      initialMetrics && initialMetrics.months === months
        ? initialMetrics
        : undefined,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-5">
      {/* Thanh chọn khung thời gian & làm mới */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <CalendarRange
            className="h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span>Thống kê theo tháng (múi giờ Việt Nam UTC+7)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Chọn khung thời gian thống kê"
            className="inline-flex rounded-md border border-border bg-muted/40 p-0.5"
          >
            {VALID_METRICS_RANGES.map((opt) => {
              const active = months === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMonths(opt)}
                  className={cn(
                    "rounded px-2.5 py-1 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt} tháng
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="h-8 text-xs"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isFetching && "animate-spin")}
              aria-hidden="true"
            />
            Làm mới
          </Button>
        </div>
      </div>

      {/* Hàng đợi việc cần xử lý ngay */}
      <AdminActionQueue counts={counts} onSelectTab={onSelectTab} />

      {isError && (
        <Alert variant="destructive">
          Không thể tải dữ liệu thống kê. Vui lòng thử làm mới lại sau ít giây.
        </Alert>
      )}

      {!data && !isError ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <Card key={i} className="space-y-2 p-4">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-7 w-16" />
                <Skeleton className="h-3 w-36" />
              </Card>
            ))}
          </div>
          <Card className="p-5">
            <Skeleton className="h-56 w-full" />
          </Card>
        </div>
      ) : data ? (
        <div
          className={cn(
            "space-y-5 transition-opacity",
            isFetching && "opacity-75"
          )}
        >
          <AdminKpiGrid metrics={data} />
          <AdminMonthlyChart series={data.series} />
          <AdminMonthlyTable metrics={data} />
        </div>
      ) : null}
    </div>
  );
}
