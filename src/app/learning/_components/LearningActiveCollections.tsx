import Link from "next/link";
import { Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { getCoverAccentClass } from "@/lib/cover-accent";
import type { LearningCollectionProgressItem } from "@/lib/types";
import { cn } from "@/lib/utils";

export function LearningActiveCollections({
  activeCollections,
}: {
  activeCollections: LearningCollectionProgressItem[];
}) {
  return (
    <section
      aria-labelledby="active-collections-heading"
      className="space-y-3 lg:col-span-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="active-collections-heading" className="heading-2">
            Chuyên đề ôn luyện
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Tiến độ bài đã giải hoặc lưu trong các chuyên đề nổi bật.
          </p>
        </div>
        <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
          <Link href="/collections" prefetch={false}>
            Xem tất cả
          </Link>
        </Button>
      </div>

      {activeCollections.length === 0 ? (
        <Empty className="py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Layers aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Chưa có chuyên đề công bố</EmptyTitle>
            <EmptyDescription>
              Các bộ sưu tập chuyên đề do CLB biên tập sẽ sớm xuất hiện tại đây.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild size="sm" variant="outline">
              <Link href="/collections" prefetch={false}>
                Mở trang Chuyên đề
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {activeCollections.map((col) => {
            const accentClass = getCoverAccentClass(col.coverColor);
            return (
              <Link
                key={col.id}
                href={`/collections/${col.slug}`}
                prefetch={false}
                className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="overflow-hidden transition-colors hover:border-primary/40 hover:bg-muted/35">
                  <div className={cn("h-1 w-full", accentClass)} />
                  <div className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-primary">
                        {col.title}
                      </h3>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                        {col.progressPercent}%
                      </span>
                    </div>

                    {col.description && (
                      <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {col.description}
                      </p>
                    )}

                    <div
                      role="progressbar"
                      aria-label={`Tiến độ chuyên đề ${col.title}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={col.progressPercent}
                      className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className={cn("h-full rounded-full", accentClass)}
                        style={{ width: `${col.progressPercent}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums text-muted-foreground">
                      <span>
                        {col.solvedByUserCount} đã giải ·{" "}
                        {col.bookmarkedByUserCount} đã lưu
                      </span>
                      <span>
                        {col.touchedCount}/{col.totalThreads} bài
                      </span>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
