import Link from "next/link";
import { ArrowRight, Bookmark, HelpCircle, Medal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import type { LearningNextStepItem, LearningNextStepKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const STEP_META: Record<
  LearningNextStepKind,
  {
    label: string;
    icon: typeof Medal;
    iconClass: string;
    badgeClass: string;
  }
> = {
  active_campaign: {
    label: "Giải đấu đang mở",
    icon: Medal,
    iconClass: "bg-bounty-surface text-bounty",
    badgeClass: "border-bounty-border bg-bounty-surface text-bounty-foreground",
  },
  unanswered_question: {
    label: "Câu hỏi chờ lời giải",
    icon: HelpCircle,
    iconClass: "bg-primary/10 text-primary",
    badgeClass: "border-primary/20 bg-primary/10 text-primary",
  },
  bookmarked_unsolved: {
    label: "Ôn tập Sổ tay",
    icon: Bookmark,
    iconClass: "bg-muted text-foreground",
    badgeClass: "border-border bg-muted text-foreground",
  },
};

export function LearningNextSteps({
  nextSteps,
}: {
  nextSteps: LearningNextStepItem[];
}) {
  return (
    <section
      aria-labelledby="next-steps-heading"
      className="space-y-3 lg:col-span-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="next-steps-heading" className="heading-2">
            Gợi ý bước tiếp theo
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Chọn lọc từ câu hỏi chưa có lời giải, giải đấu đang diễn ra và sổ
            tay ôn tập của bạn.
          </p>
        </div>
        <span className="text-xs font-medium tabular-nums text-muted-foreground">
          {nextSteps.length} gợi ý
        </span>
      </div>

      {nextSteps.length === 0 ? (
        <Empty className="py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HelpCircle aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Chưa có gợi ý mới lúc này</EmptyTitle>
            <EmptyDescription>
              Khám phá các chủ đề mới nhất trên diễn đàn hoặc đặt câu hỏi về bài
              toán bạn đang quan tâm.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild size="sm">
              <Link href="/" prefetch={false}>
                Khám phá Diễn đàn
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/threads/new" prefetch={false}>
                Đăng câu hỏi mới
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <Card className="divide-y divide-border overflow-hidden">
          {nextSteps.map((step) => {
            const meta = STEP_META[step.kind];
            const Icon = meta.icon;
            return (
              <Link
                key={step.id}
                href={step.href}
                prefetch={false}
                className="group flex items-start gap-3.5 px-4 py-3.5 transition-colors hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                    meta.iconClass
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className={cn("text-[10px] font-medium", meta.badgeClass)}
                    >
                      {step.badgeText}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {meta.label}
                    </span>
                  </div>

                  <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-primary">
                    {step.title}
                  </h3>

                  <p className="text-xs leading-snug text-muted-foreground">
                    {step.subtitle}
                  </p>

                  <p className="text-[11px] tabular-nums text-muted-foreground/90">
                    {step.metaText}
                  </p>
                </div>

                <ArrowRight
                  className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </Card>
      )}
    </section>
  );
}
