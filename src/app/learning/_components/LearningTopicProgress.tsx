import Link from "next/link";
import { ArrowUpRight, Info, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCoverAccentClass } from "@/lib/cover-accent";
import type { LearningTopicProgressItem } from "@/lib/types";
import { cn } from "@/lib/utils";

export function LearningTopicProgress({
  topicProgress,
}: {
  topicProgress: LearningTopicProgressItem[];
}) {
  const hasAnyTopicActivity = topicProgress.some((t) => t.activityScore > 0);

  return (
    <section aria-labelledby="topic-progress-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="topic-progress-heading" className="heading-2">
            Mức độ hoạt động theo chuyên mục
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Nhấn vào từng chuyên mục để khám phá và luyện tập thêm bài toán phù
            hợp.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/?status=unanswered" prefetch={false}>
            Tìm bài chưa có lời giải
          </Link>
        </Button>
      </div>

      <div
        role="note"
        className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground"
      >
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <p>
          <strong className="font-medium text-foreground">
            Lưu ý sư phạm:
          </strong>{" "}
          Thanh mức độ hoạt động chỉ phản ánh{" "}
          <strong className="font-medium text-foreground">
            tần suất tham gia tương đối
          </strong>{" "}
          của bạn trên diễn đàn (bài đã giải đúng, bài đã đăng và bài lưu vào Sổ
          tay) so với chuyên mục bạn hoạt động nhiều nhất —{" "}
          <strong className="font-medium text-foreground">
            không phải đánh giá hay xếp loại năng lực học thuật chính thức
          </strong>
          .
        </p>
      </div>

      {topicProgress.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          Chưa có danh sách chuyên mục Toán học nào trong hệ thống.
        </Card>
      ) : (
        <Card className="divide-y divide-border overflow-hidden">
          {topicProgress.map((topic) => {
            const barColorClass = getCoverAccentClass(topic.color);
            return (
              <Link
                key={topic.categoryId}
                href={`/?cat=${encodeURIComponent(topic.slug)}`}
                prefetch={false}
                className="group block px-4 py-3.5 transition-colors hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        "h-2.5 w-2.5 shrink-0 rounded-full",
                        barColorClass
                      )}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold leading-snug text-foreground group-hover:text-primary">
                      {topic.name}
                    </span>
                    {topic.isFavorite && (
                      <Badge
                        variant="subtle"
                        className="inline-flex items-center gap-1 text-[10px]"
                      >
                        <Star className="h-2.5 w-2.5 text-bounty" aria-hidden="true" />
                        Yêu thích
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="font-semibold text-foreground">
                      {topic.activityPercent}%
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div
                  role="progressbar"
                  aria-label={`Mức độ hoạt động chuyên mục ${topic.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={topic.activityPercent}
                  className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      barColorClass
                    )}
                    style={{ width: `${topic.activityPercent}%` }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
                  <span>
                    <strong className="font-medium text-foreground">
                      {topic.acceptedSolutions}
                    </strong>{" "}
                    bài giải đúng
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="font-medium text-foreground">
                      {topic.threadsPosted}
                    </strong>{" "}
                    bài đã đăng
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="font-medium text-foreground">
                      {topic.bookmarkedCount}
                    </strong>{" "}
                    bài đã lưu
                  </span>
                </div>
              </Link>
            );
          })}
        </Card>
      )}

      {!hasAnyTopicActivity && topicProgress.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Bạn chưa ghi nhận hoạt động nào ở các chuyên mục trên. Hãy chọn một
          chuyên mục hoặc thử sức với các câu hỏi gợi ý bên dưới để bắt đầu!
        </p>
      )}
    </section>
  );
}
