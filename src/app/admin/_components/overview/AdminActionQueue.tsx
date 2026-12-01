"use client";

import {
  ArrowRight,
  Bug,
  CheckCircle2,
  Flag,
  Gift,
  ShieldCheck,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import type { AdminDashboardCounts } from "@/lib/admin-list-service";
import type { AdminTabId } from "../admin-tabs";

interface ActionItem {
  id: AdminTabId;
  label: string;
  count: number;
  hint: string;
  tone: "destructive" | "bounty";
  icon: typeof Flag;
}

export function AdminActionQueue({
  counts,
  onSelectTab,
}: {
  counts: AdminDashboardCounts;
  onSelectTab: (tab: AdminTabId) => void;
}) {
  const items: ActionItem[] = [
    {
      id: "reports",
      label: "Báo cáo vi phạm đang mở",
      count: counts.openReportsCount,
      hint: "Kiểm tra & xử lý báo cáo từ cộng đồng",
      tone: "destructive",
      icon: Flag,
    },
    {
      id: "redemptions",
      label: "Đơn đổi quà chờ duyệt",
      count: counts.pendingRedemptionsCount,
      hint: "Duyệt, xác nhận trao quà hoặc hoàn điểm",
      tone: "bounty",
      icon: Gift,
    },
    {
      id: "feedbacks",
      label: "Góp ý & báo lỗi cần phản hồi",
      count: counts.openFeedbacksCount,
      hint: "Trả lời công khai và cập nhật tiến độ",
      tone: "bounty",
      icon: Bug,
    },
  ];

  const activeItems = items.filter((item) => item.count > 0);

  if (activeItems.length === 0) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 border-success-border bg-success-surface/40 px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-success"
            aria-hidden="true"
          />
          <span className="font-medium text-foreground">
            Hàng đợi vận hành đang sạch — không có đơn đổi quà, báo cáo hay góp
            ý tồn đọng.
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Ổn định
        </span>
      </Card>
    );
  }

  return (
    <div className="space-y-2">
      <p className="section-label">Việc cần xử lý ngay</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {activeItems.map((item) => {
          const Icon = item.icon;
          const isDestructive = item.tone === "destructive";
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`group flex items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isDestructive
                  ? "border-destructive/30 bg-destructive/5 hover:bg-destructive/10"
                  : "border-bounty-border bg-bounty-surface/60 hover:bg-bounty-surface"
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isDestructive ? "text-destructive" : "text-bounty"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate text-xs font-semibold text-foreground">
                    {item.label}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">{item.hint}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={`text-lg font-bold leading-none tabular-nums ${
                    isDestructive ? "text-destructive" : "text-bounty"
                  }`}
                >
                  {item.count}
                </span>
                <ArrowRight
                  className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
