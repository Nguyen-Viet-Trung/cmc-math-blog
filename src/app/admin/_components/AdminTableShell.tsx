"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Class dùng chung để ghim cố định cột "Thao tác" bên phải ở mọi bảng Admin.
 * Dùng nền đặc (bg-muted / bg-card) để nội dung cuộn ngang không bị lộ chữ phía sau ở cả Light & Dark Mode.
 */
export const ADMIN_STICKY_ACTION_TH =
  "sticky right-0 z-10 whitespace-nowrap border-l border-border/80 bg-muted px-3.5 py-3 text-right shadow-[-10px_0_14px_-12px_hsl(var(--foreground)/0.3)]";

export const ADMIN_STICKY_ACTION_TD =
  "sticky right-0 z-10 whitespace-nowrap border-l border-border/80 bg-card px-3.5 py-3 text-right transition-colors group-hover:bg-muted shadow-[-10px_0_14px_-12px_hsl(var(--foreground)/0.3)]";

export const ADMIN_STICKY_LEFT_TH =
  "sticky left-0 z-10 whitespace-nowrap border-r border-border/80 bg-muted px-3.5 py-2.5 shadow-[10px_0_14px_-12px_hsl(var(--foreground)/0.25)]";

export const ADMIN_STICKY_LEFT_TD =
  "sticky left-0 z-10 whitespace-nowrap border-r border-border/80 bg-card px-3.5 py-2.5 transition-colors group-hover:bg-muted shadow-[10px_0_14px_-12px_hsl(var(--foreground)/0.25)]";

interface AdminTableShellProps {
  children: React.ReactNode;
  header?: React.ReactNode;
  className?: string;
}

/**
 * Khung bao chuẩn cho toàn bộ bảng trong Admin Portal:
 * - Tự động phát hiện tràn ngang qua ResizeObserver (cập nhật ngay khi thu gọn sidebar / tải dữ liệu mới).
 * - Hiển thị thanh cuộn ngang đồng bộ 2 chiều + nút lướt trái/phải bám dính (sticky) ngay đầu bảng,
 *   giúp quản trị viên không bao giờ phải kéo xuống cuối trang chỉ để kéo thanh cuộn ngang.
 * - Không đặt overflow-hidden ở khung ngoài để bảo toàn sticky top bar.
 */
export function AdminTableShell({
  children,
  header,
  className,
}: AdminTableShellProps) {
  const topScrollRef = useRef<HTMLDivElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);

  const [scrollMetrics, setScrollMetrics] = useState({
    scrollWidth: 0,
    clientWidth: 0,
    canScrollLeft: false,
    canScrollRight: false,
  });

  const hasOverflow = scrollMetrics.scrollWidth > scrollMetrics.clientWidth + 2;

  const measure = useCallback(() => {
    const el = bodyScrollRef.current;
    if (!el) return;
    const nextScrollWidth = el.scrollWidth;
    const nextClientWidth = el.clientWidth;
    const nextCanLeft = el.scrollLeft > 1;
    const nextCanRight = el.scrollLeft + nextClientWidth < nextScrollWidth - 2;

    setScrollMetrics((prev) => {
      if (
        prev.scrollWidth === nextScrollWidth &&
        prev.clientWidth === nextClientWidth &&
        prev.canScrollLeft === nextCanLeft &&
        prev.canScrollRight === nextCanRight
      ) {
        return prev;
      }
      return {
        scrollWidth: nextScrollWidth,
        clientWidth: nextClientWidth,
        canScrollLeft: nextCanLeft,
        canScrollRight: nextCanRight,
      };
    });
  }, []);

  useEffect(() => {
    const bodyEl = bodyScrollRef.current;
    if (!bodyEl) return;

    measure();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => {
        measure();
      });
      observer.observe(bodyEl);
      const firstChild = bodyEl.firstElementChild;
      if (firstChild) {
        observer.observe(firstChild);
      }
      return () => observer.disconnect();
    }

    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, children]);

  useEffect(() => {
    if (!hasOverflow) return;
    const topEl = topScrollRef.current;
    const bodyEl = bodyScrollRef.current;
    if (topEl && bodyEl && Math.abs(topEl.scrollLeft - bodyEl.scrollLeft) > 1) {
      topEl.scrollLeft = bodyEl.scrollLeft;
    }
  }, [hasOverflow, scrollMetrics.scrollWidth]);

  function handleTopScroll() {
    const topEl = topScrollRef.current;
    const bodyEl = bodyScrollRef.current;
    if (!topEl || !bodyEl) return;
    if (Math.abs(bodyEl.scrollLeft - topEl.scrollLeft) > 1) {
      bodyEl.scrollLeft = topEl.scrollLeft;
    }
    measure();
  }

  function handleBodyScroll() {
    const topEl = topScrollRef.current;
    const bodyEl = bodyScrollRef.current;
    if (!bodyEl) return;
    if (topEl && Math.abs(topEl.scrollLeft - bodyEl.scrollLeft) > 1) {
      topEl.scrollLeft = bodyEl.scrollLeft;
    }
    measure();
  }

  function scrollByDelta(delta: number) {
    const bodyEl = bodyScrollRef.current;
    if (!bodyEl) return;
    bodyEl.scrollBy({ left: delta, behavior: "smooth" });
  }

  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card text-card-foreground",
        className
      )}
    >
      {header && (
        <div className="rounded-t-lg border-b border-border">{header}</div>
      )}

      {hasOverflow && (
        <div
          className={cn(
            "sticky top-[52px] z-20 flex items-center gap-1.5 border-b border-border bg-card/95 px-2.5 py-1.5 backdrop-blur-sm",
            !header && "rounded-t-lg"
          )}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={!scrollMetrics.canScrollLeft}
            onClick={() => scrollByDelta(-280)}
            aria-label="Cuộn bảng sang trái"
            title="Cuộn bảng sang trái"
            className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>

          <div
            ref={topScrollRef}
            onScroll={handleTopScroll}
            aria-label="Thanh cuộn ngang đồng bộ của bảng"
            className="flex-1 overflow-x-auto overflow-y-hidden py-0.5"
          >
            <div
              style={{ width: scrollMetrics.scrollWidth, height: 1 }}
              aria-hidden="true"
            />
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={!scrollMetrics.canScrollRight}
            onClick={() => scrollByDelta(280)}
            aria-label="Cuộn bảng sang phải"
            title="Cuộn bảng sang phải"
            className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      <div
        ref={bodyScrollRef}
        onScroll={handleBodyScroll}
        className={cn(
          "overflow-x-auto rounded-b-lg",
          !header && !hasOverflow && "rounded-t-lg"
        )}
      >
        {children}
      </div>
    </div>
  );
}
